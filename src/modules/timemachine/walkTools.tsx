import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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
import { inFront, turnTo, waysFrom } from './walkWays'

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
 * Street View arrows: one on the floor for every way that can be taken from this very spot (walkWays.ts). They stay at the
 * bottom of the picture and turn with the view, so a way to the side is seen without looking down. A click goes there.
 */
export function PathChevrons({ path, i, view, size, opacity, onGo, perM = UNITS_PER_M }: { /** Drawing units per metre. */ perM?: number; path: PathPoint[]; i: number; view: View; size: number; opacity: number; onGo: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [dim, setDim] = useState({ w: 1, h: 1 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setDim({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const ways = useMemo(() => waysFrom(path, i, perM), [path, i, perM])
  const rx = Math.min(size * 1.9, dim.w * 0.3), ry = size * 0.75
  return (
    <Box ref={box} sx={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none', overflow: 'hidden' }}>
      {inFront(ways, view.yaw).map((w) => {
        const a = turnTo(w.heading, view.yaw), r = (a * Math.PI) / 180, x = Math.sin(r) * rx, y = -Math.cos(r) * ry
        const side = Math.abs(a) < 30 ? 'ahead' : Math.abs(a) > 150 ? 'back' : a < 0 ? 'to the left' : 'to the right'
        return (
          <Box key={Math.round(w.heading)} component="button" type="button" aria-label={`Go ${side}`} title={`Go ${side}`} onClick={() => onGo(w.j)}
            sx={{ pointerEvents: 'auto', position: 'absolute', left: dim.w / 2 + x, top: dim.h - 96 - ry + y, width: size, height: size, p: 0, border: 0, background: 'none', cursor: 'pointer', transform: `translate(-50%, -50%) scaleY(0.75) rotate(${a}deg)`, opacity: opacity / 100, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))', '&:hover': { opacity: 1 } }}>
            <svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 3 L21 16 L12 11.5 L3 16 Z" fill="#F4F7FA" stroke={TOKENS.overlay.bg} strokeWidth={1.2} strokeLinejoin="round" /></svg>
          </Box>
        )
      })}
    </Box>
  )
}
