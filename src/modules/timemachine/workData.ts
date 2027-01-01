/**
 * Work record (22 Dec 2026, Sir: "show the proof", "when did the electrical work start and finish").
 *
 * A walk shows what a place looked like. It does not know what work it is looking at. The work record adds that:
 *   work item  = one trade on one level (Electrical · Ground floor), with its contractor and planned dates
 *   sighting   = on this date, in this room, the work was not started / in progress / done, with the picture and the spot in the walk
 * Everything else (progress, start and finish, proof, answers) is computed from sightings, so every number has a picture behind it.
 *
 * Sightings are made by a person in the walkthrough. A local vision model may add them later: each site chooses whether those
 * are hidden, wait for a person, or count by themselves (Khushal, 23 Dec). No language model decides anything here.
 */
import { useSyncExternalStore } from 'react'
import { allLevels, currentVersion, floorsOf, getProjects, leafSections, PATH, type Project } from './projectData'
import { HOTEL_FIRMS, HOTEL_ROUND, HOTEL_SEEN, HOTEL_TRADES, hotelDays, hotelLevels, hotelWalkDays, sampleDrawingId } from './sampleHotel'
import { getWalkState, momentOf, roomAt, walkPath, type Moment } from './walkData'
import { addSource, isShared, touched, type Rec } from './shared'

/** One of the kinds below, or one a site added itself (`own-…`). */
export type TradeId = string
/** Words people use for each trade, English and Hindi. */
export interface Trade { id: TradeId; label: string; words: RegExp; own?: boolean }
export const TRADES: Trade[] = [
  { id: 'structure', label: 'Structure', words: /structur|concrete|slab|column|rcc|ढांच|ढाँच|स्लैब|कंक्रीट/i },
  { id: 'brick', label: 'Brickwork', words: /brick|masonry|block ?work|ईंट|चिनाई|दीवार/i },
  { id: 'electrical', label: 'Electrical', words: /electri|wiring|conduit|switch|bijli|बिजली|इलेक्ट्रि|वायरिंग/i },
  { id: 'plumbing', label: 'Plumbing', words: /plumb|pipe|water line|नल|पाइप|प्लंबिंग|प्लम्बिंग/i },
  { id: 'plaster', label: 'Plaster', words: /plaster|प्लास्टर/i },
  { id: 'tiling', label: 'Tiling', words: /til(e|ing)|floor finish|टाइल/i },
  { id: 'painting', label: 'Painting', words: /paint|पेंट|रंग/i },
  { id: 'doors', label: 'Doors & windows', words: /door|window|दरवाज|दरवाज़|खिड़क/i },
]

/** Who decides the progress of a site: people only, AI with a person confirming, or AI by itself. */
export type CountMode = 'people' | 'confirm' | 'ai'
export interface WorkSettings { mode: CountMode; own: { id: string; label: string }[]; /** Standard types this site does not use. */ hide?: string[] }
const SETTINGS_KEY = 'tm.work.settings'
const isSettings = (v: unknown): v is Record<string, WorkSettings> => !!v && typeof v === 'object' && Object.values(v).every((x) => Array.isArray(x?.own))
let settings: Record<string, WorkSettings> = (() => { try { const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}'); return isSettings(v) ? v : {} } catch { return {} } })()
export const settingsOf = (projectId: string): WorkSettings => settings[projectId] ?? { mode: 'confirm', own: [] }
const ownTrade = (o: { id: string; label: string }): Trade => ({ ...o, own: true, words: new RegExp(o.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') })
/** The types of work a site follows: the standard ones it did not remove, then its own. */
export const tradesOf = (projectId: string): Trade[] => [...TRADES.filter((t) => !settingsOf(projectId).hide?.includes(t.id)), ...settingsOf(projectId).own.map(ownTrade)]
const everyTrade = () => [...Object.values(settings).flatMap((s) => s.own.map(ownTrade)), ...TRADES]
export const tradeLabel = (t: TradeId) => everyTrade().find((x) => x.id === t)?.label ?? 'Removed work'

export type Stage = 'none' | 'active' | 'done'
export const STAGE_LABEL: Record<Stage, string> = { none: 'Not started', active: 'In progress', done: 'Done' }
const SHARE: Record<Stage, number> = { none: 0, active: 0.5, done: 1 }

export const WHOLE = 'Whole level'
export interface Sighting {
  id: string
  date: string // YYYY-MM-DD
  room: string
  stage: Stage
  note?: string
  by: string
  /** The exact view: walk, point on its path, direction. Missing on sample sightings older than the demo walks. */
  walkId?: string
  i?: number
  yaw?: number
  pitch?: number
  /** Small picture of what was seen (made when it was marked). */
  thumb?: string
  /** The 360 picture of that moment and its place: kept with the mark, so it opens also after the walk is deleted (Khushal, 1 Jan). */
  pano?: string
  at?: Moment['at']
  /** The closed ticket this mark was made from. */
  ticketId?: string
  /** Suggested by the local vision model, not confirmed by a person: shown, never counted. */
  suggested?: boolean
}
export interface WorkItem {
  id: string
  projectId: string
  levelId: string
  trade: TradeId
  contractor: string
  plannedStart?: string
  plannedEnd?: string
  /** Rooms the work covers. */
  rooms: string[]
  sightings: Sighting[]
}

/** What a person decided after looking at the record. */
export type Verdict = 'open' | 'done' | 'partly' | 'notdone'
export const VERDICT_LABEL: Record<Verdict, string> = { open: 'Not decided', done: 'Work done', partly: 'Partly done', notdone: 'Not done' }
/** A question of "was this work done?", usually behind a bill. Either side may open it. */
export interface Claim { id: string; itemId: string; title: string; raisedBy: string; date: string; says: 'done' | 'notdone'; verdict: Verdict; note?: string; sharedAt?: string }

interface State { items: WorkItem[]; claims: Claim[] }

/* ---------------------------------------------------------------- demo data */
const KEY = 'tm.work.v2'
const ROOMS = ['Living', 'Dining', 'Kitchen', 'Corridor', 'Bedroom 1', 'Bath', 'Bedroom 2']
const addDays = (d: string, n: number) => new Date(new Date(`${d}T12:00Z`).getTime() + n * 864e5).toISOString().slice(0, 10)
type Row = [date: string, stage: Stage, rooms: string[], note?: string, walk?: string]

/** Where a walk passes through a room; nothing when it never did, so no picture is tied to a room the walker skipped. */
function spotIn(walkId: string, room: string): { walkId?: string; i?: number } {
  const { walks, drawings } = getWalkState()
  const w = walks.find((x) => x.id === walkId), d = drawings.find((x) => x.id === w?.drawingId)
  const hits = w && d ? walkPath(w).flatMap((q, i) => (roomAt(q.x, q.y, d)?.name === room ? [i] : [])) : []
  return hits.length ? { walkId, i: hits[Math.floor(hits.length / 2)] } : {}
}

function villa(): WorkItem[] {
  const mk = (levelId: string, trade: TradeId, contractor: string, plannedStart: string, plannedEnd: string, rooms: string[], rows: Row[]): WorkItem => ({
    id: `p-villa|${levelId}|${trade}`, projectId: 'p-villa', levelId, trade, contractor, plannedStart, plannedEnd, rooms,
    sightings: rows.flatMap(([date, stage, rs, note, walk], n) => rs.map((room, k) => ({ id: `${levelId}-${trade}-${n}-${k}`, date, room, stage, note, by: 'Site reviewer', ...(walk ? spotIn(walk, room) : {}) }))),
  })
  const G = 'villa-g', F = 'villa-1'
  return [
    mk(G, 'structure', 'Shree Construction', '2026-06-10', '2026-07-20', [WHOLE], [['2026-06-06', 'none', [WHOLE]], ['2026-06-20', 'active', [WHOLE], 'Columns up'], ['2026-07-18', 'done', [WHOLE], 'Slab cast']]),
    mk(G, 'brick', 'Shree Construction', '2026-07-25', '2026-09-05', ROOMS, [['2026-07-25', 'none', ROOMS], ['2026-08-08', 'active', ROOMS, 'Walls to half height'], ['2026-09-05', 'done', ROOMS]]),
    mk(G, 'plumbing', 'Aqua Services', '2026-09-10', '2026-10-15', ['Kitchen', 'Bath'], [['2026-09-05', 'none', ['Kitchen', 'Bath']], ['2026-09-19', 'active', ['Kitchen', 'Bath'], 'Pipes in the wall, before plaster'], ['2026-10-17', 'done', ['Kitchen', 'Bath']]]),
    mk(G, 'electrical', 'Bright Electricals', '2026-10-05', '2026-12-05', ROOMS, [
      ['2026-10-03', 'none', ROOMS, 'Bare walls'],
      ['2026-10-17', 'active', ROOMS, 'Conduits and boxes in the wall, before plaster'],
      ['2026-11-14', 'done', ['Kitchen', 'Corridor', 'Bath'], 'Switches and lights fitted'],
      ['2026-12-05', 'done', ['Living'], 'Switches and lights fitted', 'w0'],
      ['2026-12-10', 'done', ['Dining', 'Bedroom 1', 'Bedroom 2'], 'Switches and lights fitted', 'w1'],
    ]),
    mk(G, 'plaster', 'Shree Construction', '2026-10-20', '2026-11-20', ROOMS, [['2026-10-17', 'none', ROOMS], ['2026-10-31', 'active', ROOMS], ['2026-11-14', 'done', ROOMS]]),
    mk(G, 'tiling', 'Marble & Tile Co.', '2026-11-18', '2026-12-12', ROOMS, [
      ['2026-11-14', 'none', ROOMS, 'Screed only'],
      ['2026-11-28', 'active', ['Living', 'Dining'], 'Half of the floor laid'],
      ['2026-12-05', 'done', ['Living'], 'Floor laid', 'w0'],
      ['2026-12-10', 'done', ['Dining', 'Kitchen', 'Corridor'], 'Floor laid', 'w1'],
      ['2026-12-10', 'active', ['Bath'], 'Half of the floor laid', 'w1'],
      ['2026-12-10', 'none', ['Bedroom 1', 'Bedroom 2'], 'Screed only, no tiles', 'w1'],
    ]),
    mk(G, 'painting', 'Rang Decor', '2026-12-10', '2027-01-20', ROOMS, [['2026-12-10', 'none', ROOMS, undefined, 'w1']]),
    mk(G, 'doors', 'WoodCraft', '2026-12-15', '2027-01-15', ROOMS, [['2026-12-10', 'none', ROOMS, undefined, 'w1']]),
    mk(F, 'structure', 'Shree Construction', '2026-07-25', '2026-09-05', [WHOLE], [['2026-07-25', 'none', [WHOLE]], ['2026-08-08', 'active', [WHOLE], 'Columns up'], ['2026-09-05', 'done', [WHOLE], 'Slab cast']]),
    mk(F, 'brick', 'Shree Construction', '2026-09-10', '2026-10-25', ROOMS, [['2026-09-05', 'none', ROOMS], ['2026-09-19', 'active', ROOMS], ['2026-10-31', 'done', ROOMS]]),
    mk(F, 'plumbing', 'Aqua Services', '2026-11-01', '2026-11-30', ['Kitchen', 'Bath'], [['2026-10-31', 'none', ['Kitchen', 'Bath']], ['2026-11-14', 'active', ['Kitchen', 'Bath'], 'Pipes in the wall, before plaster'], ['2026-12-11', 'done', ['Kitchen', 'Bath'], undefined, 'w3']]),
    mk(F, 'electrical', 'Bright Electricals', '2026-11-20', '2027-01-25', ROOMS, [['2026-11-14', 'none', ROOMS, 'Bare walls'], ['2026-12-11', 'active', ['Living', 'Dining', 'Kitchen', 'Corridor'], 'Conduits and boxes in the wall, before plaster', 'w3'], ['2026-12-11', 'none', ['Bedroom 1', 'Bath', 'Bedroom 2'], 'Bare walls', 'w3']]),
    { ...mk(F, 'plaster', 'Shree Construction', '2026-12-05', '2027-01-10', ROOMS, [['2026-12-11', 'none', ROOMS, undefined, 'w3']]) },
    mk(F, 'tiling', 'Marble & Tile Co.', '2027-01-15', '2027-02-15', ROOMS, []),
    mk(F, 'painting', 'Rang Decor', '2027-02-10', '2027-03-20', ROOMS, []),
    mk(F, 'doors', 'WoodCraft', '2027-02-20', '2027-03-25', ROOMS, []),
  ].map((it) => (it.id === 'p-villa|villa-1|plaster' ? { ...it, sightings: [...it.sightings, { id: 'sug-1', date: '2026-12-11', room: 'Living', stage: 'active' as Stage, note: 'Wet plaster on one wall', by: 'Local vision model', ...spotIn('w4', 'Living'), suggested: true }] } : it))
}

/** A mark on the whole floor, looked at for one room: the walk shows every room it passed, so it opens there. */
export function markIn(s: Sighting, room: string): Sighting {
  if (s.room !== WHOLE || room === WHOLE) return s
  const spot = s.walkId ? spotIn(s.walkId, room) : {}
  if (spot.walkId) return { ...s, room, yaw: undefined, pitch: undefined, thumb: undefined, pano: undefined, at: undefined, ...spot }
  // The walk did not pass this room, or is gone: what was kept with the mark is shown.
  return s.pano ? { ...s, room } : { ...s, room, walkId: undefined, i: undefined }
}

/** Lakeview Hotel: every room of every floor, with the walks that saw it. */
function hotel(): WorkItem[] {
  const drawings = new Map(getWalkState().drawings.map((d) => [d.id, d]))
  return hotelLevels.flatMap((levelId) => {
    const names = drawings.get(sampleDrawingId(levelId))?.rooms?.filter((r) => !r.outdoor && !['Lift', 'Stairs', 'Ramp'].includes(r.name)).map((r) => r.name) ?? [WHOLE]
    const walked = new Set(hotelWalkDays(levelId))
    return HOTEL_TRADES.map((trade): WorkItem => {
      const d = hotelDays(levelId, trade), rooms = trade === 'structure' ? [WHOLE] : names, id = `${levelId}-${trade}`
      const see = (date: string, stage: Stage, where: string[]): Sighting[] => (date > HOTEL_SEEN ? [] : where.map((room, k) => {
        const walkId = walked.has(date) ? `h-${levelId}-${date}` : undefined
        return { id: `${id}-${stage}${where.length > 1 || room !== WHOLE ? `-${k}` : ''}`, date, room, stage, by: 'Site reviewer', ...(walkId ? (room === WHOLE ? { walkId, i: 0 } : spotIn(walkId, room)) : {}) }
      }))
      const sightings = [...see(d.before, 'none', [WHOLE]), ...see(d.begun, 'active', [WHOLE]), ...(rooms.length > 1 ? [...see(d.half, 'done', rooms.slice(0, Math.ceil(rooms.length / 2))), ...see(d.half, 'active', rooms.slice(Math.ceil(rooms.length / 2)))] : []), ...see(d.done, 'done', [WHOLE])]
      const it: WorkItem = { id: `p-hotel|${levelId}|${trade}`, projectId: 'p-hotel', levelId, trade, contractor: HOTEL_FIRMS[trade], plannedStart: d.plannedStart, plannedEnd: d.plannedEnd, rooms, sightings }
      // Two marks of the AI that wait for a person: the next rooms of a work in progress.
      const next = rooms[Math.ceil(rooms.length / 2)]
      if (HOTEL_AI.includes(id) && next && sightings.length) it.sightings = [...sightings, { id: `${id}-ai`, date: HOTEL_ROUND, room: next, stage: 'done', by: 'Local vision model', ...spotIn(`h-${levelId}-${HOTEL_ROUND}`, next), suggested: true }]
      return it
    })
  })
}
const HOTEL_AI = ['hA-floor-7-tiling', 'hA-floor-8-plaster']

/** Bigger sample projects: one item per level and trade, dates stepping up the building. */
function tower(p: Project, from: string, step: number, len: number, seenUntil: string, slow: number): WorkItem[] {
  const order: TradeId[] = ['structure', 'brick', 'plumbing', 'electrical', 'plaster', 'tiling', 'painting', 'doors']
  return p.buildings.flatMap((b) => b.levels.flatMap((l, li) => order.map((trade, ti) => {
    const lag = Math.round(li * slow)
    const plannedStart = addDays(from, li * step + ti * len)
    const plannedEnd = addDays(plannedStart, len)
    const s0 = addDays(plannedStart, lag), s1 = addDays(plannedEnd, lag + 4)
    const sightings: Sighting[] = []
    const see = (date: string, stage: Stage) => { if (date <= seenUntil) sightings.push({ id: `${l.id}-${trade}-${stage}`, date, room: WHOLE, stage, by: 'Site reviewer' }) }
    see(addDays(s0, -6), 'none'); see(s0, 'active'); see(s1, 'done')
    return { id: `${p.id}|${l.id}|${trade}`, projectId: p.id, levelId: l.id, trade, contractor: '', plannedStart, plannedEnd, rooms: [WHOLE], sightings }
  })))
}

function seed(): State {
  const ps = getProjects()
  const of = (id: string, f: (p: Project) => WorkItem[]) => { const p = ps.find((x) => x.id === id); return p ? f(p) : [] }
  return {
    items: [
      ...of('p-villa', villa),
      ...of('p-hotel', hotel),
      ...of('p-hospital', (p) => tower(p, '2027-02-01', 20, 30, '2026-12-18', 0)),
      ...of('p-river', (p) => tower(p, '2024-04-10', 14, 30, '2026-12-12', 0)),
    ],
    claims: [
      { id: 'c1', itemId: 'p-villa|villa-g|tiling', title: 'Final bill: floor tiling, ground floor', raisedBy: 'Marble & Tile Co.', date: '2026-12-14', says: 'done', verdict: 'open' },
      { id: 'c2', itemId: 'p-villa|villa-g|electrical', title: 'Payment refused: electrical, ground floor', raisedBy: 'Accounts', date: '2026-12-15', says: 'notdone', verdict: 'open' },
      { id: 'c3', itemId: 'p-hotel|hA-floor-5|plaster', title: 'Plaster, Tower A floor 5', raisedBy: 'Aravalli Builders', date: '2026-12-21', says: 'done', verdict: 'open' },
    ],
  }
}

/* ---------------------------------------------------------------- store */
function stored(): State | null {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (v && Array.isArray(v.items) && Array.isArray(v.claims)) return v } catch { /* fresh */ }
  return null
}
const load = (): State => stored() ?? seed()
let state = load()
const subs = new Set<() => void>()
/** False when the browser could not keep the change (storage full). */
let saved = true
function emit(next: State) {
  state = next
  if (isShared()) saved = true
  else try { localStorage.setItem(KEY, JSON.stringify(state)); saved = true } catch { saved = false }
  subs.forEach((f) => f())
  touched()
}
const recs = (s: State, set: Record<string, WorkSettings>): Rec[] => [
  ...s.items.map((i) => ({ id: `work:${i.id}`, kind: 'work', site: i.projectId, ref: i })),
  ...s.claims.map((c) => ({ id: `proof:${c.id}`, kind: 'proof', site: c.itemId.split('|')[0], ref: c })),
  ...Object.entries(set).map(([id, v]) => ({ id: `set:${id}`, kind: 'set', site: id, ref: v })),
]
addSource({
  read: () => recs(state, settings),
  toSeed: () => { settings = {}; emit(seed()) },
  old: () => { let set = {}; try { set = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') } catch { /* none */ } return recs(stored() ?? { items: [], claims: [] }, set) },
  write: (list) => {
    const of = <T,>(kind: string, now: T[], key: (x: T) => string) => {
      const mine = list.filter((x) => x.kind === kind)
      if (!mine.length) return now
      const by = new Map(mine.map((x) => [x.id, x.value as T | null]))
      const next = now.flatMap((x) => { const k = `${kind}:${key(x)}`; if (!by.has(k)) return [x]; const v = by.get(k)!; by.delete(k); return v === null ? [] : [v] })
      return [...[...by.values()].filter((v): v is NonNullable<typeof v> => v !== null).reverse(), ...next]
    }
    const sets = list.filter((x) => x.kind === 'set')
    if (!sets.length && !list.some((x) => x.kind === 'work' || x.kind === 'proof')) return
    if (sets.length) { settings = { ...settings }; for (const x of sets) { const id = x.id.slice(4); if (x.value === null) delete settings[id]; else settings[id] = x.value as WorkSettings } }
    emit({ items: of('work', state.items, (i) => i.id), claims: of('proof', state.claims, (c) => c.id) })
  },
})
export const useWork = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)
export const getWork = () => state
export const workSaved = () => saved
const uid = (p: string) => `${p}${Math.random().toString(36).slice(2, 9)}`
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const editItem = (id: string, f: (i: WorkItem) => WorkItem) => emit({ ...state, items: state.items.map((i) => (i.id === id ? f(i) : i)) })

function saveSettings(projectId: string, patch: Partial<WorkSettings>) {
  settings = { ...settings, [projectId]: { ...settingsOf(projectId), ...patch } }
  if (!isShared()) try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch { /* lost on reload */ }
  state = { ...state } // same record, read by new rules
  subs.forEach((f) => f())
  touched()
}

/** Rooms a level's work covers: the indoor rooms of its current drawing, else the level as a whole. */
function roomsOf(levelId: string, p: Project) {
  const l = allLevels(p).find((x) => x.l.id === levelId)?.l
  const v = l && currentVersion(l)
  const names = getWalkState().drawings.find((d) => d.id === v?.drawingId)?.rooms?.filter((r) => !r.outdoor).map((r) => r.name)
  if (names?.length) return names
  const parts = leafSections(p, levelId)
  return parts.length ? parts : [WHOLE]
}
const blank = (p: Project, levelId: string, trade: TradeId): WorkItem => ({ id: `${p.id}|${levelId}|${trade}`, projectId: p.id, levelId, trade, contractor: '', rooms: roomsOf(levelId, p), sightings: [] })

export const workActions = {
  /** Track the standard trades on every level of a project. */
  startPlan(p: Project) {
    // Only floors without any work: works a person deleted on another floor do not come back.
    const have = new Set(state.items.map((i) => i.levelId))
    emit({ ...state, items: [...state.items, ...allLevels(p).filter(({ l }) => !have.has(l.id)).flatMap(({ l }) => tradesOf(p.id).map((t) => blank(p, l.id, t.id)))] })
  },
  setMode(projectId: string, mode: CountMode) { saveSettings(projectId, { mode }) },
  /** A new kind of work for a site, not put on any floor yet. */
  addKind(projectId: string, label: string) { const id = `own-${uid('')}`; saveSettings(projectId, { own: [...settingsOf(projectId).own, { id, label }] }); return id },
  renameKind(projectId: string, id: string, label: string) { saveSettings(projectId, { own: settingsOf(projectId).own.map((o) => (o.id === id ? { ...o, label } : o)) }) },
  /** Use a standard type again. */
  bringBack(projectId: string, id: string) { saveSettings(projectId, { hide: settingsOf(projectId).hide?.filter((x) => x !== id) }) },
  /** Take a work off its floor, with what was seen of it and any proof made from it. */
  removeWork(id: string) { emit({ items: state.items.filter((i) => i.id !== id), claims: state.claims.filter((c) => c.itemId !== id) }) },
  removeTrade(projectId: string, trade: TradeId) {
    const gone = new Set(state.items.filter((i) => i.projectId === projectId && i.trade === trade).map((i) => i.id))
    const s = settingsOf(projectId)
    saveSettings(projectId, TRADES.some((t) => t.id === trade) ? { hide: [...(s.hide ?? []), trade] } : { own: s.own.filter((o) => o.id !== trade) })
    emit({ items: state.items.filter((i) => !gone.has(i.id)), claims: state.claims.filter((c) => !gone.has(c.itemId)) })
  },
  update(id: string, patch: Partial<Pick<WorkItem, 'contractor' | 'plannedStart' | 'plannedEnd'>>) { editItem(id, (i) => ({ ...i, ...patch })) },
  mark(p: Project, levelId: string, trade: TradeId, s: Omit<Sighting, 'id'>) {
    const id = `${p.id}|${levelId}|${trade}`
    const old = state.items.find((i) => i.id === id) ?? blank(p, levelId, trade)
    const rooms = old.rooms.includes(s.room) || s.room === WHOLE || old.rooms.some((r) => r.startsWith(s.room + PATH)) ? old.rooms : [...old.rooms, s.room] // "Whole level" stays: one room seen done never makes the level done
    const next = { ...old, rooms, sightings: [...old.sightings, { ...momentOf(s.walkId, s.i), ...s, id: uid('s') }] }
    emit({ ...state, items: [...state.items.filter((i) => i.id !== id), next] })
    return id
  },
  confirm(itemId: string, sightingId: string, by = 'you') { editItem(itemId, (i) => ({ ...i, sightings: i.sightings.map((s) => (s.id === sightingId ? { ...s, suggested: false, by: `AI, confirmed by ${by}` } : s)) })) },
  removeSighting(itemId: string, sightingId: string) { editItem(itemId, (i) => ({ ...i, sightings: i.sightings.filter((s) => s.id !== sightingId) })) },
  addClaim(c: Omit<Claim, 'id'>) { const id = uid('c'); emit({ ...state, claims: [{ ...c, id }, ...state.claims] }); return id },
  updateClaim(id: string, patch: Partial<Claim>) { emit({ ...state, claims: state.claims.map((c) => (c.id === id ? { ...c, ...patch } : c)) }) },
  removeClaim(id: string) { emit({ ...state, claims: state.claims.filter((c) => c.id !== id) }) },
  /** After the sections of a floor changed: its work is followed over the sections it now has. Floors with drawn rooms keep their rooms. */
  fitSections(p: Project, floorId: string, before: string[]) {
    const now = leafSections(p, floorId), known = new Set([WHOLE, ...before])
    emit({ ...state, items: state.items.map((i) => (i.projectId === p.id && i.levelId === floorId && i.rooms.every((r) => known.has(r)) ? { ...i, rooms: now.length ? now : [WHOLE] } : i)) })
  },
  /** A renamed section keeps its marks. */
  renameSection(projectId: string, floorId: string, from: string, to: string) {
    const f = (r: string) => (r === from ? to : r.startsWith(from + PATH) ? to + r.slice(from.length) : r)
    emit({ ...state, items: state.items.map((i) => (i.projectId === projectId && i.levelId === floorId ? { ...i, rooms: i.rooms.map(f), sightings: i.sightings.map((s) => ({ ...s, room: f(s.room) })) } : i)) })
  },
  removeWalkMarks(walkId: string) { emit({ ...state, items: state.items.map((i) => (i.sightings.some((s) => s.walkId === walkId) ? { ...i, sightings: i.sightings.filter((s) => s.walkId !== walkId) } : i)) }) },
  reset() { settings = {}; if (!isShared()) try { localStorage.removeItem(SETTINGS_KEY) } catch { /* nothing kept */ } emit(seed()) },
  /** Dates and contractors of many works at once (Excel, or a whole column). Makes the work when it is not followed yet. */
  setMany(p: Project, list: { levelId: string; trade: TradeId; patch: Partial<Pick<WorkItem, 'contractor' | 'plannedStart' | 'plannedEnd'>> }[]) {
    const by = new Map(state.items.map((i) => [i.id, i]))
    for (const x of list) { const id = `${p.id}|${x.levelId}|${x.trade}`; by.set(id, { ...(by.get(id) ?? blank(p, x.levelId, x.trade)), ...x.patch }) }
    emit({ ...state, items: [...by.values()] })
  },
}

/* ---------------------------------------------------------------- reading the record */
/** Marks made while a walk is still in review wait until that walk is published. */
const inReview = (s: Sighting) => !!s.walkId && getWalkState().walks.some((w) => w.id === s.walkId && w.status !== 'published')
/** Sightings that count under the site's setting, oldest first. An AI mark counts by itself only when the site chose that. */
export const counted = (it: WorkItem) => it.sightings.filter((s) => (!s.suggested || settingsOf(it.projectId).mode === 'ai') && !inReview(s)).sort((a, b) => a.date.localeCompare(b.date))
/** A mark on a whole floor or section covers everything inside it. */
const inRoom = (s: Sighting, room: string) => s.room === room || s.room === WHOLE || room.startsWith(s.room + PATH)
/** Everything seen of one room, oldest first. */
export const roomSightings = (it: WorkItem, room: string) => counted(it).filter((s) => inRoom(s, room))
export function roomState(it: WorkItem, room: string): { stage: Stage; seen?: Sighting } {
  const seen = counted(it).filter((s) => inRoom(s, room)).at(-1)
  return { stage: seen?.stage ?? 'none', seen }
}
export const itemShare = (it: WorkItem) => (it.rooms.length ? it.rooms.reduce((n, r) => n + SHARE[roomState(it, r).stage], 0) / it.rooms.length : 0)
export function itemStage(it: WorkItem): Stage {
  const st = it.rooms.map((r) => roomState(it, r).stage)
  return st.length && st.every((x) => x === 'done') ? 'done' : st.some((x) => x !== 'none') ? 'active' : 'none'
}
/** Walks are not continuous, so a start or finish is known only to lie between two of them. */
export interface Between { after?: string; by: string }
export function startedBetween(it: WorkItem): Between | null {
  const all = counted(it)
  const first = all.find((s) => s.stage !== 'none')
  return first ? { after: all.filter((s) => s.stage === 'none' && s.date < first.date).at(-1)?.date, by: first.date } : null
}
export function finishedBetween(it: WorkItem): Between | null {
  if (itemStage(it) !== 'done') return null
  const all = counted(it)
  let out: Between | null = null
  for (const r of it.rooms) {
    const rs = all.filter((s) => inRoom(s, r))
    // The finish is the first "done" after the last time it was seen not done (work can be reopened).
    const lastNot = rs.filter((s) => s.stage !== 'done').at(-1)?.date
    const done = rs.find((s) => s.stage === 'done' && (!lastNot || s.date >= lastNot))
    if (done && (!out || done.date > out.by)) out = { after: lastNot, by: done.date }
  }
  return out
}
export const lastSeen = (it: WorkItem) => counted(it).at(-1)?.date
/** What people saw, oldest first. AI marks nobody confirmed are never in it: this is what money is decided on. */
export const personMarks = (it: WorkItem) => it.sightings.filter((s) => !s.suggested && !inReview(s)).sort((a, b) => a.date.localeCompare(b.date))
/** The newest thing a person saw of each room. */
export function personRooms(it: WorkItem) {
  const all = personMarks(it)
  return it.rooms.map((room) => ({ room, seen: all.filter((s) => inRoom(s, room)).at(-1) }))
}
/** How far the work is by what people saw. */
export const personShare = (it: WorkItem) => (it.rooms.length ? personRooms(it).reduce((n, r) => n + SHARE[r.seen?.stage ?? 'none'], 0) / it.rooms.length : 0)
export const dayGap = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
export type PaceKind = 'late' | 'over' | 'ahead' | 'ok' | 'none' | 'done' | 'slow'
export const PACE_LABEL: Record<PaceKind, string> = { late: 'Not started, late', over: 'Running over', ahead: 'Ahead', ok: 'On plan', none: 'No dates', done: 'Finished', slow: 'Finished late' }
/** Against the planned dates: should have begun, takes longer than planned, or began or finished early. */
export function pace(it: WorkItem, d = today()): { kind: PaceKind; days: number } {
  if (!it.plannedStart || !it.plannedEnd) return { kind: 'none', days: 0 }
  const st = itemStage(it)
  if (st === 'none') return it.plannedStart < d ? { kind: 'late', days: dayGap(it.plannedStart, d) } : { kind: 'ok', days: 0 }
  if (st === 'active' && it.plannedEnd < d) return { kind: 'over', days: dayGap(it.plannedEnd, d) }
  const by = st === 'done' ? finishedBetween(it)?.by : startedBetween(it)?.by
  const plan = st === 'done' ? it.plannedEnd : it.plannedStart
  if (by && by < plan) return { kind: 'ahead', days: dayGap(by, plan) }
  if (st !== 'done') return { kind: 'ok', days: 0 }
  // Late only when it was still seen unfinished after the planned day: between two walks nobody knows.
  const open = finishedBetween(it)?.after
  return open && open > it.plannedEnd ? { kind: 'slow', days: dayGap(it.plannedEnd, open) } : { kind: 'done', days: 0 }
}
/** The one thing to know about several works: the longest delay, else what is ahead. */
export function worstPace(its: WorkItem[]): { kind: PaceKind; days: number } {
  const all = its.map((i) => ({ ...pace(i), open: itemStage(i) !== 'done' }))
  const max = (k: PaceKind, a = all) => a.filter((x) => x.kind === k).sort((x, y) => y.days - x.days)[0]
  return max('over') ?? max('late') ?? max('ahead', all.filter((x) => x.open)) ?? { kind: all.some((x) => x.kind !== 'none') ? 'ok' : 'none', days: 0 }
}
const plannedShare = (it: WorkItem, d = today()) => (!it.plannedStart || !it.plannedEnd ? 0 : d < it.plannedStart ? 0 : d > it.plannedEnd ? 1 : 0.5)
/** Behind plan: should be finished and was not seen done, or should have begun and was not seen begun. */
export function isBehind(it: WorkItem, d = today()) {
  const st = itemStage(it)
  return (!!it.plannedEnd && it.plannedEnd < d && st !== 'done') || (!!it.plannedStart && it.plannedStart < d && st === 'none')
}
/** Further than the plan says today: begun before its start, or done before its finish. */
export function isAhead(it: WorkItem, d = today()) {
  const st = itemStage(it)
  return (!!it.plannedStart && d < it.plannedStart && st !== 'none') || (!!it.plannedEnd && d < it.plannedEnd && st === 'done')
}
export interface Mix { ok: number; ahead: number; late: number }
/** All work as parts of 100: done as planned, done ahead of plan, and what should be done by now but is not. */
export function workMix(its: WorkItem[], d = today()): Mix {
  const m = { ok: 0, ahead: 0, late: 0 }
  for (const i of its) {
    const n = itemShare(i)
    m[isAhead(i, d) ? 'ahead' : 'ok'] += n
    if (isBehind(i, d)) m.late += Math.max(0, plannedShare(i, d) - n)
  }
  const k = 100 / (its.length || 1)
  return { ok: m.ok * k, ahead: m.ahead * k, late: m.late * k }
}
export interface Progress { items: WorkItem[]; done: number; planned: number | null; behind: WorkItem[]; now: TradeId[]; asOf?: string }
export function projectProgress(projectId: string, items = state.items): Progress {
  const its = items.filter((i) => i.projectId === projectId)
  const mean = (f: (i: WorkItem) => number, a = its) => (a.length ? Math.round((a.reduce((n, i) => n + f(i), 0) / a.length) * 100) : 0)
  const withPlan = its.filter((i) => i.plannedStart && i.plannedEnd)
  return {
    items: its,
    done: mean(itemShare),
    planned: withPlan.length === its.length && its.length ? mean((i) => plannedShare(i)) : null,
    behind: its.filter((i) => isBehind(i)),
    now: tradesOf(projectId).map((t) => t.id).filter((t) => its.some((i) => i.trade === t && itemStage(i) === 'active')),
    asOf: its.map(lastSeen).filter((x): x is string => !!x).sort().at(-1),
  }
}
/** One level: how far all its tracked work is, and what is left. */
export function levelProgress(p: Project, items: WorkItem[]) {
  return p.buildings.flatMap((b) => [...floorsOf(b)].reverse().map((l) => {
    const its = tradesOf(p.id).flatMap((t) => items.filter((i) => i.levelId === l.id && i.trade === t.id))
    const left = its.filter((i) => itemStage(i) !== 'done')
    const share = its.length ? its.reduce((n, i) => n + itemShare(i), 0) / its.length : 0
    const stage: Stage = its.length && !left.length ? 'done' : share > 0 ? 'active' : 'none'
    return {
      b, l, its, left, stage,
      // Never rounds up to 100% while work is left.
      done: stage === 'done' ? 100 : Math.min(99, Math.round(share * 100)),
      behind: its.filter((i) => isBehind(i)).length,
      asOf: its.map(lastSeen).filter((x): x is string => !!x).sort().at(-1),
      plannedEnd: its.length && its.every((i) => i.plannedEnd) ? its.map((i) => i.plannedEnd!).sort().at(-1) : undefined,
    }
  }))
}
export type LevelProgress = ReturnType<typeof levelProgress>[number]
export function itemPlace(it: WorkItem) {
  const p = getProjects().find((x) => x.id === it.projectId)
  const hit = p && allLevels(p).find(({ l }) => l.id === it.levelId)
  return { project: p?.name ?? 'Deleted project', level: hit ? `${p.buildings.length > 1 ? `${hit.b.name} · ` : ''}${hit.l.name}` : 'Deleted level' }
}
/** Longest stretch without a sighting between the first and the last: where the record is blind. */
export function longestGap(it: WorkItem) {
  const ds = [...new Set(counted(it).map((s) => s.date))]
  let best: { from: string; to: string; days: number } | null = null
  for (let k = 1; k < ds.length; k++) {
    const days = Math.round((new Date(ds[k]).getTime() - new Date(ds[k - 1]).getTime()) / 864e5)
    if (!best || days > best.days) best = { from: ds[k - 1], to: ds[k], days }
  }
  return best
}

export const fmtDay = (d?: string) => (d ? new Date(`${d.slice(0, 10)}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
export const betweenText = (b: Between | null, none: string) => (!b ? none : b.after ? `between ${fmtDay(b.after)} and ${fmtDay(b.by)}` : `on or before ${fmtDay(b.by)}`)

/** What the record shows, in neutral words. It never says who is right: a person decides. */
export function finding(it: WorkItem): { head: string; lines: string[]; stage: Stage; seen: boolean } {
  const stage = itemStage(it)
  const by = (s: Stage) => it.rooms.filter((r) => roomState(it, r).stage === s)
  const last = lastSeen(it)
  if (!last) return { head: 'Never seen on a walk: the record cannot answer', lines: [], stage, seen: false }
  const done = by('done')
  const head = stage === 'done' ? (it.rooms.includes(WHOLE) ? 'Seen done in all of the level' : it.rooms.length === 1 ? `Seen done in ${it.rooms[0]}` : `Seen done in all ${it.rooms.length} rooms`)
    : stage === 'active' ? (it.rooms.length === 1 ? `In progress when last seen, ${fmtDay(last)}` : it.rooms.includes(WHOLE) ? (done.length ? `Seen done in ${done.join(', ')} only, not in the whole level` : `In progress when last seen, ${fmtDay(last)}`) : `Seen done in ${done.length} of ${it.rooms.length} rooms`)
      : `Not started when last seen, ${fmtDay(last)}`
  const lines = [`Started ${betweenText(startedBetween(it), 'not seen started')}.`, stage === 'done' ? `Finished ${betweenText(finishedBetween(it), '')}.` : `Not seen finished as of ${fmtDay(last)}. Work after that date is not in the record.`]
  const ai = counted(it).filter((s) => s.suggested).length
  if (ai) lines.push(`${ai} of these marks ${ai === 1 ? 'was' : 'were'} made by AI and not checked by a person.`)
  if (it.rooms.length > 1 && stage !== 'done') {
    if (by('active').length) lines.push(`In progress: ${by('active').join(', ')}.`)
    if (by('none').length) { const none = by('none').filter((r) => r !== WHOLE); if (none.length) lines.push(`Not started: ${none.join(', ')}.`) }
  }
  return { head, lines, stage, seen: true }
}

/* ---------------------------------------------------------------- answering questions */
export interface Answer { text: string; items?: WorkItem[]; follow?: string[]; proof?: boolean }
const HELP = ['When did the electrical work start and finish in Villa A?', 'What is behind plan?', 'What changed in the last two weeks?', 'Proof of tiling on the ground floor of Villa A']

/**
 * Answers from the work record by matching words (trade, project, level, question). No language model: same question, same answer.
 * The on-premises language model will later understand freer wording; the facts will still come from here.
 */
export function answerFromRecord(q: string, scopeProject?: string): Answer {
  const ps = getProjects().filter((p) => !p.archived)
  const lc = q.toLowerCase()
  const named = ps.find((p) => lc.includes(p.name.toLowerCase())) ?? ps.find((p) => p.id === scopeProject)
  const trade = everyTrade().find((t) => t.words.test(q))
  const pool = state.items.filter((i) => ps.some((p) => p.id === i.projectId) && (!named || i.projectId === named.id))
  const byDate = (a: WorkItem, b: WorkItem) => (lastSeen(b) ?? '').localeCompare(lastSeen(a) ?? '')

  if (!trade && /behind|late|delay|overdue|देर|पीछे/i.test(q)) {
    const late = pool.filter((i) => isBehind(i)).sort(byDate)
    return late.length ? { text: `${late.length} work${late.length > 1 ? 's are' : ' is'} behind plan${named ? ` in ${named.name}` : ''}. The most recently seen are below.`, items: late.slice(0, 4) } : { text: `Nothing is behind plan${named ? ` in ${named.name}` : ''}.` }
  }
  if (!trade && /chang|new|this week|last week|two weeks|हफ्त|हफ़्त|बदल/i.test(q)) {
    const since = addDays(today(), -14)
    const hit = pool.filter((i) => counted(i).some((s) => s.date >= since && s.stage !== 'none')).sort(byDate)
    return hit.length ? { text: `Since ${fmtDay(since)}, work was seen moving on ${hit.length} item${hit.length > 1 ? 's' : ''}${named ? ` in ${named.name}` : ''}.`, items: hit.slice(0, 4) } : { text: `No work was seen moving since ${fmtDay(since)}${named ? ` in ${named.name}` : ''}. That can also mean nobody walked.` }
  }
  if (!trade) return { text: 'I can answer about work: when it started and finished, what is behind plan, what changed, and proof for a bill. Name the work, for example electrical or tiling.', follow: HELP }

  const items = pool.filter((i) => i.trade === trade.id)
  // Ask back only among projects where this work was seen at all.
  const begun = items.filter((i) => startedBetween(i))
  const projects = [...new Set((begun.length ? begun : items).map((i) => i.projectId))]
  if (!items.length) return { text: `${trade.label} is not tracked${named ? ` in ${named.name}` : ''} yet.` }
  if (projects.length > 1) return { text: `${trade.label} is tracked in ${projects.length} projects. Which one?`, follow: projects.map((id) => `${q.replace(/[?？।]\s*$/, '')} · ${ps.find((p) => p.id === id)!.name}`) }
  // A level named in the question; "first" also means Floor 1.
  const lvl = items.filter((i) => {
    const name = itemPlace(i).level.toLowerCase()
    const short = name.split(' · ').at(-1)!
    return lc.includes(short) || (/\bground\b|ग्राउंड/.test(lc) && short.startsWith('ground')) || (/\bfirst\b|फर्स्ट|पहल/.test(lc) && /^(first floor|floor 1)$/.test(short))
  })
  const pick = (lvl.length ? lvl : items).slice()
  if (/proof|payment|bill|evidence|सबूत|पेमेंट|भुगतान|बिल/i.test(q)) {
    if (pick.length > 1) return { text: `${trade.label} proof is made for one level. Which one?`, follow: pick.slice(0, 6).map((i) => `Proof of ${trade.label.toLowerCase()} on ${itemPlace(i).level} of ${itemPlace(i).project}`) }
    const f = finding(pick[0])
    return { text: `${f.head}. ${f.lines.join(' ')}`, items: pick, proof: true }
  }
  if (pick.length === 1) { const f = finding(pick[0]); return { text: `${f.head}. ${f.lines.join(' ')}`, items: pick } }
  const starts = pick.map(startedBetween).filter((x): x is Between => !!x).sort((a, b) => a.by.localeCompare(b.by))
  const doneN = pick.filter((i) => itemStage(i) === 'done').length
  const ends = pick.map(finishedBetween).filter((x): x is Between => !!x).sort((a, b) => a.by.localeCompare(b.by))
  const place = itemPlace(pick[0]).project
  if (!starts.length) return { text: `${trade.label} in ${place} has not been seen started on any walk.` }
  const live = pick.filter((i) => itemStage(i) === 'active').sort(byDate)
  return {
    text: `${trade.label} in ${place} started ${betweenText(starts[0], '')}. ${doneN === pick.length ? `It finished ${betweenText(ends.at(-1) ?? null, '')}.` : `It is not finished: done on ${doneN} of ${pick.length} levels.`}`,
    items: [...live, ...pick.filter((i) => itemStage(i) === 'done').sort(byDate)].slice(0, 4),
  }
}
