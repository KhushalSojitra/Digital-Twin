import { useEffect, useRef, useState, type ReactNode } from 'react'
import type React from 'react'
import { Box, IconButton, Tooltip } from '@mui/material'
import OpenInFullRoundedIcon from '@mui/icons-material/OpenInFullRounded'
import CloseFullscreenRoundedIcon from '@mui/icons-material/CloseFullscreenRounded'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import type { View } from '../earth/panoramaMath'
import { TOKENS } from '../../theme/graphite'
import { FOV_RANGE, useTmSetting } from './tmUi'
import { TM_CAMERAS, TM_DRAWINGS, TM_ZONES, bearingTo, type TmFixedCamera } from './tmStore'

const S = TOKENS.status
export const camById = (id: string) => TM_CAMERAS.find((c) => c.id === id) ?? TM_CAMERAS[0]
const norm = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180
/** Viewer height for viewing screens: fill the page below the tabs. */
export const VIEW_H = 'max(360px, calc(100vh - 290px))'
export const GLASS = {
  bgcolor: TOKENS.overlay.bg,
  color: TOKENS.overlay.text,
  backdropFilter: 'blur(6px)',
  '& .MuiIconButton-root:not([data-active])': { color: TOKENS.overlay.text, border: 0, backgroundColor: 'transparent', '&:hover': { backgroundColor: TOKENS.overlay.control }, '&.Mui-disabled': { color: TOKENS.overlay.line } },
}

/**
 * The premise plan is the reference for everything: cameras have a fixed position and north offset on it,
 * so the look direction in any camera can be drawn on the plan and every other camera has a known bearing.
 */
export interface MapDraft { x: number; y: number; north: number; label: string }

export function PremiseMap({ active, view, route, onPick, dark, labels = true, selected, draft, onMapClick, closed = true, only, drawingId }: {
  /** Which drawing to show. Default: the drawing of the active camera, else the first one. */
  drawingId?: string
  active?: string
  view?: View
  route?: string[]
  onPick?: (id: string) => void
  dark?: boolean
  labels?: boolean
  /** Cameras shown as selected (tour set-up). */
  selected?: string[]
  /** A camera being placed: position + north arrow. */
  draft?: MapDraft
  /** Click on an empty spot of the plan, in plan units. */
  onMapClick?: (x: number, y: number) => void
  closed?: boolean
  /** Show only these cameras. */
  only?: string[]
}) {
  const ink = dark ? '#FFFFFF' : 'currentColor'
  const cam = active ? camById(active) : undefined
  const look = cam && view ? view.yaw + cam.northOffset : 0
  const half = view ? Math.min(60, view.fov * 0.9) : 40
  const pts = route?.map((id) => camById(id))
  const ref = useRef<SVGSVGElement>(null)
  const click = (e: React.MouseEvent) => {
    if (!onMapClick || !ref.current) return
    const pt = ref.current.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const m = ref.current.getScreenCTM()
    if (!m) return
    const p = pt.matrixTransform(m.inverse())
    onMapClick(Math.round(Math.min(960, Math.max(40, p.x))), Math.round(Math.min(560, Math.max(60, p.y))))
  }
  const did = drawingId ?? (active ? camById(active).drawing : undefined) ?? TM_DRAWINGS[0]?.id
  const drawing = TM_DRAWINGS.find((d) => d.id === did)
  const cams = (only ? TM_CAMERAS.filter((c) => only.includes(c.id)) : TM_CAMERAS).filter((c) => (c.drawing ?? 'D1') === did)
  return (
    <svg ref={ref} onClick={click} viewBox="0 0 1000 600" width="100%" height="100%" role="img" aria-label="Premise plan with fixed 360 cameras" style={{ display: 'block', fontFamily: TOKENS.font.body, cursor: onMapClick ? 'crosshair' : undefined }}>
      {drawing?.src ? (
        <image href={drawing.src} x={10} y={10} width={980} height={580} preserveAspectRatio="xMidYMid meet" opacity={dark ? 0.85 : 1} />
      ) : (
        <rect x={20} y={40} width={960} height={540} rx={12} fill="none" stroke={ink} strokeOpacity={0.5} strokeWidth={4} />
      )}
      {!drawing?.src && TM_ZONES.map((z) => (
        <g key={z.name}>
          <rect x={z.x} y={z.y} width={z.w} height={z.h} rx={6} fill={ink} fillOpacity={0.05} stroke={ink} strokeOpacity={0.3} strokeWidth={2} />
          {labels && <text x={z.x + 10} y={z.y + 26} fill={ink} fillOpacity={0.6} fontSize={20}>{z.name}</text>}
        </g>
      ))}
      <g transform="translate(950 80)" fill={ink} fillOpacity={0.8}>
        <path d="M0 -26 L10 8 L0 2 L-10 8 Z" />
        <text y={30} textAnchor="middle" fontSize={20} fontWeight={TOKENS.weight.medium}>N</text>
      </g>
      {pts && pts.length > 1 && (
        <polyline points={[...pts, ...(closed ? [pts[0]] : [])].map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={S.info} strokeWidth={5} strokeDasharray="14 10" strokeLinejoin="round" />
      )}
      {cam && view && (
        <path
          d={`M0 0 L${Math.sin((half * Math.PI) / 180) * 150} ${-Math.cos((half * Math.PI) / 180) * 150} A150 150 0 0 0 ${-Math.sin((half * Math.PI) / 180) * 150} ${-Math.cos((half * Math.PI) / 180) * 150} Z`}
          transform={`translate(${cam.x} ${cam.y}) rotate(${look})`}
          fill={S.danger}
          fillOpacity={0.28}
          stroke={S.danger}
          strokeWidth={2}
        />
      )}
      {cams.map((c) => {
        const on = c.id === active || selected?.includes(c.id)
        const order = route?.indexOf(c.id) ?? -1
        return (
          <g key={c.id} transform={`translate(${c.x} ${c.y})`} style={{ cursor: onPick ? 'pointer' : 'default' }} onClick={(e) => { e.stopPropagation(); onPick?.(c.id) }}>
            <title>{`${c.id} · ${c.name}`}</title>
            <circle r={on ? 30 : 24} fill={on ? S.danger : selected ? TOKENS.data.neutral : S.warning} stroke="#FFFFFF" strokeWidth={4} />
            <text y={8} textAnchor="middle" fill="#FFFFFF" fontSize={22} fontWeight={TOKENS.weight.medium}>{c.id}</text>
            {order >= 0 && (
              <g transform="translate(24 -24)">
                <circle r={15} fill={S.info} stroke="#FFFFFF" strokeWidth={3} />
                <text y={6} textAnchor="middle" fill="#FFFFFF" fontSize={16} fontWeight={TOKENS.weight.medium}>{order + 1}</text>
              </g>
            )}
          </g>
        )
      })}
      {draft && (
        <g transform={`translate(${draft.x} ${draft.y})`} pointerEvents="none">
          <path d="M0 0 L0 -90" stroke={S.info} strokeWidth={6} transform={`rotate(${draft.north})`} markerEnd="" />
          <path d="M0 -104 L12 -80 L-12 -80 Z" fill={S.info} transform={`rotate(${draft.north})`} />
          <text transform={`rotate(${draft.north}) translate(0 -112)`} textAnchor="middle" fill={S.info} fontSize={18} fontWeight={TOKENS.weight.medium}>FRONT</text>
          <circle r={30} fill={S.info} stroke="#FFFFFF" strokeWidth={4} />
          <text y={8} textAnchor="middle" fill="#FFFFFF" fontSize={20} fontWeight={TOKENS.weight.medium}>{draft.label}</text>
        </g>
      )}
    </svg>
  )
}

/** Mini premise map drawn inside the viewer (bottom left); can be enlarged. */
export function MiniMap({ active, view, route, onPick, bottom = 16 }: { active: string; view: View; route?: string[]; onPick: (id: string) => void; bottom?: number }) {
  const [big, setBig] = useState(false)
  return (
    <Box sx={{ ...GLASS, position: 'absolute', left: 16, bottom, width: big ? 520 : 280, aspectRatio: '5 / 3', borderRadius: `${TOKENS.radius.md}px`, p: 0.5, transition: 'width 200ms', zIndex: 2 }}>
      <PremiseMap active={active} view={view} route={route} onPick={onPick} dark labels={big} />
      <Tooltip title={big ? 'Smaller map' : 'Bigger map'}>
        <IconButton aria-label={big ? 'Smaller map' : 'Bigger map'} size="small" onClick={() => setBig((b) => !b)} sx={{ position: 'absolute', top: 2, right: 2, color: '#FFFFFF' }}>
          {big ? <CloseFullscreenRoundedIcon fontSize="small" /> : <OpenInFullRoundedIcon fontSize="small" />}
        </IconButton>
      </Tooltip>
    </Box>
  )
}

/**
 * Markers for the other cameras, placed in the 360 view at their real bearing on the premise plan.
 * Cameras outside the current view show as arrows at the left or right edge.
 */
export function CameraMarkers({ from, view, onPick }: { from: TmFixedCamera; view: View; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [aspect, setAspect] = useState(2)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setAspect(el.clientWidth / Math.max(1, el.clientHeight)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const R = Math.PI / 180
  const tv = Math.tan((view.fov * R) / 2)
  const th = tv * aspect
  const facing = view.yaw + from.northOffset
  const yFor = (elev: number) => 50 - (Math.tan((elev - view.pitch) * R) / (2 * tv)) * 100
  return (
    <Box ref={box} sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}>
      {TM_CAMERAS.filter((c) => c.id !== from.id).map((c) => {
        const { bearing, metres } = bearingTo(from, c)
        const d = norm(bearing - facing)
        const inView = Math.abs(d) < 89 && Math.abs(Math.tan(d * R)) < th
        const label = `${c.id} · ${c.name} · ${metres} m`
        if (!inView) {
          const right = d > 0
          return (
            <Box key={c.id} component="button" onClick={() => onPick(c.id)} aria-label={`Go to ${label}`} sx={{ ...GLASS, pointerEvents: 'auto', position: 'absolute', top: `${50 + (TM_CAMERAS.indexOf(c) - 3) * 6}%`, [right ? 'right' : 'left']: 8, display: 'flex', alignItems: 'center', gap: 0.5, border: 0, borderRadius: `${TOKENS.radius.pill}px`, px: 1, py: 0.25, fontSize: 11, cursor: 'pointer', opacity: 0.8 }}>
              {!right && <ChevronLeftRoundedIcon fontSize="small" />}
              {c.id}
              {right && <ChevronRightRoundedIcon fontSize="small" />}
            </Box>
          )
        }
        const x = 50 + (Math.tan(d * R) / (2 * th)) * 100
        const y = yFor(-6 - Math.min(10, 300 / Math.max(10, metres)))
        return (
          <Box key={c.id} component="button" onClick={() => onPick(c.id)} aria-label={`Go to ${label}`} sx={{ pointerEvents: 'auto', position: 'absolute', left: `${x}%`, top: `${Math.min(88, Math.max(12, y))}%`, transform: 'translate(-50%,-50%)', border: 0, bgcolor: 'transparent', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: 44, height: 44, borderRadius: '50%', border: '3px solid #FFFFFF', bgcolor: 'rgba(224,138,0,0.55)', color: '#FFFFFF', display: 'grid', placeItems: 'center', fontWeight: TOKENS.weight.medium, fontSize: 14, boxShadow: '0 2px 10px rgba(0,0,0,0.5)', '&:hover': { bgcolor: S.warning } }}>{c.id}</Box>
            <Box sx={{ ...GLASS, px: 1, py: 0.25, borderRadius: `${TOKENS.radius.pill}px`, fontSize: 11, whiteSpace: 'nowrap' }}>{c.name} · {metres} m</Box>
          </Box>
        )
      })}
    </Box>
  )
}

/**
 * Moving between fixed cameras on the premise (945z / 949j): turn toward the target, zoom in, then fade into
 * the target camera looking the same way you were travelling.
 */
export function usePremiseNav(initial: string) {
  const [fov] = useTmSetting('fov', 55)
  const [ms] = useTmSetting('transitionMs', 1200)
  const [camId, setCamId] = useState(initial)
  // Start facing the nearest other camera, so its marker is in view.
  const [view, setView] = useState<View>(() => {
    const c = camById(initial)
    const near = TM_CAMERAS.filter((o) => o.id !== c.id).sort((a, b) => bearingTo(c, a).metres - bearingTo(c, b).metres)[0]
    return { yaw: bearingTo(c, near).bearing - c.northOffset, pitch: -6, fov }
  })
  const busy = useRef(false)
  const hop = (to: string, after?: () => void) => {
    if (busy.current || to === camId) return
    busy.current = true
    const from = camById(camId)
    const dest = camById(to)
    const b = bearingTo(from, dest).bearing
    setView((v) => ({ ...v, yaw: v.yaw + norm(b - from.northOffset - v.yaw), fov: Math.max(FOV_RANGE[0], fov * 0.55) }))
    window.setTimeout(() => {
      setCamId(to)
      setView((v) => ({ ...v, yaw: b - dest.northOffset, fov }))
      busy.current = false
      after?.()
    }, ms * 0.6)
  }
  return { camId, cam: camById(camId), view, setView, hop, setCamId }
}

/** Glass strip along the bottom of the viewer for time controls. */
export function BottomStrip({ children }: { children: ReactNode }) {
  return <Box sx={{ ...GLASS, position: 'absolute', left: 312, right: 16, bottom: 16, borderRadius: `${TOKENS.radius.md}px`, px: 1.5, py: 1, zIndex: 2 }}>{children}</Box>
}
