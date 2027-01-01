import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Box, Skeleton, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import { TOKENS } from '../../theme/graphite'
import { TmViewer, type ViewMenu } from './tmUi'

/**
 * Every picture of Time Machine opens here (Khushal, 1 Jan): in 360, to be turned by dragging, and as a normal picture of the same
 * direction with one click. It always opens in 360. Without a 360 picture only the normal one is shown, and it says so.
 */
export function RoundPicture({ src, still, look, yaw, pitch = -5, info, height, onYaw, label }: {
  /** The 360 picture; undefined while it loads, null when there is none. */
  src?: string | null
  /** The snapshot taken at that moment. Without it, the normal picture is cut from the 360. */
  still?: string
  look?: string
  yaw: number
  pitch?: number
  info: ReactNode
  height: number | string
  onYaw?: (yaw: number) => void
  label: string
}) {
  const first = { yaw, pitch, fov: 85 }
  const [view, setView] = useState(first)
  const [flat, setFlat] = useState<string | null>(null)
  const shot = useRef<(() => ViewMenu) | null>(null)
  useEffect(() => { setView({ yaw, pitch, fov: 85 }); setFlat(null) }, [src]) // eslint-disable-line react-hooks/exhaustive-deps
  const normal = flat ?? (src === null ? still ?? '' : null)
  const show = (v: '360' | 'normal') => setFlat(v === '360' ? null : shot.current?.().shot() ?? still ?? null)
  return (
    <Box sx={{ position: 'relative', height }}>
      {/* The 360 stays underneath, so going back keeps the direction. */}
      {src && <TmViewer src={src} filter={look} view={view} onViewChange={(v) => { setView(v); onYaw?.(v.yaw) }} height={height} snapshot={false} info={info} shotRef={shot} />}
      {src === undefined && <Skeleton variant="rounded" sx={{ width: '100%', height: '100%' }} />}
      {normal !== null && (normal
        ? <Box component="img" src={normal} alt={label} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: flat ? 'cover' : 'contain', display: 'block', bgcolor: 'background.default', borderRadius: `${TOKENS.radius.md}px`, zIndex: 3, filter: flat ? look : undefined }} />
        : <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', p: 2 }}><Typography variant="body2" color="textSecondary">The picture is not available.</Typography></Stack>)}
      <Tooltip title={src === null ? 'Only a snapshot was kept of this moment' : ''}>
        <ToggleButtonGroup size="small" exclusive value={normal === null ? '360' : 'normal'} onChange={(_, v) => v && show(v)} aria-label="Show as" sx={{ position: 'absolute', left: 12, bottom: 12, zIndex: 4, bgcolor: 'background.paper' }}>
          <ToggleButton value="360" disabled={!src}>360</ToggleButton><ToggleButton value="normal" disabled={src === undefined}>Normal</ToggleButton>
        </ToggleButtonGroup>
      </Tooltip>
    </Box>
  )
}
