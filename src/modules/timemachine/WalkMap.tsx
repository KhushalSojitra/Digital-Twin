import { useEffect, useRef, useState, type MouseEvent } from 'react'
import CenterFocusStrongRoundedIcon from '@mui/icons-material/CenterFocusStrongRounded'
import type React from 'react'
import { Box, IconButton, Stack, Tooltip, Typography, alpha, useTheme } from '@mui/material'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import { TOKENS } from '../../theme/theme'
import type { KnownPoint, PathPoint, WalkDrawing } from './walkData'

const S = TOKENS.status
/** Colour of the second (compared) day on the map and in the compare pane. */
export const COMPARE_COLOR = '#00B8D9'
export const MAIN_COLOR = '#7C4DFF'
/** Doors and openings on the drawing (anchor points); kept apart from the amber 'flagged' colour. */
export const DOOR_COLOR = '#8D6E63'

/**
 * The drawing with the walked path on it.
 * - Path colour shows confidence: solid = sure, dashed amber = flagged (needs review).
 * - `at` draws the current position (red cross) and the view cone, which turns with the 360 view.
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
  const FULL = { x: 0, y: 0, w: 1000, h: 600 }
  const [vb, setVb] = useState(FULL)
  const vbRef = useRef(vb)
  vbRef.current = vb
  const dragged = useRef(false)
  const flat = !(mode3d && at)
  useEffect(() => {
    const svg = ref.current
    if (!svg || !flat) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = svg.getBoundingClientRect()
      const v = vbRef.current
      const k = e.deltaY > 0 ? 1.15 : 1 / 1.15
      const w = Math.min(1000, Math.max(120, v.w * k))
      const h = (w * 600) / 1000
      const fx = (e.clientX - r.left) / r.width
      const fy = (e.clientY - r.top) / r.height
      setVb({ x: v.x + (v.w - w) * fx, y: v.y + (v.h - h) * fy, w, h })
    }
    svg.addEventListener('wheel', wheel, { passive: false })
    return () => svg.removeEventListener('wheel', wheel)
  }, [flat])
  const startPan = (e: React.PointerEvent) => {
    if (!flat || e.button !== 0) return
    const svg = ref.current!
    const r = svg.getBoundingClientRect()
    const start = { x: e.clientX, y: e.clientY, v: vbRef.current }
    dragged.current = false
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x
      const dy = ev.clientY - start.y
      if (!dragged.current && Math.hypot(dx, dy) < 5) return
      dragged.current = true
      setVb({ ...start.v, x: start.v.x - (dx / r.width) * start.v.w, y: start.v.y - (dy / r.height) * start.v.h })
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
  const planTransform = view3d ? `translate(500 380) scale(1.7) rotate(${-(yaw ?? 0)}) translate(${-at.x} ${-at.y})` : undefined
  return (
    <div style={{ width: '100%', height: '100%', perspective: view3d ? 900 : undefined, overflow: 'hidden', position: 'relative' }}>
      {flat && vb.w < 1000 && (
        <Tooltip title="Fit the whole drawing">
          <IconButton aria-label="Fit the whole drawing" size="small" onClick={() => setVb(FULL)} sx={{ position: 'absolute', left: 56, top: 8, zIndex: 2, bgcolor: 'rgba(5,8,11,0.65)', color: '#FFFFFF', '&:hover': { bgcolor: 'rgba(5,8,11,0.85)' } }}>
            <CenterFocusStrongRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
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
        <g data-plan="" transform={planTransform} style={{ transition: view3d ? 'transform 250ms linear' : undefined }}>
          {drawing.src ? (
            <image href={drawing.src} x={0} y={0} width={1000} height={600} preserveAspectRatio="xMidYMid meet" />
          ) : (
            <>
              {drawing.rooms?.map((r) => (
                <g key={r.name}>
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={visited && !r.outdoor ? (visited.includes(r.name) ? S.success : S.danger) : r.outdoor ? S.success : ink} fillOpacity={visited && !r.outdoor ? 0.14 : r.outdoor ? 0.08 : 0.03} stroke={ink} strokeOpacity={r.outdoor ? 0.25 : 0.7} strokeWidth={r.outdoor ? 2 : 6} strokeDasharray={r.outdoor ? '10 8' : undefined} />
                  <text x={r.x + 12} y={r.y + 28} fill={ink} fillOpacity={0.55} fontSize={20}>{r.name}</text>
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
            <Tip key={o.id} title={o.label ? `Earlier walk: ${o.label}` : 'Earlier walk'}><polyline transform={`translate(${(n + 1) * 3} ${(n + 1) * 3})`} points={o.path.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={o.color} strokeWidth={3} strokeOpacity={0.28} strokeDasharray="1 0" strokeLinejoin="round" strokeLinecap="round" /></Tip>
          ))}
          {segs.map((s, i) => (
            <polyline key={i} points={s.pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={cover ? (s.low ? '#8A94A0' : S.success) : s.low ? S.warning : '#7C4DFF'} strokeWidth={cover && !s.low ? 8 : s.low ? 6 : 5} strokeDasharray={s.low ? '10 8' : undefined} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {path2 && <polyline points={path2.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={COMPARE_COLOR} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={0.9} />}
          {path2 && showDots && path2.map((p) => <circle key={`c${p.i}`} cx={p.x} cy={p.y} r={3.5} fill={COMPARE_COLOR} stroke="#FFFFFF" strokeWidth={1} />)}
          {showDots && path?.map((p, n) => (n % Math.max(1, Math.round(dotEvery)) !== 0 && n !== path.length - 1 ? null : <Tip key={p.i} title={`${mmss(p.t)}${p.conf < 0.6 ? ' · unsure' : ''}${onPointClick ? ' · click to see this view' : ''}`}><circle cx={p.x} cy={p.y} r={4.5} fill={cover ? (cover[n] ? S.success : '#8A94A0') : p.conf < 0.6 ? S.warning : '#7C4DFF'} stroke="#FFFFFF" strokeWidth={1.5} /></Tip>))}
          {pins?.map((p) => (
            <Tip key={p.t} title={`Known point at ${mmss(p.t)}`}><g transform={`translate(${p.x} ${p.y})`}>
              <path d="M0 0 C-10 -14 -14 -20 -14 -28 A14 14 0 1 1 14 -28 C14 -20 10 -14 0 0 Z" fill={S.info} stroke="#FFFFFF" strokeWidth={2} />
              <circle cy={-28} r={5} fill="#FFFFFF" />
            </g></Tip>
          ))}
          {start && startHeading !== undefined && (
            <g transform={`translate(${start.x} ${start.y}) rotate(${startHeading})`}>
              <line x1={0} y1={0} x2={0} y2={-46} stroke={S.success} strokeWidth={5} strokeLinecap="round" />
              <path d="M-10 -40 L0 -58 L10 -40 Z" fill={S.success} />
              {onStartHeadingChange && (
                <Tip title="Walking direction at the start: drag to turn"><circle cx={0} cy={-52} r={16} fill={S.success} fillOpacity={0.25} stroke={S.success} strokeWidth={2} style={{ cursor: 'grab' }} role="slider" aria-label="Drag to turn the walking direction"
                  onPointerDown={(e) => dragOnPlan(e, (x, y) => onStartHeadingChange(Math.round(((Math.atan2(x - start.x, -(y - start.y)) * 180) / Math.PI + 360) % 360)))} /></Tip>
              )}
            </g>
          )}
          {start && (
            <Tip title={`Start point${start.t !== undefined ? ` (${mmss(start.t)})` : ''}`}><g transform={`translate(${start.x} ${start.y})`}>
              <circle r={15} fill={S.success} stroke="#FFFFFF" strokeWidth={3} />
              <text y={6} textAnchor="middle" fill="#FFFFFF" fontSize={16} fontWeight={700}>S</text>
            </g></Tip>
          )}
          {end && (
            <Tip title={`End point${end.t !== undefined ? ` (${mmss(end.t)})` : ''}`}><g transform={`translate(${end.x} ${end.y})`}>
              <circle r={15} fill={S.danger} stroke="#FFFFFF" strokeWidth={3} />
              <text y={6} textAnchor="middle" fill="#FFFFFF" fontSize={16} fontWeight={700}>E</text>
            </g></Tip>
          )}
          {photos?.map((q) => (
            <Tip key={q.id} title={q.label}><g transform={`translate(${q.x} ${q.y})`} style={{ cursor: 'pointer' }} role="button" aria-label={q.label}
              onClick={(e) => { e.stopPropagation(); onPhotoClick?.(q.id) }}>
              <rect x={-14} y={-11} width={28} height={22} rx={6} fill="#1D1D1F" stroke="#FFFFFF" strokeWidth={2.5} />
              <rect x={-5} y={-15} width={10} height={5} rx={1.5} fill="#1D1D1F" stroke="#FFFFFF" strokeWidth={1.5} />
              <circle r={6} fill="none" stroke="#FFFFFF" strokeWidth={2.5} />
            </g></Tip>
          ))}
          {issues?.map((q) => (
            <Tip key={q.id} title={q.label ?? 'Unsure stretch: click for details'}><g transform={`translate(${q.x} ${q.y})`} style={{ cursor: 'pointer' }} role="button" aria-label="Unsure stretch: details"
              onClick={(e) => { e.stopPropagation(); onIssueClick?.(q.id, e.currentTarget) }}>
              <circle r={17} fill={q.severe ? S.danger : S.warning} stroke="#FFFFFF" strokeWidth={3} />
              <text y={7} textAnchor="middle" fill="#FFFFFF" fontSize={22} fontWeight={900}>!</text>
            </g></Tip>
          ))}
          {marks && marks.length === 2 && <line x1={marks[0].x} y1={marks[0].y} x2={marks[1].x} y2={marks[1].y} stroke={marks[0].color} strokeWidth={3} strokeDasharray="8 6" />}
          {marks?.map((m) => (
            <Tip key={m.label} title={`Calibration corner ${m.label}${onMarkDrag ? ': drag to correct' : ''}`}><g transform={`translate(${m.x} ${m.y})`} style={onMarkDrag ? { cursor: 'grab' } : undefined} onPointerDown={onMarkDrag ? (e) => dragOnPlan(e, (x, y) => onMarkDrag(m.label, x, y)) : undefined}>
              <circle r={14} fill={m.color} stroke="#FFFFFF" strokeWidth={3} />
              <text y={5} textAnchor="middle" fill="#FFFFFF" fontSize={14} fontWeight={800}>{m.label}</text>
            </g></Tip>
          ))}

          {pending && (
            <circle cx={pending.x} cy={pending.y} r={18} fill="none" stroke={pending.color} strokeWidth={4}>
              <animate attributeName="r" values="12;24;12" dur="1.4s" repeatCount="indefinite" />
            </circle>
          )}
          {at2 && <Tip title={`Compared day${at2.t !== undefined ? `: view at ${mmss(at2.t)}` : ''}`}><circle cx={at2.x} cy={at2.y} r={12} fill="transparent" stroke={COMPARE_COLOR} strokeWidth={5} /></Tip>}
          {at && (
            <g transform={`translate(${at.x} ${at.y})`}>
              {yaw !== undefined && <path d={cone(drawing.src ? 45 : 110)} transform={`rotate(${yaw})`} fill={S.danger} fillOpacity={0.25} stroke={S.danger} strokeWidth={2} pointerEvents="none" />}
              <Tip title={`You are here${at.t !== undefined ? ` (${mmss(at.t)})` : ''}${yaw !== undefined ? '; the red cone is where you are looking' : ''}`}><g>
                <circle r={14} fill="transparent" />
                <path d="M-12 -12 L12 12 M12 -12 L-12 12" stroke={S.danger} strokeWidth={6} strokeLinecap="round" />
                <path d="M-12 -12 L12 12 M12 -12 L-12 12" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
              </g></Tip>
            </g>
          )}
        </g>
        {!view3d && (
          <g transform={`translate(${vb.x + vb.w * 0.96} ${vb.y + vb.h * 0.1}) scale(${vb.w / 1000})`} fill={ink} fillOpacity={0.7}>
            <path d="M0 -24 L9 8 L0 2 L-9 8 Z" />
            <text y={28} textAnchor="middle" fontSize={18} fontWeight={700}>N</text>
          </g>
        )}
      </svg>
    </div>
  )
}

/** ⓘ inside the map: what each colour and mark means. Shows only the items that can appear on this map. */
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`
/** Name on hover for anything drawn on the map. */
function Tip({ title, children }: { title: string; children: React.ReactElement }) {
  return <Tooltip title={title} disableInteractive>{children}</Tooltip>
}

export function MapLegend({ compare, review, flags, start, end, pins, doors, outdoor, walks }: { compare?: boolean; review?: boolean; flags?: boolean; start?: boolean; end?: boolean; pins?: boolean; doors?: boolean; outdoor?: boolean; walks?: { color: string; label: string }[] }) {
  const line = (color: string, dashed?: boolean) => <Box sx={{ width: 26, height: 0, borderTop: `4px ${dashed ? 'dashed' : 'solid'} ${color}` }} />
  const dot = (color: string, text?: string) => <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: color, border: '2px solid #FFFFFF', color: '#FFFFFF', fontSize: 10, fontWeight: 700, display: 'grid', placeItems: 'center' }}>{text}</Box>
  const items: [React.ReactNode, string][] = [
    [line(MAIN_COLOR), compare ? 'This walk (the day you picked)' : 'Path walked'],
    ...(compare ? ([[line(COMPARE_COLOR), 'Compared day'], [<Box key="r" sx={{ width: 16, height: 16, borderRadius: '50%', border: `3px solid ${COMPARE_COLOR}` }} />, "Compared day's view shown next to yours"]] as [React.ReactNode, string][]) : []),
    ...(walks ?? []).map((w) => [line(w.color), `Walk on ${w.label}`] as [React.ReactNode, string]),
    ...(flags && review ? ([[<Box key="i" sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: S.warning, border: '2px solid #FFFFFF', color: '#FFFFFF', fontWeight: 900, fontSize: 13, display: 'grid', placeItems: 'center' }}>!</Box>, 'Unsure stretch: click for details (red = long)']] as [React.ReactNode, string][]) : []),
    ...(flags ? ([[line(S.warning, true), review ? 'Flagged: position not sure, needs review' : 'Flagged stretch (position not sure)']] as [React.ReactNode, string][]) : []),
    [<Box key="x" sx={{ color: S.danger, fontWeight: 900, fontSize: 18, lineHeight: 1, width: 26, textAlign: 'center' }}>✕</Box>, 'You are here'],
    [<Box key="c" sx={{ width: 0, height: 0, borderLeft: '10px solid transparent', borderRight: '10px solid transparent', borderBottom: `16px solid ${alpha(S.danger, 0.45)}`, mx: '3px' }} />, 'Where you are looking'],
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
          <Typography variant="caption" sx={{ fontWeight: 700 }}>What the map shows</Typography>
          {items.map(([icon, text]) => (
            <Stack key={text} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 28, display: 'flex', justifyContent: 'center' }}>{icon}</Box>
              <Typography variant="caption">{text}</Typography>
            </Stack>
          ))}
        </Stack>
      }
    >
      <IconButton aria-label="What the colours on the map mean" size="small" sx={{ position: 'absolute', top: 8, right: 8, zIndex: 2, bgcolor: 'rgba(5,8,11,0.65)', color: '#FFFFFF', '&:hover': { bgcolor: 'rgba(5,8,11,0.85)' } }}>
        <InfoOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  )
}
