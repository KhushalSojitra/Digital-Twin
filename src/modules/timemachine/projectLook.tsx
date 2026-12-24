import { useId, type ReactNode } from 'react'
import { alpha, Box, Stack, Tooltip, Typography, useTheme } from '@mui/material'
import ApartmentRoundedIcon from '@mui/icons-material/ApartmentRounded'
import HomeWorkOutlinedIcon from '@mui/icons-material/HomeWorkOutlined'
import { TOKENS, signatureGradient } from '../../theme/graphite'
import type { Project, ProjectType } from './projectData'
import type { Mix } from './workData'

/* ---------- signature picture */
const TYPE_ICON: Record<ProjectType, ReactNode> = { Office: <ApartmentRoundedIcon />, Hotel: <ApartmentRoundedIcon />, Hospital: <ApartmentRoundedIcon />, Residential: <HomeWorkOutlinedIcon />, Mall: <ApartmentRoundedIcon />, Villa: <HomeWorkOutlinedIcon />, Commercial: <ApartmentRoundedIcon /> }
export function Signature({ p, h = 150, radius = TOKENS.radius.md }: { p: Project; h?: number; radius?: number }) {
  return (
    <Box sx={{ height: h, borderRadius: `${radius}px`, position: 'relative', overflow: 'hidden', background: p.photo ? `center/cover url(${p.photo})` : signatureGradient(p.hue) }}>
      {!p.photo && (
        <Box sx={{ position: 'absolute', right: -12, bottom: -18, color: 'rgba(255,255,255,0.18)', '& svg': { fontSize: h * 0.9 } }}>{TYPE_ICON[p.type]}</Box>
      )}
      <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(0,0,0,0.45))' }} />
    </Box>
  )
}

/** A small building filled from the ground up: green done as planned, violet done ahead of plan, orange late, grey still to come. */
export function BuildingIcon({ mix, house, size = 40, quiet }: { mix: Mix; house?: boolean; size?: number; /** Sits in a button that has its own name on hover. */ quiet?: boolean }) {
  const id = useId(), t = useTheme()
  const shape = house ? 'M20 3L38 18H34V38H6V18H2Z' : 'M8 2H32V38H8Z'
  const holes = house ? [[11, 21], [24, 21], [17, 30]] : [5, 12, 19, 26].flatMap((y) => [[12, y], [18, y], [24, y]])
  const tall = house ? 35 : 36, done = Math.round(mix.ok + mix.ahead)
  // A small part is still drawn thick enough to be seen.
  const part = (n: number, min: number) => (n > 0 ? Math.max(min, (n / 100) * tall) : 0)
  const ahead = part(mix.ahead, 3), late = part(mix.late, 3), ok = Math.min(part(mix.ok, 0), tall - ahead - late)
  const bands = [{ h: ok, c: TOKENS.status.success }, { h: ahead, c: TOKENS.data.ahead }, { h: late, c: TOKENS.status.warning }]
  const name = [`${done}% done`, mix.ahead >= 0.5 && `${Math.round(mix.ahead)}% of it ahead of plan`, mix.late >= 0.5 && `${Math.round(mix.late)}% late`].filter(Boolean).join(', ')
  let y = 38
  return (
    <Tooltip title={quiet ? '' : name}>
      <Box component="svg" viewBox="0 0 40 40" role="img" aria-label={`Building, ${name}`} sx={{ width: size, height: size, flexShrink: 0, display: 'block' }}>
        <clipPath id={id}><path d={shape} /></clipPath>
        <path d={shape} fill={alpha(t.palette.text.primary, 0.14)} />
        <g clipPath={`url(#${id})`}>{bands.map((b) => { y -= b.h; return b.h > 0 && <rect key={b.c} x="0" y={y} width="40" height={b.h + 0.2} fill={b.c} /> })}</g>
        {holes.map(([x, q]) => <rect key={`${x}-${q}`} x={x} y={q} width="4" height="4" rx="0.6" fill={t.palette.background.paper} fillOpacity="0.9" />)}
        <path d="M2 38.5H38" stroke={t.palette.text.secondary} strokeWidth="1.6" strokeLinecap="round" />
      </Box>
    </Tooltip>
  )
}
/** What the colours of the buildings mean. */
export function BuildingLegend() {
  return (
    <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
      {[[TOKENS.status.success, 'Done'], [TOKENS.data.ahead, 'Ahead of plan'], [TOKENS.status.warning, 'Late'], ['', 'Still to come']].map(([c, n]) => <Stack key={n} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}><Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: c || 'action.disabledBackground' }} /><Typography variant="caption" color="textSecondary">{n}</Typography></Stack>)}
    </Stack>
  )
}
