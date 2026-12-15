import { useRef, type MouseEvent } from 'react'
import { useTheme } from '@mui/material'
import { TOKENS } from '../../theme/theme'
import type { KnownPoint, PathPoint, WalkDrawing } from './walkData'

const S = TOKENS.status
/** Colour of the second (compared) day on the map and in the compare pane. */
export const COMPARE_COLOR = '#00B8D9'
export const MAIN_COLOR = '#7C4DFF'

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
  cover,
  path2,
  at2,
}: {
  /** Compare: the other day's path, drawn in a second colour, and where that day's view is. */
  path2?: PathPoint[]
  at2?: { x: number; y: number }
  /** Compare: true where the other walk has a view within the radius (drawn green), false = grey. */
  cover?: boolean[]
  drawing: WalkDrawing
  path?: PathPoint[]
  at?: { x: number; y: number }
  yaw?: number
  fov?: number
  start?: { x: number; y: number }
  end?: { x: number; y: number }
  pins?: KnownPoint[]
  onMapClick?: (x: number, y: number) => void
  onPointClick?: (p: PathPoint) => void
  mode3d?: boolean
  /** A point being placed (shown as a pulsing ring). */
  pending?: { x: number; y: number; color: string }
  showDots?: boolean
}) {
  const th = useTheme()
  const ink = th.palette.text.primary
  const ref = useRef<SVGSVGElement>(null)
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
  const click = (e: MouseEvent) => {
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
    <div style={{ width: '100%', height: '100%', perspective: view3d ? 900 : undefined, overflow: 'hidden' }}>
      <svg
        ref={ref}
        viewBox="0 0 1000 600"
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
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={r.outdoor ? S.success : ink} fillOpacity={r.outdoor ? 0.08 : 0.03} stroke={ink} strokeOpacity={r.outdoor ? 0.25 : 0.7} strokeWidth={r.outdoor ? 2 : 6} strokeDasharray={r.outdoor ? '10 8' : undefined} />
                  <text x={r.x + 12} y={r.y + 28} fill={ink} fillOpacity={0.55} fontSize={20}>{r.name}</text>
                </g>
              ))}
              {drawing.doors?.map((d, i) => (
                <g key={i}>
                  <line x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} stroke={th.palette.background.paper} strokeWidth={9} />
                  <line x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} stroke={S.warning} strokeWidth={3} strokeDasharray="4 4" />
                </g>
              ))}
            </>
          )}
          {segs.map((s, i) => (
            <polyline key={i} points={s.pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={cover ? (s.low ? '#8A94A0' : S.success) : s.low ? S.warning : '#7C4DFF'} strokeWidth={cover && !s.low ? 8 : s.low ? 6 : 5} strokeDasharray={s.low ? '10 8' : undefined} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {path2 && <polyline points={path2.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={COMPARE_COLOR} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={0.9} />}
          {path2 && showDots && path2.map((p) => <circle key={`c${p.i}`} cx={p.x} cy={p.y} r={3.5} fill={COMPARE_COLOR} stroke="#FFFFFF" strokeWidth={1} />)}
          {showDots && path?.map((p, n) => <circle key={p.i} cx={p.x} cy={p.y} r={4.5} fill={cover ? (cover[n] ? S.success : '#8A94A0') : p.conf < 0.6 ? S.warning : '#7C4DFF'} stroke="#FFFFFF" strokeWidth={1.5} />)}
          {pins?.map((p) => (
            <g key={p.t} transform={`translate(${p.x} ${p.y})`}>
              <path d="M0 0 C-10 -14 -14 -20 -14 -28 A14 14 0 1 1 14 -28 C14 -20 10 -14 0 0 Z" fill={S.info} stroke="#FFFFFF" strokeWidth={2} />
              <circle cy={-28} r={5} fill="#FFFFFF" />
            </g>
          ))}
          {start && (
            <g transform={`translate(${start.x} ${start.y})`}>
              <circle r={15} fill={S.success} stroke="#FFFFFF" strokeWidth={3} />
              <text y={6} textAnchor="middle" fill="#FFFFFF" fontSize={16} fontWeight={700}>S</text>
            </g>
          )}
          {end && (
            <g transform={`translate(${end.x} ${end.y})`}>
              <circle r={15} fill={S.danger} stroke="#FFFFFF" strokeWidth={3} />
              <text y={6} textAnchor="middle" fill="#FFFFFF" fontSize={16} fontWeight={700}>E</text>
            </g>
          )}
          {pending && (
            <circle cx={pending.x} cy={pending.y} r={18} fill="none" stroke={pending.color} strokeWidth={4}>
              <animate attributeName="r" values="12;24;12" dur="1.4s" repeatCount="indefinite" />
            </circle>
          )}
          {at2 && <circle cx={at2.x} cy={at2.y} r={12} fill="none" stroke={COMPARE_COLOR} strokeWidth={5} pointerEvents="none" />}
          {at && (
            <g transform={`translate(${at.x} ${at.y})`} pointerEvents="none">
              {yaw !== undefined && <path d={cone(110)} transform={`rotate(${yaw})`} fill={S.danger} fillOpacity={0.25} stroke={S.danger} strokeWidth={2} />}
              <path d="M-12 -12 L12 12 M12 -12 L-12 12" stroke={S.danger} strokeWidth={6} strokeLinecap="round" />
              <path d="M-12 -12 L12 12 M12 -12 L-12 12" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
            </g>
          )}
        </g>
        {!view3d && (
          <g transform="translate(960 60)" fill={ink} fillOpacity={0.7}>
            <path d="M0 -24 L9 8 L0 2 L-9 8 Z" />
            <text y={28} textAnchor="middle" fontSize={18} fontWeight={700}>N</text>
          </g>
        )}
      </svg>
    </div>
  )
}
