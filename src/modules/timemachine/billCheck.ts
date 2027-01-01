/**
 * A bill, or a proof, against what was seen (Khushal, 1 Jan). "Seen less than claimed" is not enough to refuse a bill: the last walk
 * may be older than the work. So every line gets one result and one next step, in this order:
 *
 *  gone     the work was deleted
 *  paid     another bill for the same work was already approved
 *  ok       people saw at least what is claimed
 *  ai       an AI mark waits for a yes or no
 *  review   a newer walk of this floor is not reviewed yet
 *  look     a newer walk passed here, but nobody checked it for this work
 *  hidden   later work covers it now: a new walk cannot show it
 *  never    no person ever saw it on a walk
 *  part     some of its rooms were never seen
 *  old      last seen too long before the bill: more may be done by now, so check again
 *  more     seen shortly before the bill, and less than claimed
 *
 * Only ok is sure. Everything follows fixed rules; a person decides.
 */
import type { Ticket } from '../../data/tickets'
import { allPlaces, type Project } from './projectData'
import { docsOf, unchecked, type Bill, type Doc, type WalkPlan } from './siteData'
import { ticketsOfWork } from './TicketRound'
import { getWalkState, roomAt, walkPath, type Walk } from './walkData'
import { counted, dayGap, fmtDay, personMarks, personRooms, personShare, today, tradeLabel, WHOLE, type TradeId, type WorkItem } from './workData'

export type LineState = 'gone' | 'paid' | 'ok' | 'ai' | 'review' | 'look' | 'hidden' | 'never' | 'part' | 'old' | 'more'
export interface Asked { plan: WalkPlan; state: 'waiting' | 'late' | 'walked' }
export interface Line {
  item?: WorkItem
  claimed: number
  seen: number
  state: LineState
  /** Day a person last saw this work. The gap is counted from the room not seen done that was not looked at for longest. */
  last?: string
  gap: number
  /** Rooms not seen done. */
  rooms: string[]
  /** The newer walk nobody checked for this work. */
  walk?: Walk
  /** Work that covers it now. */
  cover?: TradeId
  /** Another bill with the same work: approved, or still open. */
  twin?: Bill
  asked?: Asked
  /** Tickets about this work that are still open. */
  tickets: number
  /** The work is given to somebody else than the one who sends the bill. */
  other?: string
}
export interface CheckWith { p: Project; items: WorkItem[]; docs: Doc[]; walks: Walk[]; tickets: Ticket[]; /** Days after which a walk is too old for a bill. */ oldDays: number }

/** Work that disappears behind later work. */
const COVERED_BY: Partial<Record<TradeId, TradeId>> = { plumbing: 'plaster', brick: 'plaster' }

/** Floor of every drawing of a site; a section's drawing belongs to its floor. */
const floorsOf = (p: Project) => new Map(allPlaces(p).flatMap(({ l, floor }) => l.versions.map((v) => [v.drawingId, floor.id] as const)))

/** The newest walk that passed a room not seen done, after that room was last looked at. */
function newerWalk(it: WorkItem, c: CheckWith, before: string | undefined, open: { room: string; on?: string }[]) {
  const floor = floorsOf(c.p), drawings = new Map(getWalkState().drawings.map((d) => [d.id, d]))
  return c.walks
    .filter((w) => floor.get(w.drawingId) === it.levelId && (w.status === 'published' || w.status === 'review') && (!before || w.at.slice(0, 10) <= before))
    .sort((a, b) => b.at.localeCompare(a.at))
    .find((w) => {
      const d = drawings.get(w.drawingId), day = w.at.slice(0, 10), due = open.filter((r) => !r.on || day > r.on).map((r) => r.room)
      return due.length > 0 && (due.includes(WHOLE) || !d?.rooms?.length || walkPath(w).some((q) => due.includes(roomAt(q.x, q.y, d)?.name ?? '')))
    })
}

/** One claim about one work. `bill` is left out for a proof. */
export function checkWork(it: WorkItem | undefined, claimed: number, date: string, c: CheckWith, bill?: Bill): Line {
  if (!it) return { claimed, seen: 0, state: 'gone', gap: 0, rooms: [], tickets: 0 }
  const last = personMarks(it).at(-1)?.date
  const seen = Math.round(personShare(it) * 100)
  const open = personRooms(it).filter((r) => r.seen?.stage !== 'done').map((r) => ({ room: r.room, on: r.seen?.date })), rooms = open.map((r) => r.room)
  const oldest = open.map((r) => r.on ?? '').sort()[0] || last, blind = open.filter((r) => !r.on).map((r) => r.room)
  const others = bill ? docsOf(c.docs, c.p.id, 'bill').filter((b) => b.id !== bill.id && b.decision !== 'reject' && b.lines.some((l) => l.itemId === it.id && l.claimed >= claimed)) : []
  // Of two approved bills for the same work, the one approved first stands.
  const paid = others.find((b) => b.decision === 'pay' && (bill!.decision !== 'pay' || [b.decidedAt ?? '', b.id].join() < [bill!.decidedAt ?? '', bill!.id].join()))
  const plans = docsOf(c.docs, c.p.id, 'plan').filter((x) => x.check?.items.includes(it.id) && (!bill || x.check.billId === bill.id))
  const plan = plans.sort((a, b) => b.check!.at.localeCompare(a.check!.at))[0]
  const floor = plan && floorsOf(c.p)
  const walked = plan && c.walks.some((w) => floor!.get(w.drawingId) === it.levelId && w.at >= plan.check!.at)
  const line: Line = {
    item: it, claimed, seen, state: 'more', last, gap: oldest ? Math.max(0, dayGap(oldest, date)) : 0, rooms,
    tickets: ticketsOfWork(it, c.tickets).filter((t) => t.open).length,
    ...(others.length ? { twin: paid ?? others[0] } : {}),
    ...(bill && it.contractor && it.contractor.toLowerCase() !== bill.contractor.toLowerCase() ? { other: it.contractor } : {}),
    ...(plan ? { asked: { plan, state: walked ? 'walked' : (plan.until ?? '') < today() ? 'late' : 'waiting' } as Asked } : {}),
  }
  const is = (state: LineState, more: Partial<Line> = {}): Line => ({ ...line, ...more, state })
  if (paid) return is('paid')
  if (last && claimed <= seen) return is('ok')
  if (unchecked(it).length) return is('ai')
  const by = COVERED_BY[it.trade], over = by && c.items.find((x) => x.projectId === it.projectId && x.levelId === it.levelId && x.trade === by)
  const since = over && counted(over).find((s) => s.stage !== 'none')?.date
  const walk = newerWalk(it, c, since, open)
  if (walk) return is(walk.status === 'review' ? 'review' : 'look', { walk })
  if (since) return is('hidden', { cover: by })
  if (!last) return is('never')
  if (blind.length) return is('part', { rooms: blind })
  return is(line.gap > c.oldDays ? 'old' : 'more')
}
export const checkBill = (b: Bill, c: CheckWith): Line[] => b.lines.map((l) => checkWork(c.items.find((i) => i.id === l.itemId), l.claimed, b.date, c, b))

/** Names the rooms when only a few are left. */
const few = (l: Line) => (l.rooms.length <= 3 && l.rooms.length < (l.item?.rooms.length ?? 0) ? `${l.rooms.join(', ')}: last s` : 'S')
const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`
/** The result of a line, short, and why. */
export function lineText(l: Line): { head: string; why: string } {
  const on = l.last ? `Last seen ${fmtDay(l.last)}` : ''
  switch (l.state) {
    case 'gone': return { head: 'Work was removed', why: 'It is no longer on the work list.' }
    case 'paid': return { head: 'Already approved', why: `Bill ${l.twin!.no}, ${fmtDay(l.twin!.decidedAt ?? l.twin!.date)}` }
    case 'ok': return { head: 'Matches', why: `Seen done ${fmtDay(l.last)}` }
    case 'ai': return { head: 'AI mark not confirmed', why: 'Say yes or no to it first.' }
    case 'review': return { head: 'Newer walk not reviewed', why: `Walk of ${fmtDay(l.walk!.at)} waits in Setup.` }
    case 'look': return { head: 'Newer walk not checked', why: `Walk of ${fmtDay(l.walk!.at)} may show it.` }
    case 'hidden': return { head: `Covered by ${tradeLabel(l.cover!).toLowerCase()} now`, why: `A new walk cannot show it. ${on || 'It was never seen before'}.` }
    case 'never': return { head: 'Never seen on a walk', why: 'Ask for a walk of this floor.' }
    case 'part': return { head: `${l.rooms.length} room${l.rooms.length === 1 ? '' : 's'} never seen`, why: l.rooms.join(', ') }
    case 'old': return { head: 'Last walk is too old', why: `${few(l)}een ${days(l.gap)} before the bill. More may be done by now.` }
    default: return { head: `${l.claimed - l.seen}% more than seen`, why: l.gap ? `${few(l)}een ${days(l.gap)} before the bill.` : on }
  }
}
/** Things to know that do not change the result. */
export const lineNotes = (l: Line) => [
  l.other && `This work is given to ${l.other}`,
  l.state !== 'paid' && l.twin && `Also on bill ${l.twin.no}`,
  l.tickets > 0 && `${l.tickets} open ticket${l.tickets === 1 ? '' : 's'} about it`,
].filter((x): x is string => !!x)
/** A new walk can answer these. */
export const askable = (l: Line) => !!l.item && ['never', 'part', 'old', 'more'].includes(l.state)
/** Nobody can say yet whether the claim is true. */
export const unsure = (l: Line) => ['ai', 'review', 'look', 'hidden', 'never', 'part', 'old'].includes(l.state)

/** A whole bill in a few words, worst first. */
export function billSays(lines: Line[]): { text: string; kind: 'bad' | 'unsure' | 'ok' } {
  const n = (f: (l: Line) => boolean) => lines.filter(f).length, of = lines.length === 1 ? '' : ` of ${lines.length}`
  const paid = n((l) => l.state === 'paid'), more = n((l) => l.state === 'more' || l.state === 'gone'), un = n(unsure)
  const text = [paid && `${paid}${of} already approved`, more && `${more}${of} more than seen`, un && `${un}${of} not sure yet`].filter(Boolean).join(', ')
  return { text: text || 'Matches the walks', kind: paid || more ? 'bad' : un ? 'unsure' : 'ok' }
}
/** What a decision was based on, kept with the bill. Later walks may show more: then the bill is pointed out again. */
export const basisOf = (lines: Line[]) => lines.map((l) => ({ itemId: l.item?.id ?? '', seen: l.seen, state: l.state, last: l.last }))
/** Seen more, or something new to look at, since a bill was put on hold or refused. */
export function newSince(b: Bill, lines: Line[]) {
  if (b.decision === 'open' || b.decision === 'pay' || !b.basis) return []
  return lines.filter((l) => { const o = b.basis!.find((x) => x.itemId === l.item?.id); return !!o && (l.seen > o.seen || (l.state !== o.state && ['ok', 'look', 'review'].includes(l.state))) })
}

