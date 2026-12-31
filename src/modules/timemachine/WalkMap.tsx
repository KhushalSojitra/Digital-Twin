import { useEffect, useRef, useState, type MouseEvent } from 'react'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import CenterFocusStrongRoundedIcon from '@mui/icons-material/CenterFocusStrongRounded'
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded'
import Rotate90DegreesCcwRoundedIcon from '@mui/icons-material/Rotate90DegreesCcwRounded'
import { usePreference } from '../../state/PreferencesContext'
import type React from 'react'
import { Box, IconButton, Stack, Tooltip, Typography, alpha, useTheme } from '@mui/material'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import { TOKENS } from '../../theme/graphite'
import type { KnownPoint, PathPoint, WalkDrawing } from './walkData'

const S = TOKENS.status
/** Colour of the second (compared) day on the map and in the compare pane. */
export const COMPARE_COLOR = TOKENS.data.compare
export const MAIN_COLOR = TOKENS.data.path
/** Doors and openings on the drawing (anchor points); kept apart from the amber 'flagged' colour. */
export const DOOR_COLOR = TOKENS.data.door

/**
 * The drawing with the walked path on it.
 * - Path colour shows confidence: solid = sure, dashed amber = flagged (needs review).
 * - `at` draws the current position (blue dot) and the view beam, which turns with the 360 view.
 * - `mode3d` turns the map so the walking direction points up and tilts it, like a navigation map.
 */
export function WalkMap({
  drawing,
  path,
  at,
  yaw,
  fov = 60,
  start,
  end,
  pins,
  onMapClick,
  onPointClick,
  mode3d,
  pending,
  showDots = true,
  dotEvery = 1,
  cover,
  path2,
  at2,
  visited,
  marks,
  others,
  issues,
  tickets,
  onTicketClick,
  cams,
  onCamClick,
  onCamDrag,
  tints,
  onRoomClick,
  spots,
  onSpotClick,
  photos,
  onPhotoClick,
  onIssueClick,
  startHeading,
  onStartHeadingChange,
  onMarkDrag,
}: {
  /** Drag the start arrow to set the walking direction. */
  onStartHeadingChange?: (deg: number) => void
  /** Drag a labelled mark (e.g. calibration A or B) to correct it. */
  onMarkDrag?: (label: string, x: number, y: number) => void
  /** Other walks on this drawing, each in its own colour, nudged apart so overlapping paths stay visible (Sir, 17 Dec). */
  others?: { id: string; path: PathPoint[]; color: string; label?: string }[]
  /** Unsure stretches as "!" icons on the drawing; click opens details (Sir, 17 Dec). */
  issues?: { id: string; x: number; y: number; severe?: boolean; label?: string }[]
  /** Tickets raised on this drawing, coloured by status. */
  tickets?: { id: string; x: number; y: number; label: string; color: string; closed?: boolean; /** Place in the stack when several share a spot. */ row?: number }[]
  onTicketClick?: (id: string, el: Element) => void
  /** Cameras installed in the building, with the direction they face. */
  cams?: { id: string; x: number; y: number; heading: number; type: '360' | 'cctv'; label: string; active?: boolean }[]
  onCamClick?: (id: string, el: Element) => void
  onCamDrag?: (id: string, x: number, y: number) => void
  /** Rooms in a colour, such as how far the work in them is. */
  tints?: Record<string, string>
  onRoomClick?: (name: string) => void
  /** Places where something was seen, in the colour of what was seen. */
  spots?: { id: string; x: number; y: number; color: string; label: string }[]
  onSpotClick?: (id: string) => void
  /** Still photos on the path: camera icons; click opens the photo. */
  photos?: { id: string; x: number; y: number; label: string }[]
  onPhotoClick?: (id: string) => void
  onIssueClick?: (id: string, el: Element) => void
  /** Optional walking direction at the start point, degrees clockwise from drawing-up. */
  startHeading?: number
  /** Labelled points, e.g. the calibration corners A and B. */
  marks?: { x: number; y: number; label: string; color: string }[]
  /** Walk summary: rooms the walk entered are tinted green, rooms it missed are hatched. */
  visited?: string[]
  /** Compare: the other day's path, drawn in a second colour, and where that day's view is. */
  path2?: PathPoint[]
  at2?: { x: number; y: number; t?: number }
  /** Compare: true where the other walk has a view within the radius (drawn green), false = grey. */
  cover?: boolean[]
  drawing: WalkDrawing
  path?: PathPoint[]
  at?: { x: number; y: number; t?: number }
  yaw?: number
  fov?: number
  start?: { x: number; y: number; t?: number }
  end?: { x: number; y: number; t?: number }
  pins?: KnownPoint[]
  onMapClick?: (x: number, y: number) => void
  onPointClick?: (p: PathPoint) => void
  mode3d?: boolean
  /** A point being placed (shown as a pulsing ring). */
  pending?: { x: number; y: number; color: string }
  showDots?: boolean
  /** One dot every this many seconds of video (setting). */
  dotEvery?: number
}) {
  const th = useTheme()
  const ink = th.palette.text.primary
  const ref = useRef<SVGSVGElement>(null)
  // Zoom (mouse wheel) and pan (drag) on the flat drawing (Sir, video 03).
  // The drawing can be turned in quarter turns, so a long one fills a tall area; each person's choice is kept per drawing.
  const [turns, setTurns] = usePreference<Record<string, number>>('tm.map.turns', {}, (v) => !!v && typeof v === 'object')
  const turn = [90, 180, 270].includes(turns[drawing.id]) ? turns[drawing.id] : 0
  const [vb, setVb] = useState(() => whole(turn))
  const FULL = whole(turn)
  const [turnedTo, setTurnedTo] = useState(turn)
  if (turnedTo !== turn) { setTurnedTo(turn); setVb(FULL) }
  const vbRef = useRef(vb)
  vbRef.current = vb
  const dragged = useRef(false)
  const flat = !(mode3d && at)
  /** Zoom keeping one place where it is: the pointer, or the middle. */
  const zoomBy = (by: number, keep?: { x: number; y: number }) => setVb((v) => {
    const full = v.w > v.h ? 1000 : 600
    const w = Math.min(full, Math.max(full * 0.12, v.w * by)), f = w / v.w
    if (w === full) return whole(v.w > v.h ? 0 : 90)
    const c = keep ?? { x: v.x + v.w / 2, y: v.y + v.h / 2 }
    return { x: c.x - (c.x - v.x) * f, y: c.y - (c.y - v.y) * f, w, h: v.h * f }
  })
  useEffect(() => {
    const svg = ref.current
    if (!svg || !flat) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const m = svg.getScreenCTM()
      if (m) zoomBy(e.deltaY > 0 ? 1.15 : 1 / 1.15, new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()))
    }
    svg.addEventListener('wheel', wheel, { passive: false })
    return () => svg.removeEventListener('wheel', wheel)
  }, [flat])
  const startPan = (e: React.PointerEvent) => {
    if (!flat || e.button !== 0) return
    const svg = ref.current!
    const per = 1 / (svg.getScreenCTM()?.a || 1) // drawing units in one pixel
    const start = { x: e.clientX, y: e.clientY, v: vbRef.current }
    dragged.current = false
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x
      const dy = ev.clientY - start.y
      if (!dragged.current && Math.hypot(dx, dy) < 5) return
      dragged.current = true
      setVb({ ...start.v, x: start.v.x - dx * per, y: start.v.y - dy * per })
    }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const toPlan = (e: MouseEvent) => {
    const svg = ref.current
    const g = svg?.querySelector('g[data-plan]') as SVGGElement | null
    const m = g?.getScreenCTM()
    if (!svg || !m) return null
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    return pt.matrixTransform(m.inverse())
  }
  /** Drag on the plan: calls back with plan coordinates while the pointer moves; the click after it is ignored. */
  const dragOnPlan = (e: React.PointerEvent, cb: (x: number, y: number) => void) => {
    e.stopPropagation()
    e.preventDefault()
    const move = (ev: PointerEvent) => { const q = toPlan(ev as unknown as MouseEvent); if (q) { dragged.current = true; cb(q.x, q.y) } }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const click = (e: MouseEvent) => {
    if (dragged.current) { dragged.current = false; return }
    const p = toPlan(e)
    if (!p) return
    if (onMapClick) return onMapClick(Math.round(p.x), Math.round(p.y))
    if (onPointClick && path?.length) {
      const near = path.reduce((b, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? q : b))
      if (Math.hypot(near.x - p.x, near.y - p.y) < 60) onPointClick(near)
    }
  }
  const half = Math.min(60, fov * 0.6)
  const cone = (r: number) => `M0 0 L${Math.sin((half * Math.PI) / 180) * r} ${-Math.cos((half * Math.PI) / 180) * r} A${r} ${r} 0 0 0 ${-Math.sin((half * Math.PI) / 180) * r} ${-Math.cos((half * Math.PI) / 180) * r} Z`
  // Segments of equal confidence, so flagged stretches can be drawn differently.
  const segs: { pts: PathPoint[]; low: boolean }[] = []
  path?.forEach((p, i) => {
    const low = cover ? !cover[i] : p.conf < 0.6
    const last = segs.at(-1)
    if (!last || last.low !== low) segs.push({ pts: i ? [path[i - 1], p] : [p], low })
    else last.pts.push(p)
  })
  const view3d = mode3d && at
  // Marks keep the same size on screen at any zoom (Sir/Khushal 21 Dec): scale them by the zoom.
  const k = view3d ? 1 : vb.w / FULL.w
  const spin = view3d ? 0 : turn
  const at_ = (x: number, y: number, extra = '') => `translate(${x} ${y}) scale(${k})${extra}`
  /** The same for signs with letters or pictures: they stay upright when the drawing is turned. */
  const sign = (x: number, y: number) => at_(x, y, ` rotate(${-spin})`)
  const NS = { vectorEffect: 'non-scaling-stroke' as const }
  const pathD = (pts: { x: number; y: number }[]) => {
    if (pts.length < 3) return pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
    // Smooth curve through the points (Catmull-Rom → cubic Bézier).
    let d = `M${pts[0].x} ${pts[0].y}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]
      d += ` C${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`
    }
    return d
  }
  const planTransform = view3d ? `translate(500 380) scale(1.7) rotate(${-(yaw ?? 0)}) translate(${-at.x} ${-at.y})` : turn ? `rotate(${turn} 500 300)` : undefined
  return (
    <div style={{ width: '100%', height: '100%', perspective: view3d ? 900 : undefined, overflow: 'hidden', position: 'relative' }}>
      {flat && (
        <Stack role="group" aria-label="Drawing view" sx={{ position: 'absolute', right: 8, bottom: 8, zIndex: 2, bgcolor: TOKENS.overlay.bg, borderRadius: `${TOKENS.radius.md}px`, '& .MuiIconButton-root': { color: TOKENS.data.white, '&:hover': { bgcolor: TOKENS.overlay.bgHover }, '&.Mui-disabled': { color: TOKENS.data.white, opacity: 0.35 } } }}>
          <MapBtn label="Zoom in" onClick={() => zoomBy(1 / 1.4)} disabled={vb.w <= FULL.w * 0.121}><AddRoundedIcon fontSize="small" /></MapBtn>
          <MapBtn label="Zoom out" onClick={() => zoomBy(1.4)} disabled={vb.w >= FULL.w}><RemoveRoundedIcon fontSize="small" /></MapBtn>
          <MapBtn label="Turn the drawing" onClick={() => setTurns({ ...turns, [drawing.id]: (turn + 270) % 360 })}><Rotate90DegreesCcwRoundedIcon fontSize="small" /></MapBtn>
          <MapBtn label="Fit the whole drawing" onClick={() => setVb(FULL)} disabled={vb.w === FULL.w && vb.x === FULL.x && vb.y === FULL.y}><CenterFocusStrongRoundedIcon fontSize="small" /></MapBtn>
        </Stack>
      )}
      <svg
        ref={ref}
        onPointerDown={startPan}
        viewBox={view3d ? '0 0 1000 600' : `${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        width="100%"
        height="100%"
        role="img"
        aria-label={`Drawing: ${drawing.name}`}
        onClick={click}
        style={{ display: 'block', fontFamily: TOKENS.font.body, cursor: onMapClick ? 'crosshair' : onPointClick ? 'pointer' : 'default', transform: view3d ? 'rotateX(52deg) scale(1.15)' : undefined, transformOrigin: '50% 70%', transition: 'transform 300ms' }}
      >
        <defs>
          <filter id="tmShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000" floodOpacity="0.28" /></filter>
          <radialGradient id="tmBeam" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="scale(64)"><stop offset="0" stopColor={TOKENS.data.path} stopOpacity="0.55" /><stop offset="1" stopColor={TOKENS.data.path} stopOpacity="0" /></radialGradient>
        </defs>
        <g data-plan="" transform={planTransform} style={{ transition: view3d ? 'transform 250ms linear' : undefined }}>
          {drawing.src ? (
            <image href={drawing.src} x={0} y={0} width={1000} height={600} preserveAspectRatio="xMidYMid meet" />
          ) : (
            <>
              {drawing.rooms?.map((r) => (
                <g key={r.name} onClick={onRoomClick && (() => { if (!dragged.current) onRoomClick(r.name) })} style={onRoomClick ? { cursor: 'pointer' } : undefined}>
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={tints?.[r.name] ?? (visited && !r.outdoor ? (visited.includes(r.name) ? S.success : S.danger) : r.outdoor ? S.success : ink)} fillOpacity={tints?.[r.name] ? 0.3 : visited && !r.outdoor ? 0.14 : r.outdoor ? 0.08 : 0.03} stroke={ink} strokeOpacity={r.outdoor ? 0.25 : 0.7} strokeWidth={r.outdoor ? 2 : 6} strokeDasharray={r.outdoor ? '10 8' : undefined} />
                  <text transform={roomSign(r, spin)} x={12} y={28} fill={ink} fillOpacity={0.55} fontSize={nameSize(r, spin)}>{r.name}</text>
                </g>
              ))}
              {drawing.doors?.map((d, i) => (
                <Tip key={i} title="Door / opening"><g>
                  <line x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} stroke={th.palette.background.paper} strokeWidth={9} />
                  <line x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} stroke={DOOR_COLOR} strokeWidth={4} strokeLinecap="round" />
                </g></Tip>
              ))}
            </>
          )}
          {others?.map((o, n) => (
            <Tip key={o.id} title={o.label ? `Earlier walk: ${o.label}` : 'Earlier walk'}><path transform={`translate(${(n + 1) * 3 * k} ${(n + 1) * 3 * k})`} d={pathD(o.path)} fill="none" stroke={o.color} strokeWidth={2.5} strokeOpacity={0.3} strokeLinejoin="round" strokeLinecap="round" {...NS} /></Tip>
          ))}
          {path && path.length > 1 && <path d={pathD(path)} fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" {...NS} />}
          {segs.map((s, i) => (
            <path key={i} d={pathD(s.pts)} fill="none" stroke={cover ? (s.low ? TOKENS.data.neutral : S.success) : s.low ? TOKENS.data.unsure : TOKENS.data.path} strokeWidth={cover && !s.low ? 5 : 3.5} strokeDasharray={s.low ? '6 6' : undefined} strokeLinejoin="round" strokeLinecap="round" {...NS} />
          ))}
          {path2 && <path d={pathD(path2)} fill="none" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" {...NS} />}
          {path2 && <path d={pathD(path2)} fill="none" stroke={COMPARE_COLOR} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" {...NS} />}
          {showDots && path?.map((p, n) => (n % Math.max(1, Math.round(dotEvery)) !== 0 && n !== path.length - 1 ? null : <Tip key={p.i} title={`${mmss(p.t)}${p.conf < 0.6 ? ' · unsure' : ''}${onPointClick ? ' · click to see this view' : ''}`}><circle cx={p.x} cy={p.y} r={3 * k} fill={cover ? (cover[n] ? S.success : TOKENS.data.neutral) : p.conf < 0.6 ? TOKENS.data.unsure : TOKENS.data.white} stroke={cover ? TOKENS.data.white : p.conf < 0.6 ? TOKENS.data.white : TOKENS.data.path} strokeWidth={1.5} {...NS} /></Tip>))}
          {pins?.map((p) => (
            <Tip key={p.t} title={`Known point at ${mmss(p.t)}`}><g transform={sign(p.x, p.y)} filter="url(#tmShadow)">
              <path d="M0 0 C-7 -10 -10 -14 -10 -20 A10 10 0 1 1 10 -20 C10 -14 7 -10 0 0 Z" fill={TOKENS.data.path} stroke="#FFFFFF" strokeWidth={2} />
              <circle cy={-20} r={3.5} fill="#FFFFFF" />
            </g></Tip>
          ))}
          {start && startHeading !== undefined && (
            <g transform={at_(start.x, start.y, ` rotate(${startHeading})`)}>
              <line x1={0} y1={-12} x2={0} y2={-34} stroke={TOKENS.data.start} strokeWidth={3} strokeLinecap="round" />
              <path d="M-6 -32 L0 -42 L6 -32 Z" fill={TOKENS.data.start} />
              {onStartHeadingChange && (
                <Tip title="Walking direction at the start: drag to turn"><circle cx={0} cy={-40} r={12} fill={TOKENS.data.start} fillOpacity={0.2} stroke={TOKENS.data.start} strokeWidth={1.5} style={{ cursor: 'grab' }} role="slider" aria-label="Drag to turn the walking direction"
                  onPointerDown={(e) => dragOnPlan(e, (x, y) => onStartHeadingChange(Math.round(((Math.atan2(x - start.x, -(y - start.y)) * 180) / Math.PI + 360) % 360)))} /></Tip>
              )}
            </g>
          )}
          {start && (
            <Tip title={`Start point${start.t !== undefined ? ` (${mmss(start.t)})` : ''}`}><g transform={sign(start.x, start.y)} filter="url(#tmShadow)">
              <circle r={10} fill={TOKENS.data.start} stroke="#FFFFFF" strokeWidth={2.5} />
              <text y={4} textAnchor="middle" fill="#FFFFFF" fontSize={11} fontWeight={TOKENS.weight.medium}>S</text>
            </g></Tip>
          )}
          {end && (
            <Tip title={`End point${end.t !== undefined ? ` (${mmss(end.t)})` : ''}`}><g transform={sign(end.x, end.y)} filter="url(#tmShadow)">
              <circle r={10} fill={TOKENS.data.ink} stroke="#FFFFFF" strokeWidth={2.5} />
              <text y={4} textAnchor="middle" fill="#FFFFFF" fontSize={11} fontWeight={TOKENS.weight.medium}>E</text>
            </g></Tip>
          )}
          {photos?.map((q) => (
            <Tip key={q.id} title={q.label}><g transform={sign(q.x, q.y)} style={{ cursor: 'pointer' }} role="button" aria-label={q.label} filter="url(#tmShadow)"
              onClick={(e) => { e.stopPropagation(); onPhotoClick?.(q.id) }}>
              <rect x={-11} y={-11} width={22} height={22} rx={7} fill="#FFFFFF" />
              <rect x={-6.5} y={-4} width={13} height={9} rx={2.5} fill="none" stroke={TOKENS.data.ink} strokeWidth={1.6} />
              <circle cy={0.5} r={2.6} fill="none" stroke={TOKENS.data.ink} strokeWidth={1.6} />
              <rect x={-2.5} y={-6} width={5} height={2.2} rx={1} fill={TOKENS.data.ink} />
            </g></Tip>
          ))}
          {issues?.map((q) => (
            <Tip key={q.id} title={q.label ?? 'Unsure stretch: click for details'}><g transform={sign(q.x, q.y)} style={{ cursor: 'pointer' }} role="button" aria-label="Unsure stretch: details" filter="url(#tmShadow)"
              onClick={(e) => { e.stopPropagation(); onIssueClick?.(q.id, e.currentTarget) }}>
              <circle r={11} fill={q.severe ? TOKENS.data.severe : TOKENS.data.unsure} stroke="#FFFFFF" strokeWidth={2.5} />
              <text y={4.5} textAnchor="middle" fill="#FFFFFF" fontSize={14} fontWeight={TOKENS.weight.medium}>!</text>
            </g></Tip>
          ))}
          {cams?.map((c) => (
            <Tip key={c.id} title={c.label}><g transform={at_(c.x, c.y)} style={{ cursor: onCamDrag ? 'grab' : 'pointer' }} role="button" aria-label={`Camera: ${c.label}`} filter="url(#tmShadow)"
              onPointerDown={onCamDrag ? (e) => dragOnPlan(e, (x, y) => onCamDrag(c.id, x, y)) : undefined} onClick={(e) => { e.stopPropagation(); onCamClick?.(c.id, e.currentTarget) }}>
              {c.type === 'cctv' && <path d={cone(46)} transform={`rotate(${c.heading})`} fill="url(#tmBeam)" pointerEvents="none" />}
              <circle r={c.active ? 13 : 11} fill={c.type === '360' ? TOKENS.data.calibration : '#263238'} stroke={c.active ? TOKENS.status.info : '#FFFFFF'} strokeWidth={c.active ? 4 : 2.5} />
              {c.type === '360' ? <circle r={4} fill="none" stroke="#FFFFFF" strokeWidth={2} /> : <path transform={`rotate(${-spin})`} d="M-5 -3H2V3H-5ZM2 -1L6 -3V3L2 1Z" fill="#FFFFFF" />}
            </g></Tip>
          ))}
          {spots?.map((q) => (
            <Tip key={q.id} title={q.label}><g transform={at_(q.x, q.y)} style={{ cursor: 'pointer' }} role="button" aria-label={q.label} filter="url(#tmShadow)" onClick={(e) => { e.stopPropagation(); onSpotClick?.(q.id) }}>
              <circle r={9} fill={q.color} stroke="#FFFFFF" strokeWidth={2.5} />
            </g></Tip>
          ))}
          {tickets?.map((q) => (
            <Tip key={q.id} title={`Ticket: ${q.label}`}><g transform={sign(q.x, q.y)} opacity={q.closed ? 0.55 : 1} style={{ cursor: 'pointer' }} role="button" aria-label={`Ticket: ${q.label}`} filter="url(#tmShadow)"
              onClick={(e) => { e.stopPropagation(); onTicketClick?.(q.id, e.currentTarget) }}>
              {/* Above the spot, so the walker's own dot never covers it; more tickets on one spot stack up. */}
              {!q.row && <path d="M0 -4V-18" stroke={q.color} strokeWidth={2.5} />}
              <rect x={-13} y={-34 - (q.row ?? 0) * 21} width={26} height={18} rx={4} fill={q.color} stroke="#FFFFFF" strokeWidth={2.5} />
              <path d={`M3 ${-31 - (q.row ?? 0) * 21}v12`} stroke="#FFFFFF" strokeWidth={1.8} strokeDasharray="2.4 2.4" />
            </g></Tip>
          ))}
          {marks && marks.length === 2 && marks[0].label === 'A' && <line x1={marks[0].x} y1={marks[0].y} x2={marks[1].x} y2={marks[1].y} stroke={marks[0].color} strokeWidth={2} strokeDasharray="6 5" {...NS} />}
          {marks?.map((m) => (
            <Tip key={m.label} title={/\d/.test(m.label) ? `Same place ${m.label}` : `Calibration corner ${m.label}${onMarkDrag ? ': drag to correct' : ''}`}><g transform={sign(m.x, m.y)} filter="url(#tmShadow)" style={onMarkDrag ? { cursor: 'grab' } : undefined} onPointerDown={onMarkDrag ? (e) => dragOnPlan(e, (x, y) => onMarkDrag(m.label, x, y)) : undefined}>
              <circle r={10} fill={m.color} stroke="#FFFFFF" strokeWidth={2.5} />
              <text y={4} textAnchor="middle" fill="#FFFFFF" fontSize={11} fontWeight={TOKENS.weight.medium}>{m.label}</text>
            </g></Tip>
          ))}

          {pending && (
            <circle cx={pending.x} cy={pending.y} r={14 * k} fill="none" stroke={pending.color} strokeWidth={3} {...NS}>
              <animate attributeName="r" values={`${9 * k};${18 * k};${9 * k}`} dur="1.4s" repeatCount="indefinite" />
            </circle>
          )}
          {at2 && <Tip title={`Compared day${at2.t !== undefined ? `: view at ${mmss(at2.t)}` : ''}`}><g transform={at_(at2.x, at2.y)} filter="url(#tmShadow)"><circle r={8} fill={COMPARE_COLOR} stroke="#FFFFFF" strokeWidth={3} /></g></Tip>}
          {at && (
            <g transform={at_(at.x, at.y)}>
              {yaw !== undefined && <path d={cone(64)} transform={`rotate(${yaw})`} fill="url(#tmBeam)" pointerEvents="none" />}
              <Tip title={`You are here${at.t !== undefined ? ` (${mmss(at.t)})` : ''}${yaw !== undefined ? '; the blue beam is where you are looking' : ''}`}><g>
                <circle r={16} fill={TOKENS.data.path} fillOpacity={0.16}>
                  <animate attributeName="r" values="12;19;12" dur="2.4s" repeatCount="indefinite" />
                </circle>
                <circle r={8.5} fill={TOKENS.data.path} stroke="#FFFFFF" strokeWidth={3} filter="url(#tmShadow)" />
              </g></Tip>
            </g>
          )}
        </g>
        {!view3d && !drawing.src && (
          <g transform={`translate(${vb.x + vb.w * 0.96} ${vb.y + vb.h * 0.1}) scale(${k}) rotate(${turn})`} fill={ink} fillOpacity={0.7}>
            <path d="M0 -24 L9 8 L0 2 L-9 8 Z" />
            <text y={28} textAnchor="middle" fontSize={18} fontWeight={TOKENS.weight.medium}>N</text>
          </g>
        )}
      </svg>
    </div>
  )
}

/** The whole drawing, turned or not: a quarter turn makes a wide drawing tall. */
const whole = (turn: number) => (turn % 180 ? { x: 200, y: -200, w: 600, h: 1000 } : { x: 0, y: 0, w: 1000, h: 600 })
/** Puts a room's name upright in the corner that is top left on the screen. */
const roomSign = (r: { x: number; y: number; w: number; h: number }, spin: number) => `translate(${r.x + (spin === 180 || spin === 270 ? r.w : 0)} ${r.y + (spin === 90 || spin === 180 ? r.h : 0)}) rotate(${-spin})`
/** A room's name gets smaller rather than running over the wall. */
const nameSize = (r: { name: string; w: number; h: number }, spin: number) => Math.max(10, Math.min(20, ((spin % 180 ? r.h : r.w) - 20) / (r.name.length * 0.56)))

function MapBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <Tooltip title={label} placement="left"><span><IconButton aria-label={label} size="small" disabled={disabled} onClick={onClick}>{children}</IconButton></span></Tooltip>
}

/** ⓘ inside the map: what each colour and mark means. Shows only the items that can appear on this map. */
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`
/** Name on hover for anything drawn on the map. */
function Tip({ title, children }: { title: string; children: React.ReactElement }) {
  return <Tooltip title={title} disableInteractive>{children}</Tooltip>
}

export function MapLegend({ compare, review, flags, start, end, pins, doors, outdoor, walks }: { compare?: boolean; review?: boolean; flags?: boolean; start?: boolean; end?: boolean; pins?: boolean; doors?: boolean; outdoor?: boolean; walks?: { color: string; label: string }[] }) {
  const line = (color: string, dashed?: boolean) => <Box sx={{ width: 26, height: 0, borderTop: `4px ${dashed ? 'dashed' : 'solid'} ${color}` }} />
  const dot = (color: string, text?: string) => <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: color, border: '2px solid #FFFFFF', color: TOKENS.data.white, fontSize: 10, fontWeight: TOKENS.weight.medium, display: 'grid', placeItems: 'center' }}>{text}</Box>
  const items: [React.ReactNode, string][] = [
    [line(MAIN_COLOR), compare ? 'This walk (the day you picked)' : 'Path walked'],
    ...(compare ? ([[line(COMPARE_COLOR), 'Compared day'], [<Box key="r" sx={{ width: 16, height: 16, borderRadius: '50%', border: `3px solid ${COMPARE_COLOR}` }} />, "Compared day's view shown next to yours"]] as [React.ReactNode, string][]) : []),
    ...(walks ?? []).map((w) => [line(w.color), `Walk on ${w.label}`] as [React.ReactNode, string]),
    ...(flags && review ? ([[<Box key="i" sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: S.warning, border: '2px solid #FFFFFF', color: TOKENS.data.white, fontWeight: TOKENS.weight.medium, fontSize: 13, display: 'grid', placeItems: 'center' }}>!</Box>, 'Unsure stretch: click for details (red = long)']] as [React.ReactNode, string][]) : []),
    ...(flags ? ([[line(S.warning, true), review ? 'Flagged: position not sure, needs review' : 'Flagged stretch (position not sure)']] as [React.ReactNode, string][]) : []),
    [<Box key="x" sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: TOKENS.data.path, border: '3px solid #FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.35)', mx: '6px' }} />, 'You are here'],
    [<Box key="c" sx={{ width: 0, height: 0, borderLeft: '10px solid transparent', borderRight: '10px solid transparent', borderBottom: `16px solid ${alpha(TOKENS.data.path, 0.4)}`, mx: '3px' }} />, 'Where you are looking'],
    ...(start ? ([[dot(S.success, 'S'), 'Start point (marked after the walk)']] as [React.ReactNode, string][]) : []),
    ...(end ? ([[dot(S.danger, 'E'), 'End point']] as [React.ReactNode, string][]) : []),
    ...(pins ? ([[<Box key="p" sx={{ width: 14, height: 18, borderRadius: '50% 50% 50% 0', transform: 'rotate(-45deg)', bgcolor: S.info, mx: '6px' }} />, 'Known point (where the walker was at a moment of the video)']] as [React.ReactNode, string][]) : []),
    ...(doors ? ([[line(DOOR_COLOR), 'Door or opening (used to anchor the path)']] as [React.ReactNode, string][]) : []),
    ...(outdoor ? ([[<Box key="o" sx={{ width: 26, height: 14, border: `2px dashed ${alpha(S.success, 0.6)}`, bgcolor: alpha(S.success, 0.1) }} />, 'Outdoor area']] as [React.ReactNode, string][]) : []),
  ]
  return (
    <Tooltip
      arrow
      placement="bottom-end"
      enterTouchDelay={0}
      leaveTouchDelay={8000}
      title={
        <Stack spacing={0.75} sx={{ p: 0.5 }}>
          <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium }}>What the map shows</Typography>
          {items.map(([icon, text]) => (
            <Stack key={text} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 28, display: 'flex', justifyContent: 'center' }}>{icon}</Box>
              <Typography variant="caption">{text}</Typography>
            </Stack>
          ))}
        </Stack>
      }
    >
      <IconButton aria-label="What the colours on the map mean" size="small" sx={{ position: 'absolute', top: 8, right: 8, zIndex: 2, bgcolor: TOKENS.overlay.bg, color: TOKENS.data.white, '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}>
        <InfoOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  )
}
