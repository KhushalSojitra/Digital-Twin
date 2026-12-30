import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Box, Button, Stack, Typography } from '@mui/material'
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded'
import UndoRoundedIcon from '@mui/icons-material/UndoRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import PentagonOutlinedIcon from '@mui/icons-material/PentagonOutlined'
import type { View } from '../earth/panoramaMath'
import { TOKENS } from '../../theme/graphite'
import { GLASS } from './tmPremise'
import { IconBtn } from './tmWizard'
import { COMPARE_COLOR } from './WalkMap'
import { floorPoint, UNITS_PER_M, type PathPoint } from './walkData'

const RAD = Math.PI / 180
export type Dir = { X: number; Y: number; Z: number }

/** Screen point (-1..1, y up) → direction for the current view. Pinhole model. */
export function unproject(sx: number, sy: number, v: View, aspect: number): Dir {
  const tv = Math.tan((v.fov * RAD) / 2)
  const dx = sx * tv * aspect
  const dy = sy * tv
  const p = v.pitch * RAD
  const y1 = dy * Math.cos(p) + Math.sin(p)
  const z1 = -dy * Math.sin(p) + Math.cos(p)
  const yw = v.yaw * RAD
  const X = dx * Math.cos(yw) + z1 * Math.sin(yw)
  const Z = -dx * Math.sin(yw) + z1 * Math.cos(yw)
  const n = Math.hypot(X, y1, Z)
  return { X: X / n, Y: y1 / n, Z: Z / n }
}
export function project(d: Dir, v: View, aspect: number) {
  const yw = v.yaw * RAD
  const dx = d.X * Math.cos(yw) - d.Z * Math.sin(yw)
  const z1 = d.X * Math.sin(yw) + d.Z * Math.cos(yw)
  const p = v.pitch * RAD
  const dy = d.Y * Math.cos(p) - z1 * Math.sin(p)
  const dz = d.Y * Math.sin(p) + z1 * Math.cos(p)
  if (dz <= 0.05) return null
  const tv = Math.tan((v.fov * RAD) / 2)
  return { sx: dx / dz / (tv * aspect), sy: dy / dz / tv }
}

export interface TapMark { dir: Dir; label?: string; color?: string }

/**
 * Layer over a 360 viewer. A tap (press without moving) gives the direction tapped; a drag still turns the view.
 * Draws marks, optional lines between them (with labels) and an optional closed shape.
 */
export function TapOverlay({ view, marks, onTap, lines, closed, segLabels, bar, onDragMark }: { view: View; marks: TapMark[]; onTap?: (d: Dir) => void; lines?: boolean; closed?: boolean; segLabels?: string[]; bar?: ReactNode; /** Drag a mark to move it (e.g. calibration A/B). */ onDragMark?: (index: number, d: Dir) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1, h: 1 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const aspect = size.w / Math.max(1, size.h)
  const tapRef = useRef<(e: { clientX: number; clientY: number }) => void>(() => undefined)
  tapRef.current = (e) => {
    if (!onTap || !box.current) return
    const r = box.current.getBoundingClientRect()
    onTap(unproject(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, view, aspect))
  }
  useEffect(() => {
    const host = box.current?.parentElement
    if (!host) return
    let down: { x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => { down = (e.target as Element).closest('[data-tap-bar], button, [data-drag]') ? null : { x: e.clientX, y: e.clientY } }
    const onUp = (e: PointerEvent) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) tapRef.current(e); down = null }
    host.addEventListener('pointerdown', onDown)
    host.addEventListener('pointerup', onUp)
    return () => { host.removeEventListener('pointerdown', onDown); host.removeEventListener('pointerup', onUp) }
  }, [])
  const pts = marks.map((m) => project(m.dir, view, aspect)).map((q) => (q ? { x: ((q.sx + 1) / 2) * size.w, y: ((1 - q.sy) / 2) * size.h } : null))
  const pairs: [number, number][] = []
  if (lines) for (let k = 1; k < pts.length; k++) pairs.push([k - 1, k])
  if (lines && closed && pts.length >= 3) pairs.push([pts.length - 1, 0])
  return (
    <Box ref={box} sx={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none', cursor: onTap ? 'crosshair' : undefined }}>
      <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
        {closed && pts.length >= 3 && pts.every(Boolean) && <polygon points={pts.map((p) => `${p!.x},${p!.y}`).join(' ')} fill="rgba(0,184,217,0.25)" />}
        {pairs.map(([a, b], n) => {
          const A = pts[a]
          const B = pts[b]
          if (!A || !B) return null
          const label = segLabels?.[n]
          return (
            <g key={n}>
              <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#FFFFFF" strokeWidth={3} strokeDasharray="8 5" />
              {label && (
                <g transform={`translate(${(A.x + B.x) / 2} ${(A.y + B.y) / 2})`}>
                  <rect x={-34} y={-13} width={68} height={24} rx={6} fill={TOKENS.overlay.bg} />
                  <text y={4} textAnchor="middle" fill="#FFFFFF" fontSize={13} fontWeight={TOKENS.weight.medium}>{label}</text>
                </g>
              )}
            </g>
          )
        })}
        {pts.map((p, k) => p && (
          <g key={k} transform={`translate(${p.x} ${p.y})`} data-drag={onDragMark ? '' : undefined} style={onDragMark ? { pointerEvents: 'auto', cursor: 'grab' } : undefined}
            onPointerDown={onDragMark ? (e) => {
              e.stopPropagation()
              e.preventDefault()
              const r = box.current!.getBoundingClientRect()
              const move = (ev: PointerEvent) => onDragMark(k, unproject(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2, view, aspect))
              const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
              window.addEventListener('pointermove', move)
              window.addEventListener('pointerup', up)
            } : undefined}>
            <circle r={onDragMark ? 11 : 9} fill={marks[k].color ?? COMPARE_COLOR} stroke="#FFFFFF" strokeWidth={2.5} />
            {marks[k].label && <text y={4} textAnchor="middle" fill="#FFFFFF" fontSize={11} fontWeight={TOKENS.weight.medium}>{marks[k].label}</text>}
          </g>
        ))}
      </svg>
      {bar && (
        <Box data-tap-bar="" sx={{ ...GLASS, pointerEvents: 'auto', position: 'absolute', top: 64, left: '50%', transform: 'translateX(-50%)', borderRadius: `${TOKENS.radius.md}px`, px: 1.5, py: 0.75, cursor: 'default', maxWidth: 'calc(100% - 24px)' }}>
          {bar}
        </Box>
      )}
    </Box>
  )
}

/**
 * Measure in the 360 view (Sir, video 09): click points → length of each segment like a CAD dimension;
 * close the shape (3+ points) → area. Points land on the floor using the camera height, corrected by the
 * walk's calibration (Sir, video 02). Heights (door frames, ceilings) need the 3D model: release 1d.
 */
export function MeasureTool({ view, heightM, scale, calibrated, onClose }: { view: View; heightM: number; scale: number; calibrated: boolean; onClose: () => void }) {
  const [dirs, setDirs] = useState<Dir[]>([])
  const [closed, setClosed] = useState(false)
  const [warn, setWarn] = useState('')
  const floor = dirs.map((d) => floorPoint(d, heightM)!)
  const seg = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) * scale
  const segs: number[] = []
  for (let k = 1; k < floor.length; k++) segs.push(seg(floor[k - 1], floor[k]))
  if (closed && floor.length >= 3) segs.push(seg(floor.at(-1)!, floor[0]))
  const total = segs.reduce((n, x) => n + x, 0)
  const area = closed && floor.length >= 3 ? (Math.abs(floor.reduce((n, p, k) => { const q = floor[(k + 1) % floor.length]; return n + p.x * q.z - q.x * p.z }, 0)) / 2) * scale * scale : 0
  const tap = (d: Dir) => {
    if (closed) return setWarn('Shape is closed. Undo or start again to change it.')
    const g = floorPoint(d, heightM)
    if (!g) return setWarn('Click on the floor (below the horizon).')
    if (Math.hypot(g.x, g.z) * scale > 15) return setWarn('Too far away: click closer than about 15 m.')
    setWarn('')
    setDirs((p) => [...p, d])
  }
  return (
    <TapOverlay
      view={view}
      marks={dirs.map((d) => ({ dir: d }))}
      onTap={tap}
      lines
      closed={closed}
      segLabels={segs.map((m) => `${m.toFixed(2)} m`)}
      bar={
        <>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <StraightenRoundedIcon fontSize="small" />
            <Typography variant="subtitle2" sx={{ color: '#FFFFFF' }}>
              {dirs.length < 2 ? 'Click points on the floor' : area ? `Area ${area.toFixed(2)} m² · perimeter ${total.toFixed(2)} m` : `Length ${total.toFixed(2)} m`}
            </Typography>
            <Typography variant="caption" sx={{ color: calibrated ? TOKENS.overlay.ok : TOKENS.overlay.caution }}>{calibrated ? 'calibrated' : 'not calibrated · rough'}</Typography>
            <Button size="small" variant="outlined" startIcon={<PentagonOutlinedIcon />} disabled={dirs.length < 3 || closed} onClick={() => setClosed(true)} sx={{ color: '#FFFFFF', borderColor: TOKENS.overlay.line }}>Close shape (area)</Button>
            <IconBtn label="Remove last point" disabled={!dirs.length} onClick={() => { if (closed) setClosed(false); else setDirs((p) => p.slice(0, -1)) }}><UndoRoundedIcon fontSize="small" sx={{ color: '#FFFFFF' }} /></IconBtn>
            <IconBtn label="Stop measuring" onClick={onClose}><CloseRoundedIcon fontSize="small" sx={{ color: '#FFFFFF' }} /></IconBtn>
          </Stack>
          {warn && <Typography variant="caption" sx={{ color: TOKENS.overlay.caution, display: 'block', mt: 0.5 }}>{warn}</Typography>}
        </>
      }
    />
  )
}

/**
 * Street View arrows along the walked path (Sir, videos 05–06): at the current view, light arrow icons are laid
 * on the floor along every way the walker actually went from here (forward, back, and other passes of the walk
 * that cross this spot). No arrows where nobody walked. Clicking an arrow moves to that view.
 */
export function PathChevrons({ path, i, view, heightM, size, opacity, onGo, perM = UNITS_PER_M }: { /** Drawing units per metre. */ perM?: number; path: PathPoint[]; i: number; view: View; heightM: number; size: number; opacity: number; onGo: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [dim, setDim] = useState({ w: 1, h: 1 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setDim({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const here = path[i]
  const aspect = dim.w / Math.max(1, dim.h)
  // Branches: forward along the walk, back along the walk, and other passes within 1.5 m (junctions).
  const branches: { from: number; step: 1 | -1 }[] = [{ from: i, step: 1 }, { from: i, step: -1 }]
  path.forEach((p, j) => {
    if (Math.abs(p.t - here.t) > 4 && Math.hypot(p.x - here.x, p.y - here.y) < 1.5 * perM && !branches.some((b) => b.from !== i && Math.abs(path[b.from].t - p.t) < 4)) branches.push({ from: j, step: 1 }, { from: j, step: -1 })
  })
  const toScreen = (x: number, y: number) => {
    const dx = (x - here.x) / perM
    const dz = -(y - here.y) / perM
    const q = project({ X: dx, Y: -heightM, Z: dz }, view, aspect)
    return q ? { x: ((q.sx + 1) / 2) * dim.w, y: ((1 - q.sy) / 2) * dim.h } : null
  }
  const icons: { key: string; j: number; x: number; y: number; ang: number; s: number }[] = []
  branches.forEach((b, n) => {
    // Arrows about every 1.5 m from 2.5 m to 6 m along this branch (closer ones sit below the picture at eye level).
    let travelled = 0
    let next = 2.5
    for (let j = b.from + b.step; j >= 0 && j < path.length && next <= 6.1; j += b.step) {
      const a = path[j - b.step]
      const c = path[j]
      travelled += Math.hypot(c.x - a.x, c.y - a.y) / perM
      if (travelled < next) continue
      next += 1.5
      const d = Math.hypot(c.x - here.x, c.y - here.y) / perM
      if (d < 0.6) continue
      const P = toScreen(c.x, c.y)
      const ahead = path[j + b.step] ?? c
      const Q = toScreen(c.x + (ahead.x - a.x) * 0.5, c.y + (ahead.y - a.y) * 0.5)
      if (!P || !Q || P.x < -40 || P.x > dim.w + 40 || P.y < 0 || P.y > dim.h + 40) continue
      icons.push({ key: `${n}-${j}`, j, x: P.x, y: P.y, ang: (Math.atan2(Q.y - P.y, Q.x - P.x) * 180) / Math.PI + 90, s: Math.max(0.6, Math.min(1.2, 4 / d)) })
    }
  })
  return (
    <Box ref={box} sx={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none', overflow: 'hidden' }}>
      {icons.map((c) => (
        <Box key={c.key} component="button" aria-label={`Go to view at ${Math.round(path[c.j].t)} s`} onClick={() => onGo(c.j)}
          sx={{ pointerEvents: 'auto', position: 'absolute', left: c.x, top: c.y, width: size * c.s, height: size * c.s, p: 0, border: 0, background: 'none', cursor: 'pointer', transform: `translate(-50%, -50%) rotate(${c.ang}deg) scaleY(0.75)`, opacity: opacity / 100, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))', '&:hover': { opacity: 1 } }}>
          <svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 3 L21 16 L12 11.5 L3 16 Z" fill="#F4F7FA" stroke={TOKENS.overlay.bg} strokeWidth={1.2} strokeLinejoin="round" /></svg>
        </Box>
      ))}
    </Box>
  )
}
