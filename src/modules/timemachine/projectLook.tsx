import type { ReactNode } from 'react'
import { Box } from '@mui/material'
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
/** Orange is kept for real warnings, so no phase uses it. */
