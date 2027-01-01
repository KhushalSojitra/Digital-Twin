import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Box, Button, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import { TOKENS } from '../../theme/graphite'
import type { Ticket } from '../../data/tickets'
import { useTickets } from '../../state/TicketsContext'
import { useMe } from './pageParts'
import { sightingPicture, useBehind } from './evidencePics'
import { RoundPicture } from './RoundPicture'
import { afterOf, beforeOf, ticketsOfWork, TicketView360 } from './TicketRound'
import { currentVersion, drawingPlace, getProjects, kindOf, sheetKindsOf, versionsOf, type SheetKind } from './projectData'
import { SetupButton } from './setupLink'
import { SplitPane } from './SplitPane'
import { camYaw, fmtAt, fmtSec, useWalks } from './walkData'
import { WalkMap } from './WalkMap'
import { goTo } from './workNav'
import { behind } from './evidencePics'
import { counted, fmtDay, markIn, roomSightings, roomState, STAGE_LABEL, tradeLabel, WHOLE, workActions, type Sighting, type Stage, type TradeId, type WorkItem } from './workData'

const S = TOKENS.status
export const STAGE_COLOR: Record<Stage, string> = { none: TOKENS.data.neutral, active: S.info, done: S.success }
/** The drawing a kind of work is built from. Others are compared with the floor plan. */
const SHEET_OF: Partial<Record<TradeId, SheetKind>> = { electrical: 'Electrical', plumbing: 'Plumbing', structure: 'Structure' }

const clock = (time: string) => new Date(time).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** One mark as it was seen: the whole room in 360 (turn it to check every wall), or as a normal picture. */
export function SightingView({ it, s, height, onYaw }: { it: WorkItem; s: Sighting; height: number | string; onYaw?: (yaw: number) => void }) {
  const b = useBehind(it, s)
  return <RoundPicture src={b.src} still={s.thumb} look={b.look} yaw={s.yaw ?? b.at?.heading ?? 0} pitch={s.pitch} height={height} onYaw={onYaw} label={`${tradeLabel(it.trade)}, ${s.room}, ${STAGE_LABEL[s.stage]}`} info={<><strong>{fmtDay(s.date)}</strong> · {s.room}</>} />
}

/**
 * The work beside its drawing (Khushal, 24 Dec): left the drawing with every place where the work was seen, right what was seen there,
 * in 360 and as a snapshot. One finished wall is not a finished room, so the whole room can always be turned and checked.
 */
export function EvidencePane({ it, focus, height = 'max(340px, calc(100vh - 470px))' }: { it: WorkItem; /** Open on this mark; also shown when it is not counted yet. */ focus?: Sighting; height?: string }) {
  const { drawings, walks } = useWalks()
  const [room, setRoom] = useState(() => focus?.room ?? it.rooms.find((r) => roomState(it, r).seen && roomState(it, r).stage !== 'done') ?? it.rooms.find((r) => roomState(it, r).seen) ?? it.rooms[0])
  const seen = roomSightings(it, room)
  const list = focus && focus.room === room && !seen.some((s) => s.id === focus.id) ? [...seen, focus].sort((a, b) => a.date.localeCompare(b.date)) : seen
  const [pick, setPick] = useState(focus?.id)
  // Tickets about this work in this room: a closed one shows the place after the repair, in 360 too.
  const { tickets } = useTickets(), me = useMe()
  const about = useMemo(() => ticketsOfWork(it, tickets), [it, tickets])
  const inRoom = about.filter((x) => room === WHOLE || !x.room || x.room === room)
  const ticket = inRoom.find((x) => x.t.id === pick)
  const raw = list.find((x) => x.id === pick) ?? list.at(-1)
  const s = useMemo(() => raw && markIn(raw, room), [raw, room])
  const spot = useMemo(() => { const b = s && behind(it, s, walks); return b?.at && b.drawingId ? { ...b, at: b.at, drawingId: b.drawingId } : null }, [it, s, walks])
  const [yaw, setYaw] = useState<number>()
  useEffect(() => setYaw(undefined), [s?.id])
  const go = (r: string, id?: string) => { setRoom(r); setPick(id) }

  // The floor plan the walk was made on, else today's; and the other drawings of that floor.
  const p = getProjects().find((x) => x.id === it.projectId)
  const place = spot && drawingPlace(spot.drawingId)
  const level = place?.level ?? p?.buildings.flatMap((b) => b.levels).find((l) => l.id === it.levelId)
  const kinds = level ? sheetKindsOf(level) : []
  const [kind, setKind] = useState<SheetKind | ''>('')
  const want = kind || SHEET_OF[it.trade] || 'Floor plan'
  const shown = kinds.includes(want) ? want : kinds[0]
  const drawingId = !level || !shown ? undefined : place && kindOf(place.version) === shown ? spot!.drawingId : currentVersion(level, shown)?.drawingId
  const d = drawings.find((x) => x.id === drawingId)
  const version = level?.versions.find((v) => v.drawingId === drawingId)
  // The latest mark of each room, where its walk was made on this drawing.
  const marks = useMemo(() => {
    const all = [...counted(it), ...(focus ? [focus] : [])]
    return it.rooms.concat(focus && !it.rooms.includes(focus.room) ? [focus.room] : []).flatMap((r) => {
      const m = focus?.room === r ? focus : all.filter((q) => (q.room === r || q.room === WHOLE) ).at(-1), x = m && markIn(m, r), b = x && behind(it, x, walks)
      const at = b?.drawingId === drawingId ? b?.at : undefined
      return x && at ? [{ id: x.id, room: r, x: at.x, y: at.y, color: STAGE_COLOR[x.stage], label: `${r}: ${STAGE_LABEL[x.stage].toLowerCase()}, ${fmtDay(x.date)}` }] : []
    })
  }, [it, focus, walks, drawingId])
  const tints = Object.fromEntries((d?.rooms ?? []).filter((r) => !r.outdoor && (it.rooms.includes(r.name) || it.rooms.includes(WHOLE))).map((r) => [r.name, STAGE_COLOR[roomState(it, r.name).stage]]))
  const here = spot && spot.drawingId === drawingId ? spot : null
  // Asked once: a ticket already counted for this work is only shown.
  const after = ticket && !ticket.open && !it.sightings.some((x) => x.ticketId === ticket.t.id) ? afterOf(ticket.t, walks) : undefined
  const says: ReactNode = s && [spot?.walk ? `Walk of ${fmtAt(spot.walk.at)}, seen at ${clock(spot.time)} (${fmtSec(spot.t ?? 0)} into it)` : spot && spot.time.length > 10 ? `Seen ${fmtAt(spot.time)}. The walk was deleted, its 360 was kept` : fmtDay(s.date), s.room, STAGE_LABEL[s.stage], s.note, s.suggested ? 'marked by AI, not checked' : `marked by ${s.by}`].filter(Boolean).join(' · ')
  return (
    <Stack spacing={1}>
      {it.rooms.length > 1 && (
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {it.rooms.map((r) => { const x = roomState(it, r), on = r === room; return (
            <Tooltip key={r} title={x.seen ? `${STAGE_LABEL[x.stage]}, last seen ${fmtDay(x.seen.date)}` : 'Never seen on a walk'}>
              <Button size="small" variant={on ? 'contained' : 'outlined'} aria-pressed={on} onClick={() => go(r)} startIcon={<Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: x.seen ? STAGE_COLOR[x.stage] : 'transparent', border: 1.5, borderColor: x.seen ? (on ? '#FFFFFF' : STAGE_COLOR[x.stage]) : 'text.disabled' }} />}>{r}</Button>
            </Tooltip>) })}
        </Stack>
      )}
      {!d && s ? <>
        <SightingView key={s.id} it={it} s={s} height={height} onYaw={setYaw} />
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="body2" color="textSecondary">{spot ? 'The drawing of this walk is no longer on the floor.' : 'Sample of this demo. On a real site a picture always comes from a walk, and a walk needs a drawing.'}</Typography><SetupButton site={it.projectId} page="overview" label="Add a drawing" /></Stack>
      </> : <SplitPane height={height}
        left={d ? <>
          <WalkMap key={d.id} drawing={d} tints={tints} onRoomClick={(r) => it.rooms.includes(r) && go(r)} spots={marks.filter((m) => m.id !== s?.id)} onSpotClick={(id) => { const m = marks.find((x) => x.id === id); if (m) go(m.room, id) }} at={here?.at} yaw={here ? (here.walk ? camYaw(here.walk, here.at as never, yaw ?? s?.yaw ?? here.at.heading) : (s?.pano?.startsWith('walks/') ? here.at.heading - 180 : 0) + (yaw ?? s?.yaw ?? here.at.heading)) : undefined} showDots={false} />
          <Stack direction="row" spacing={1} sx={{ position: 'absolute', left: 12, bottom: 12, alignItems: 'center', maxWidth: 'calc(100% - 24px)' }}>
            {kinds.length > 1 && <TextField select size="small" value={shown} onChange={(e) => setKind(e.target.value as SheetKind)} slotProps={{ htmlInput: { 'aria-label': 'Drawing' } }} sx={{ bgcolor: 'background.paper', borderRadius: 1 }}>{kinds.map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}</TextField>}
            <Typography variant="caption" sx={{ px: 1, py: 0.5, borderRadius: 1, bgcolor: 'background.paper' }}>{kinds.length > 1 ? '' : `${shown} `}{version && level && versionsOf(level, shown!).length > 1 ? `v${version.version}` : ''}{spot && !here ? ' Places are marked on the floor plan' : kinds.length > 1 ? '' : 'as drawn'}</Typography>
          </Stack>
        </> : <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', p: 2 }}><Typography variant="body2" color="textSecondary">No drawing on this floor yet.</Typography></Stack>}
        right={ticket ? <TicketSide key={ticket.t.id} t={ticket.t} height={height} /> : s ? <SightingView key={s.id} it={it} s={s} height={height} onYaw={setYaw} /> : <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', p: 2 }}><Typography variant="body2" color="textSecondary">{room} was never seen on a walk.</Typography></Stack>} />}
      {ticket && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="body2" sx={{ flex: 1 }}>{ticketSays(ticket.t, ticket.open)}{after && me.canEdit ? ' Does it show the work?' : ''}</Typography>
          {after && me.canEdit && (['active', 'done'] as Stage[]).map((x) => <Button key={x} size="small" variant="outlined" onClick={() => {
            if (!p) return
            workActions.mark(p, it.levelId, it.trade, { date: after.ref.date, room, stage: x, by: me.name, walkId: after.ref.walkId, i: after.ref.i, yaw: after.ref.yaw, pitch: after.ref.pitch, thumb: after.still, pano: after.ref.pano, ticketId: ticket.t.id, note: `Ticket: ${ticket.t.title}` })
            setPick(undefined)
          }}>{STAGE_LABEL[x]}</Button>)}
        </Stack>
      )}
      {s && !ticket && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="body2" sx={{ flex: 1 }}>{says}</Typography>
          {spot?.walk?.status === 'published' && <Button size="small" startIcon={<DirectionsWalkRoundedIcon />} onClick={() => goTo({ tab: 'walkthrough', project: it.projectId, walk: { id: spot.walk!.id, i: s.i, yaw: s.yaw } })}>Open in the walk</Button>}
        </Stack>
      )}
      {list.length + inRoom.length > 1 && (
        <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5 }}>
          {list.map((x) => (
            <Box key={x.id} component="button" aria-pressed={!ticket && x.id === s?.id} aria-label={`${fmtDay(x.date)}, ${STAGE_LABEL[x.stage]}`} onClick={() => setPick(x.id)} sx={{ all: 'unset', cursor: 'pointer', width: 120, flexShrink: 0, borderRadius: `${TOKENS.radius.md}px`, p: 0.5, border: 2, borderColor: !ticket && x.id === s?.id ? 'primary.main' : 'transparent', '&:focus-visible': { borderColor: 'primary.main' } }}>
              <Box component="img" src={sightingPicture(it, x)} alt="" sx={{ width: '100%', aspectRatio: '8 / 5', objectFit: 'cover', borderRadius: `${TOKENS.radius.sm}px`, display: 'block' }} />
              <Typography variant="caption" component="div" noWrap>{fmtDay(x.date)}</Typography>
              <Typography variant="caption" component="div" color="textSecondary" noWrap>{x.suggested ? 'AI: ' : ''}{STAGE_LABEL[x.stage]}</Typography>
            </Box>
          ))}
          {inRoom.map(({ t, open }) => (
            <Box key={t.id} component="button" aria-pressed={t.id === ticket?.t.id} aria-label={`Ticket: ${t.title}`} onClick={() => setPick(t.id)} sx={{ all: 'unset', cursor: 'pointer', width: 120, flexShrink: 0, borderRadius: `${TOKENS.radius.md}px`, p: 0.5, border: 2, borderColor: t.id === ticket?.t.id ? 'primary.main' : 'transparent', '&:focus-visible': { borderColor: 'primary.main' } }}>
              <Box component="img" src={(!open && t.snapshots.after?.src) || t.snapshots.before?.src} alt="" sx={{ width: '100%', aspectRatio: '8 / 5', objectFit: 'cover', borderRadius: `${TOKENS.radius.sm}px`, display: 'block', bgcolor: 'action.hover' }} />
              <Typography variant="caption" component="div" noWrap>{t.title}</Typography>
              <Typography variant="caption" component="div" color="textSecondary" noWrap>{open ? 'Ticket open' : 'Ticket closed'}</Typography>
            </Box>
          ))}
        </Stack>
      )}
    </Stack>
  )
}

const ticketSays = (t: Ticket, open: boolean) => (open ? `Ticket "${t.title}" is still open, raised ${fmtDay(t.createdAt)}.` : `Ticket "${t.title}" was closed on ${fmtDay(t.completedAt ?? t.updatedAt)}${t.completion?.by ? ` by ${t.completion.by}` : ''}. Closing it does not change the progress.`)
/** A ticket beside the drawing: what the place looks like now, or what it was raised on. */
function TicketSide({ t, height }: { t: Ticket; height: string }) {
  const { walks } = useWalks()
  const after = afterOf(t, walks), v = after ?? beforeOf(t)
  return v ? <TicketView360 v={v} label={after ? 'After the ticket' : 'When the ticket was raised'} height={height} /> : null
}
