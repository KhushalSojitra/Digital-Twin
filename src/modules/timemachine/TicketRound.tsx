import { useMemo, useState } from 'react'
import { Box, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { isCompleted, type Snapshot, type Ticket, type WalkRef } from '../../data/tickets'
import { drawingPlace } from './projectData'
import { RoundPicture } from './RoundPicture'
import { dateLook, fmtAt, getWalkState, momentOf, perMetre, roomAt, useWalks, walkPath, type Walk } from './walkData'
import { usePano } from './walkPictures'
import { lookAt, SAME_SPOT_M } from './walkTicketSpots'
import { fmtDay, TRADES, tradesOf, type WorkItem } from './workData'

/** One side of a ticket: the 360 view of a walk, with the snapshot if one was taken. */
export interface TicketView { ref: WalkRef; still?: string; /** Found by itself in the first walk after the ticket was closed. */ auto?: boolean }

const panoOf = (r: WalkRef) => r.pano ?? momentOf(r.walkId, r.i)?.pano
/** What a ticket was raised on. */
export const beforeOf = (t: Ticket): TicketView | undefined => (t.walk ? { ref: t.walk, still: t.snapshots.before?.src } : undefined)
/**
 * What the place looks like after the work: the view a person chose, else the first published walk after the ticket was closed that
 * passed within a metre, looking the same way. Nobody has to take a picture when closing.
 */
export function afterOf(t: Ticket, walks: Walk[] = getWalkState().walks): TicketView | undefined {
  const s: Snapshot | undefined = t.snapshots.after
  if (s?.walk) return { ref: s.walk, still: s.src }
  if (!t.walk || !isCompleted(t)) return undefined
  const closed = new Date(t.completedAt ?? t.updatedAt), from = new Date(closed.getTime() - closed.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  for (const w of walks.filter((x) => x.drawingId === t.walk!.drawingId && x.status === 'published' && x.at >= from).sort((a, b) => a.at.localeCompare(b.at))) {
    const path = walkPath(w), at = lookAt(t, w, path), p = at && path[at.i]
    if (p && Math.hypot(p.x - t.walk.x, p.y - t.walk.y) <= SAME_SPOT_M * perMetre(w.drawingId)) return { auto: true, ref: { ...t.walk, walkId: w.id, i: at.i, yaw: at.yaw, pitch: at.pitch, x: p.x, y: p.y, date: w.at.slice(0, 10), pano: momentOf(w.id, at.i)?.pano } }
  }
  return undefined
}

export function TicketView360({ v, label, height }: { v: TicketView; label: string; height: number | string }) {
  useWalks()
  const pano = panoOf(v.ref), src = usePano(pano)
  const time = momentOf(v.ref.walkId, v.ref.i)?.at.time ?? v.ref.date
  return <RoundPicture src={pano ? src : null} still={v.still} look={dateLook(time, v.ref.drawingId)} yaw={v.ref.yaw} pitch={v.ref.pitch} height={height} label={`${label}, ${v.ref.place}`} info={<><strong>{label}</strong> · {time.length > 10 ? fmtAt(time) : fmtDay(v.ref.date)}</>} />
}

/** In the ticket window: the place before and after, both in 360. Used for tickets raised in a walk. */
export default function TicketRound({ ticket }: { ticket: Ticket }) {
  const { walks } = useWalks()
  const before = beforeOf(ticket), after = useMemo(() => afterOf(ticket, walks), [ticket, walks])
  const [side, setSide] = useState<'before' | 'after'>(after ? 'after' : 'before')
  const v = side === 'after' && after ? after : before
  if (!v) return null
  return (
    <Stack spacing={1} sx={{ flex: 1, minHeight: 320 }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <ToggleButtonGroup size="small" exclusive value={v === after ? 'after' : 'before'} onChange={(_, x) => x && setSide(x)} aria-label="Before or after"><ToggleButton value="before">Before</ToggleButton><ToggleButton value="after" disabled={!after}>After</ToggleButton></ToggleButtonGroup>
        <Typography variant="body2" color="textSecondary">{after ? (after.auto ? 'After: taken from the first walk since it was closed.' : '') : isCompleted(ticket) ? 'Closed, but not seen on a walk since. The next walk past this place fills it in.' : ''}</Typography>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 280 }}><TicketView360 key={`${v.ref.walkId}|${v.ref.i}|${side}`} v={v} label={v === after ? 'After' : 'Before'} height="max(280px, 38vh)" /></Box>
      {ticket.completion?.notes && <Typography variant="body2">{ticket.completion.notes}</Typography>}
    </Stack>
  )
}

/* ---------------------------------------------------------------- tickets that say something about a work */
export interface WorkTicket { t: Ticket; room?: string; open: boolean }
/** Tickets raised on the floor of a work whose words name that kind of work. By fixed words, so the same ticket always gives the same answer. */
export function ticketsOfWork(it: WorkItem, tickets: Ticket[]): WorkTicket[] {
  const words = (tradesOf(it.projectId).find((x) => x.id === it.trade) ?? TRADES.find((x) => x.id === it.trade))?.words
  if (!words) return []
  return tickets.flatMap((t) => {
    if (!t.walk || !words.test(`${t.title} ${t.description.startsWith('Raised in the site walk') ? '' : t.description}`)) return []
    const place = drawingPlace(t.walk.drawingId)
    if (place?.project.id !== it.projectId || place.floor.id !== it.levelId) return []
    const d = getWalkState().drawings.find((x) => x.id === t.walk!.drawingId)
    return [{ t, room: d && roomAt(t.walk.x, t.walk.y, d)?.name, open: !isCompleted(t) }]
  })
}
