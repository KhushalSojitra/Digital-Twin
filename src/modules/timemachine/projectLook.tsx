import { useId, type ReactNode } from 'react'
import { alpha, Box, Tooltip, useTheme } from '@mui/material'
import ApartmentRoundedIcon from '@mui/icons-material/ApartmentRounded'
import HomeWorkOutlinedIcon from '@mui/icons-material/HomeWorkOutlined'
import { TOKENS, signatureGradient } from '../../theme/graphite'
import type { Project, ProjectType } from './projectData'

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

/** A small building that fills with green from the ground up, as far as its work is done. */
export function BuildingIcon({ done, house, size = 40, quiet }: { done: number; house?: boolean; size?: number; /** Sits in a button that has its own name on hover. */ quiet?: boolean }) {
  const id = useId(), t = useTheme()
  const shape = house ? 'M20 3L38 18H34V38H6V18H2Z' : 'M8 2H32V38H8Z'
  const holes = house ? [[11, 21], [24, 21], [17, 30]] : [5, 12, 19, 26].flatMap((y) => [[12, y], [18, y], [24, y]])
  const top = 38 - (Math.max(0, Math.min(100, done)) / 100) * (house ? 35 : 36)
  return (
    <Tooltip title={quiet ? '' : `${done}% done`}>
      <Box component="svg" viewBox="0 0 40 40" role="img" aria-label={`Building, ${done}% done`} sx={{ width: size, height: size, flexShrink: 0, display: 'block' }}>
        <clipPath id={id}><path d={shape} /></clipPath>
        <path d={shape} fill={alpha(t.palette.text.primary, 0.14)} />
        <rect x="0" y={top} width="40" height="40" fill={TOKENS.status.success} clipPath={`url(#${id})`} style={{ transition: 'y 400ms' }} />
        {holes.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="4" height="4" rx="0.6" fill={t.palette.background.paper} fillOpacity="0.9" />)}
        <path d="M2 38.5H38" stroke={t.palette.text.secondary} strokeWidth="1.6" strokeLinecap="round" />
      </Box>
    </Tooltip>
  )
}
