import { useMemo, useState } from 'react'
import { Box, Button, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import { useTickets } from '../../state/TicketsContext'
import { TOKENS } from '../../theme/graphite'
import { askable, lineNotes, lineText, type CheckWith, type Line, type LineState } from './billCheck'
import { STAGE_COLOR } from './Evidence'
import { useLocalPicture, walkFiles } from './localUi'
import { PersonField, Sheet, useMe } from './pageParts'
import { Contact, missedText } from './PlanPages'
import type { Project } from './projectData'
import { RoundPicture } from './RoundPicture'
import { useBillDays } from './settings'
import { docActions, docsOf, newId, person, useDocs, type WalkPlan } from './siteData'
import { SplitPane } from './SplitPane'
import { useOpenSetup } from './setupLink'
import { camYaw, dateLook, fmtAt, momentOf, roomAt, useWalks, walkPath, type Walk } from './walkData'
import { WalkMap } from './WalkMap'
import { usePano } from './walkPictures'
import { viewThumb } from './workPictures'
import { Dot } from './WalksTable'
import { fmtDay, itemPlace, personRooms, STAGE_LABEL, today, tradeLabel, useWork, WHOLE, workActions, type Stage, type WorkItem } from './workData'

const S = TOKENS.status
export const LINE_COLOR: Record<LineState, string> = { ok: S.success, more: S.danger, paid: S.danger, gone: S.danger, ai: S.warning, review: S.warning, look: S.warning, hidden: S.warning, never: S.warning, part: S.warning, old: S.warning }

/** Everything a bill or a proof is compared with. */
export function useCheckWith(p: Project): CheckWith {
  const { items } = useWork(), docs = useDocs(), { walks } = useWalks(), { tickets } = useTickets(), oldDays = useBillDays()
  return useMemo(() => ({ p, items, docs, walks, tickets, oldDays }), [p, items, docs, walks, tickets, oldDays])
}

/** The result of one claim with its reason; who was asked to check, if somebody was. */
export function LineResult({ p, l }: { p: Project; l: Line }) {
  const t = lineText(l), a = l.asked, u = a && person(a.plan.who)
  const waits = a && a.state !== 'walked' && l.state !== 'ok'
  return (
    <Box sx={{ minWidth: 0 }}>
      <Dot color={LINE_COLOR[l.state]}>{t.head}</Dot>
      <Typography variant="caption" color="textSecondary" component="div">{[t.why, ...lineNotes(l)].filter(Boolean).join(' · ')}</Typography>
      {waits && <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
        <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium }}>{a.state === 'late' ? `Check is late: ${u?.displayName ?? 'nobody'}, due ${fmtDay(a.plan.until)}` : `Check asked: ${u?.displayName ?? 'nobody'}, by ${fmtDay(a.plan.until)}`}</Typography>
        {a.state === 'late' && u && <Contact username={a.plan.who} text={missedText(p, { plan: a.plan, date: a.plan.until ?? '', missed: [], total: 1, state: 'missed' })} />}
      </Stack>}
    </Box>
  )
}

/** The one thing to do next about a claim that is not sure. */
export function NextStep({ p, l, onAsk }: { p: Project; l: Line; onAsk: () => void }) {
  const { canEdit } = useMe()
  const setup = useOpenSetup()
  // The result changes with the first room somebody marks; the window stays open until they close it.
  const [look, setLook] = useState<Walk | null>(null)
  if (!canEdit || !l.item) return null
  return (
    <>
      {l.state === 'look' && <Button size="small" variant="contained" onClick={() => setLook(l.walk!)}>Check it</Button>}
      {l.state === 'review' && <Button size="small" variant="contained" onClick={() => setup(p.id, 'walks')}>Review</Button>}
      {askable(l) && (!l.asked || l.asked.state === 'walked') && <Button size="small" variant={l.state === 'more' ? 'outlined' : 'contained'} onClick={onAsk}>Ask to check</Button>}
      {look && <CheckWalk p={p} it={l.item} w={look} onClose={() => setLook(null)} />}
    </>
  )
}

/** Ask somebody to walk the floors again: one planned walk, shown with the other walks until it is made. */
export function AskCheck({ p, lines, bill, onClose }: { p: Project; lines: Line[]; bill?: { id: string; no: string }; onClose: () => void }) {
  const docs = useDocs()
  const [who, setWho] = useState(() => docsOf(docs, p.id, 'plan').find((x) => person(x.who))?.who ?? '')
  const [until, setUntil] = useState(() => { const d = new Date(`${today()}T12:00Z`); d.setUTCDate(d.getUTCDate() + 2); return d.toISOString().slice(0, 10) })
  const its = lines.flatMap((l) => (l.item ? [l.item] : []))
  const save = () => {
    const now = new Date(), at = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    const plan: WalkPlan = { kind: 'plan', id: newId('plan'), siteId: p.id, name: bill ? `Check for bill ${bill.no}` : `Check ${its.map((i) => `${tradeLabel(i.trade)} ${itemPlace(i).level}`).join(', ')}`, levels: [...new Set(its.map((i) => i.levelId))], who, days: [], from: today(), until, check: { billId: bill?.id, items: its.map((i) => i.id), at, why: lines.map((l) => (l.item ? `${tradeLabel(l.item.trade)}, ${itemPlace(l.item).level}${l.rooms.length && !l.rooms.includes(WHOLE) ? `: ${l.rooms.join(', ')}` : ''}` : '')).filter(Boolean).join('; ') } }
    docActions.put(plan)
    onClose()
  }
  return (
    <Sheet open title="Ask for a new check" sub={bill ? `Bill ${bill.no} · ${p.name}` : p.name} onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!who || !until || until < today()} onClick={save}>Ask</Button></>}>
      <Box>{lines.map((l) => l.item && (
        <Box key={l.item.id} sx={{ py: 0.75, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
          <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{tradeLabel(l.item.trade)} · {itemPlace(l.item).level}</Typography>
          <Typography variant="caption" color="textSecondary">{l.rooms.includes(WHOLE) || l.rooms.length === l.item.rooms.length ? 'Whole floor' : `Not seen done: ${l.rooms.join(', ')}`}</Typography>
        </Box>))}</Box>
      <PersonField label="Who walks it" value={who} onChange={setWho} />
      <TextField size="small" type="date" label="By" value={until} onChange={(e) => setUntil(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      <Typography variant="caption" color="textSecondary">It shows under Walks until somebody walked these floors. No message is sent yet; contact buttons appear when it is late.</Typography>
    </Sheet>
  )
}

/**
 * A walk that is already here, checked for one work, room by room: the 360 of the room, and one click to say how far the work is.
 * The rooms not seen done come first.
 */
export function CheckWalk({ p, it, w, onClose }: { p: Project; it: WorkItem; w: Walk; onClose: () => void }) {
  const me = useMe()
  const { drawings } = useWalks()
  const d = drawings.find((x) => x.id === w.drawingId), path = useMemo(() => walkPath(w), [w])
  // The rooms this walk passed, with the middle of the walker's time in each.
  const rooms = useMemo(() => {
    if (it.rooms.includes(WHOLE) || !d?.rooms?.length) return [{ room: it.rooms[0], i: Math.floor(path.length / 2) }]
    const at = new Map<string, number[]>()
    path.forEach((q, i) => { const r = roomAt(q.x, q.y, d)?.name; if (r && it.rooms.includes(r)) at.set(r, [...(at.get(r) ?? []), i]) })
    return [...at].map(([room, is]) => ({ room, i: is[Math.floor(is.length / 2)] }))
  }, [it.rooms, d, path])
  const day = w.at.slice(0, 10)
  const now = new Map(personRooms(it).map((x) => [x.room, x.seen]))
  const told = (r: string) => (now.get(r)?.walkId === w.id ? now.get(r)!.stage : undefined)
  const [order] = useState(() => [...rooms].sort((a, b) => Number(now.get(a.room)?.stage === 'done') - Number(now.get(b.room)?.stage === 'done')))
  const [pos, setPos] = useState({ room: order[0]?.room ?? '', i: order[0]?.i ?? 0 })
  const [yaw, setYaw] = useState<number>()
  const pt = path[pos.i], moment = momentOf(w.id, pos.i), kept = usePano(moment?.pano)
  const local = useLocalPicture(w.local ? walkFiles(w) : [], pt?.t ?? 0, w.local ? w.frames?.[pos.i] : undefined, w.local ? w.id : undefined)
  const src = w.local ? local : kept, first = w.real || w.local ? 180 : pt?.heading ?? 0
  const passed = rooms.length, missing = it.rooms.filter((r) => r !== WHOLE && !rooms.some((x) => x.room === r))
  const say = async (stage: Stage) => {
    const look = yaw ?? first
    const thumb = src ? await viewThumb(src, look, -5) : undefined
    workActions.mark(p, it.levelId, it.trade, { date: day, room: pos.room, stage, by: me.name, walkId: w.id, i: pos.i, yaw: look, pitch: -5, thumb })
    const next = order.find((x) => x.room !== pos.room && !told(x.room) && now.get(x.room)?.stage !== 'done')
    if (next) { setPos(next); setYaw(undefined) }
  }
  if (!pt) return null
  return (
    <Sheet open wide title={`${tradeLabel(it.trade)}, ${itemPlace(it).level}`} sub={`Walk of ${fmtAt(w.at)}`} onClose={onClose} actions={<Button variant="contained" onClick={onClose}>Close</Button>}>
      <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {passed > 1 && order.map((x) => { const st = told(x.room) ?? now.get(x.room)?.stage, on = x.room === pos.room; return (
          <Tooltip key={x.room} title={told(x.room) ? `${STAGE_LABEL[told(x.room)!]} on this walk` : now.get(x.room) ? `${STAGE_LABEL[now.get(x.room)!.stage]}, seen ${fmtDay(now.get(x.room)!.date)}` : 'Not seen yet'}>
            <Button size="small" variant={on ? 'contained' : 'outlined'} aria-pressed={on} onClick={() => { setPos(x); setYaw(undefined) }} startIcon={<Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: st ? STAGE_COLOR[st] : 'transparent', border: 1.5, borderColor: st ? (on ? '#FFFFFF' : STAGE_COLOR[st]) : 'text.disabled' }} />}>{x.room}</Button>
          </Tooltip>) })}
      </Stack>
      <SplitPane height="max(320px, calc(100vh - 400px))"
        left={d && <WalkMap key={d.id} drawing={d} path={path} at={pt} yaw={camYaw(w, pt, yaw ?? first)} onPointClick={(q) => { const i = path.indexOf(q), r = roomAt(q.x, q.y, d)?.name; if (i >= 0) { setPos({ i, room: r && it.rooms.includes(r) ? r : pos.room }); setYaw(undefined) } }} />}
        right={<RoundPicture key={`${w.id}|${pos.i}`} src={src} look={dateLook(w.at, w.drawingId)} yaw={first} height="max(320px, calc(100vh - 400px))" onYaw={setYaw} info={<><strong>{fmtDay(w.at)}</strong> · {pos.room}</>} label={pos.room} />} />
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <DirectionsWalkRoundedIcon color="action" />
        <Typography variant="body2" sx={{ flex: 1 }}>How far is {tradeLabel(it.trade).toLowerCase()} in <b>{pos.room}</b>?{missing.length > 0 && ` This walk did not pass ${missing.join(', ')}.`}</Typography>
        <ToggleButtonGroup exclusive size="small" disabled={!me.canEdit} value={told(pos.room) ?? null} onChange={(_, v: Stage | null) => v && void say(v)} aria-label="How far the work is">
          {(['none', 'active', 'done'] as Stage[]).map((x) => <ToggleButton key={x} value={x} sx={{ px: 2 }}>{STAGE_LABEL[x]}</ToggleButton>)}
        </ToggleButtonGroup>
      </Stack>
    </Sheet>
  )
}
