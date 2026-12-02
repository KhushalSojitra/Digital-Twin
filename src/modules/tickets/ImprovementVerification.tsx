import { useEffect, useState } from 'react'
import { Box, Chip, Dialog, Skeleton, Stack, Tooltip, Typography } from '@mui/material'
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined'
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import { getSite } from '../../data/cameras'
import {
  STATUS_COLOR,
  isCompleted,
  type Snapshot,
  type Ticket,
} from '../../data/tickets'
import { formatDateTime, formatDuration } from '../../utils/format'
import { useTickets } from '../../state/TicketsContext'
import { renderSnapshot } from './snapshotRenderer'
import { useCapture } from './captureContext'
import { renderEarthSnapshot } from '../earth/earthSnapshot'
import { snapshotFraming } from './snapshotFraming'

const earthInFlight = new Set<string>()

/**
 * Earth tickets: render the creation frame's map camera again (same centre, zoom, pitch, bearing and size)
 * and store it as the completion snapshot. Runs once per ticket per page.
 */
export async function captureEarthAfter(ticket: Ticket, attachSnapshot: (id: string, slot: 'before' | 'after', snapshot: Snapshot) => void) {
  if (ticket.source !== 'EARTH' || ticket.snapshots.after || !ticket.snapshotConfig.captureCompletion) return
  if (earthInFlight.has(ticket.id)) return
  const view = ticket.snapshots.before?.earthView
  if (!view) return
  earthInFlight.add(ticket.id)
  try {
    const src = await renderEarthSnapshot(view, { lat: ticket.lat, lng: ticket.lng })
    if (src) attachSnapshot(ticket.id, 'after', { src, at: ticket.completedAt ?? new Date().toISOString(), by: ticket.completion?.by ?? ticket.assignee, yaw: 0, pitch: 0, earthView: view })
  } finally {
    earthInFlight.delete(ticket.id)
  }
}

/** Before / after proof for a completed ticket, rendered from the camera that raised it. */
export default function ImprovementVerification({ ticket }: { ticket: Ticket }) {
  const { attachSnapshot } = useTickets()
  const capture = useCapture()
  const [zoomed, setZoomed] = useState<'before' | 'after' | null>(null)
  const { before, after } = ticket.snapshots
  const site = getSite(ticket.siteId)

  // Historical tickets carry no stored frames. Grab them from the camera when it is open,
  // and fall back to rendering the site panorama off-screen when it is not.
  useEffect(() => {
    if (ticket.source !== 'EARTH' || !isCompleted(ticket) || after) return
    void captureEarthAfter(ticket, attachSnapshot)
  }, [ticket, after, attachSnapshot])

  useEffect(() => {
    if (ticket.source === 'EARTH' || !site || !isCompleted(ticket)) return
    let cancelled = false
    // Both frames use the creation framing (camera view + the creator's zoom/position) so they match.
    const view = snapshotFraming(ticket)
    const marks = [{ yaw: ticket.yaw, pitch: ticket.pitch }]
    const backfill = async (slot: 'before' | 'after', at: string, by: string) => {
      const captured = ticket.cameraId ? capture?.(ticket.cameraId, view, slot, { fov: view.fov, marks, exact: true }) : undefined
      const src = captured ?? (await renderSnapshot(site.panorama, view, view.fov, slot))
      if (cancelled || !src) return
      attachSnapshot(ticket.id, slot, { src, at, by, yaw: view.yaw, pitch: view.pitch, cameraId: ticket.cameraId ?? undefined, view })
    }
    if (!before) void backfill('before', ticket.createdAt, ticket.creator)
    if (!after) void backfill('after', ticket.completedAt ?? ticket.updatedAt, ticket.completion?.by ?? ticket.assignee)
    return () => {
      cancelled = true
    }
  }, [site, ticket, before, after, attachSnapshot, capture])

  const frame = (label: string, shot: Snapshot | undefined, slot: 'before' | 'after') => (
    <Box sx={{ minWidth: 0 }}>
      {shot ? (
        <Box
          component="img"
          src={shot.src}
          alt={`${label} snapshot`}
          onClick={() => setZoomed(slot)}
          sx={(t) => ({
            width: '100%',
            aspectRatio: '8 / 5',
            objectFit: 'cover',
            borderRadius: '10px',
            cursor: 'zoom-in',
            border: `1px solid ${t.palette.divider}`,
          })}
        />
      ) : (
        <Skeleton variant="rounded" sx={{ width: '100%', aspectRatio: '8 / 5', borderRadius: '10px' }} />
      )}
      <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, mt: 0.25 }}>
        {label}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.3 }}>
        {shot ? formatDateTime(shot.at) : 'Rendering frame…'}
      </Typography>
    </Box>
  )

  return (
    <Box>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 0.75, flexWrap: 'wrap', gap: 0.5 }}>
        <CheckCircleRoundedIcon sx={{ fontSize: 16, color: STATUS_COLOR.done }} />
        <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: 'text.secondary' }}>
          Improvement verification
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Tooltip title="Time from raised to completed">
            <Chip
              size="small"
              variant="outlined"
              icon={<TimerOutlinedIcon sx={{ fontSize: 13 }} />}
              label={formatDuration(ticket.createdAt, ticket.completedAt ?? ticket.updatedAt)}
              sx={{ height: 20, fontSize: 10.5, '& .MuiChip-icon': { ml: 0.5 } }}
            />
          </Tooltip>
        </Stack>
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        {frame('Before', before, 'before')}
        {frame('After', after, 'after')}
      </Box>

      {ticket.completion && (
        <Box sx={{ mt: 1 }}>
          <Typography sx={{ fontSize: 13 }}>{ticket.completion.notes}</Typography>
          <Stack direction="row" spacing={0.5} sx={{ mt: 0.75, flexWrap: 'wrap', gap: 0.5 }}>
            <Chip size="small" label={`Completed by ${ticket.completion.by}`} sx={{ height: 22, fontSize: 11 }} />
            <Chip size="small" variant="outlined" label={formatDateTime(ticket.completion.at)} sx={{ height: 22, fontSize: 11 }} />
            {ticket.snapshotConfig?.showInImprovementHistory && (
              <Chip size="small" color="success" variant="outlined" label="In improvement history" sx={{ height: 22, fontSize: 11 }} />
            )}
          </Stack>
        </Box>
      )}

      <Dialog open={Boolean(zoomed)} onClose={() => setZoomed(null)} maxWidth="md" fullWidth>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1, p: 1 }}>
          {(['before', 'after'] as const).map((slot) => {
            const shot = ticket.snapshots[slot]
            return (
              <Box key={slot}>
                {shot && <Box component="img" src={shot.src} alt={`${slot} snapshot`} sx={{ width: '100%', borderRadius: '10px' }} />}
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'capitalize' }}>
                  {slot}
                  {shot ? ` · ${formatDateTime(shot.at)}` : ''}
                </Typography>
              </Box>
            )
          })}
        </Box>
      </Dialog>
    </Box>
  )
}
