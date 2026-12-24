import { useState } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { getSite, type CameraDevice } from '../../data/cameras'
import { TOKENS } from '../../theme/graphite'
import { TmViewer } from './tmUi'

const noop = () => {}
/** What a live camera sees now. A 360 or PTZ can be turned; a fixed CCTV cannot. The pictures are demo stills until real streams are connected. */
export function LiveFeed({ device, height }: { device: CameraDevice; height: number | string }) {
  const site = getSite(device.siteId)
  const [view, setView] = useState(() => device.view ?? { yaw: 0, pitch: -5, fov: device.kind === 'ptz' ? 45 : 85 })
  const off = device.status === 'offline'
  const look = off ? 'grayscale(1) brightness(0.4)' : undefined
  const tag = (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: off ? TOKENS.data.neutral : TOKENS.status.danger }} />
      <span><strong>{off ? 'No signal' : 'Live'}</strong> · {device.name} · demo picture</span>
    </Stack>
  )
  if (!site) return null
  if (device.scene) return (
    <Box sx={{ position: 'relative', height, bgcolor: '#000', borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden' }}>
      <Box component="img" src={device.scene} alt={`Live picture of ${device.name}`} sx={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', filter: look }} />
      <Typography component="div" variant="caption" sx={{ position: 'absolute', top: 12, left: 12, px: 1.25, py: 0.75, borderRadius: `${TOKENS.radius.md}px`, bgcolor: TOKENS.overlay.bg, color: '#FFFFFF' }}>{tag}</Typography>
    </Box>
  )
  return <TmViewer src={site.panorama} view={view} onViewChange={device.kind === 'cctv' ? noop : setView} height={height} filter={look} snapshot={false} info={tag} />
}
