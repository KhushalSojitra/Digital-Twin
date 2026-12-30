import { useRef, useState, type ReactNode } from 'react'
import { Box, IconButton, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography, alpha, useTheme } from '@mui/material'
import ZoomInRoundedIcon from '@mui/icons-material/ZoomInRounded'
import ZoomOutRoundedIcon from '@mui/icons-material/ZoomOutRounded'
import ThreeSixtyRoundedIcon from '@mui/icons-material/ThreeSixtyRounded'
import PanoramaRoundedIcon from '@mui/icons-material/PanoramaRounded'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded'
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded'
import PanoramaViewer from '../earth/PanoramaViewer'
import type { View } from '../earth/panoramaMath'
import type { ViewerApi } from '../earth/viewerProjection'
import { glassCardSx, toolButtonSx } from '../../components/ui/figma'
import { TOKENS, themeColors } from '../../theme/graphite'
import { usePreference } from '../../state/PreferencesContext'
import { FIXED_CAMERAS, LOCATIONS, PLAN, type FixedCamera, type TmLocation, type WalkDot } from './tmData'

export const FOV_RANGE: [number, number] = [25, 100]
export const PITCH_RANGE: [number, number] = [-80, 80]

/** Gradient card with the Figma header band (title left, actions right). */
export function TmCard({ title, actions, children, sx, bodySx }: { title: ReactNode; actions?: ReactNode; children: ReactNode; sx?: object; bodySx?: object }) {
  return (
    <Box sx={(t) => ({ ...glassCardSx(t), display: 'flex', flexDirection: 'column', minWidth: 0, ...sx })}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider', minHeight: 52 }}>
        <Typography component="h2" sx={{ flex: 1, fontSize: TOKENS.size.subheadline, fontWeight: TOKENS.weight.heading, color: 'text.primary' }}>
          {title}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          {actions}
        </Stack>
      </Stack>
      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0, ...bodySx }}>{children}</Box>
    </Box>
  )
}

/** Compact segmented control in the app's pill style. */
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={value}
      aria-label={label}
      onChange={(_, v) => v && onChange(v as T)}
      sx={(t) => ({
        bgcolor: alpha(themeColors(t.palette.mode).primary, 0.08),
        borderRadius: `${TOKENS.radius.pill}px`,
        p: 0.25,
        '& .MuiToggleButton-root': { border: 0, borderRadius: `${TOKENS.radius.pill}px !important`, px: 1.5, py: 0.25, textTransform: 'none', fontSize: TOKENS.size.caption, fontWeight: TOKENS.weight.medium, color: 'text.secondary' },
        '& .Mui-selected': { bgcolor: `${t.palette.primary.main} !important`, color: `${t.palette.primary.contrastText} !important` },
      })}
    >
      {options.map((o) => (
        <ToggleButton key={o.value} value={o.value}>
          {o.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}

/** Small caption paragraph. */
export function Note({ children }: { children: ReactNode }) {
  return (
    <Typography variant="caption" color="textSecondary" sx={{ display: 'block' }}>
      {children}
    </Typography>
  )
}

/** Label / value row, 46px like the org list rows. */
export function KV({ k, children, last }: { k: ReactNode; children: ReactNode; last?: boolean }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', minHeight: 40, borderBottom: last ? 0 : 1, borderColor: 'divider', gap: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium, flex: 1 }}>
        {k}
      </Typography>
      <Box sx={{ fontSize: TOKENS.size.caption, color: 'text.secondary' }}>{children}</Box>
    </Stack>
  )
}

/** Per-user Time Machine setting, saved like every other user preference (49a: the user's value always wins). */
export function useTmSetting(key: string, fallback: number) {
  return usePreference<number>(`tm.${key}`, fallback, (v) => typeof v === 'number' && Number.isFinite(v))
}

export type PinState = 'current' | 'ghost' | 'selected'

interface PlanProps {
  height?: number | string
  pins?: { loc: TmLocation; state: PinState }[]
  cameras?: FixedCamera[]
  selectedCamera?: string
  walk?: WalkDot[]
  walkIndex?: number
  showStart?: boolean
  routeTo?: { from: TmLocation; to: TmLocation } | null
  patrol?: string[]
  patrolAt?: string
  onPin?: (loc: TmLocation, e: React.MouseEvent) => void
  onPinContext?: (loc: TmLocation, e: React.MouseEvent) => void
  onDot?: (index: number, e: React.MouseEvent) => void
  onDotContext?: (index: number, e: React.MouseEvent) => void
  onCamera?: (cam: FixedCamera) => void
  ariaLabel?: string
}

/** The drawing with locations, fixed cameras, walk dots and patrol route on top. */
export function DrawingPlan({ height = 420, pins = [], cameras = [], selectedCamera, walk, walkIndex, showStart, routeTo, patrol, patrolAt, onPin, onPinContext, onDot, onDotContext, onCamera, ariaLabel = 'Drawing' }: PlanProps) {
  const t = useTheme()
  const c = themeColors(t.palette.mode)
  const S = TOKENS.status
  const find = (id: string) => LOCATIONS.find((l) => l.id === id) ?? FIXED_CAMERAS.find((f) => f.id === id)
  const cur = walk && walkIndex !== undefined ? walk[walkIndex] : undefined
  return (
    <Box sx={{ height, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(c.paper, t.palette.mode === 'dark' ? 0.04 : 0.75), border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      <svg viewBox="0 0 1000 600" width="100%" height="100%" role="img" aria-label={ariaLabel} style={{ display: 'block', fontFamily: TOKENS.font.body }}>
        <rect x={PLAN.outline.x} y={PLAN.outline.y} width={PLAN.outline.w} height={PLAN.outline.h} fill="none" stroke={c.textSecondary} strokeWidth={3} />
        {PLAN.walls.map((d) => (
          <path key={d} d={d} fill="none" stroke={c.textSecondary} strokeWidth={3} />
        ))}
        {PLAN.rooms.map((r) => (
          <text key={r.name} x={r.x} y={r.y} fill={c.textSecondary} fontSize={18} textAnchor="middle">
            {r.name}
          </text>
        ))}

        {patrol && patrol.length > 1 && (
          <polyline
            points={[...patrol, patrol[0]].map((id) => find(id)).filter(Boolean).map((p) => `${p!.x},${p!.y}`).join(' ')}
            fill="none"
            stroke={c.accent}
            strokeWidth={4}
            strokeDasharray="10 8"
          />
        )}

        {walk && (
          <g>
            <polyline points={walk.map((d) => `${d.x},${d.y}`).join(' ')} fill="none" stroke={S.info} strokeWidth={3} opacity={0.45} />
            {walk.map((d, i) => (
              <circle
                key={i}
                cx={d.x}
                cy={d.y}
                r={i === walkIndex ? 0 : 8}
                fill={S.info}
                style={{ cursor: onDot ? 'pointer' : 'default' }}
                onClick={(e) => onDot?.(i, e)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  onDotContext?.(i, e)
                }}
              >
                <title>{`Dot ${i + 1} · ${d.t}s`}</title>
              </circle>
            ))}
            {showStart && (
              <path d={`M${walk[0].x - 12} ${walk[0].y - 12}l24 24M${walk[0].x + 12} ${walk[0].y - 12}l-24 24`} stroke={S.danger} strokeWidth={5} />
            )}
            {cur && (
              <g transform={`translate(${cur.x} ${cur.y})`}>
                <path d="M0 0 L70 -32 L70 32 Z" fill={S.danger} opacity={0.22} transform={`rotate(${cur.heading})`} />
                <circle r={13} fill="none" stroke={S.danger} strokeWidth={5} />
              </g>
            )}
          </g>
        )}

        {routeTo && (
          <line x1={routeTo.from.x} y1={routeTo.from.y} x2={routeTo.to.x} y2={routeTo.to.y} stroke={c.accent} strokeWidth={6} strokeLinecap="round" />
        )}

        {cameras.map((cam) => (
          <g key={cam.id} transform={`translate(${cam.x} ${cam.y})`} style={{ cursor: onCamera ? 'pointer' : 'default' }} onClick={() => onCamera?.(cam)}>
            <path d="M0 0 L90 -40 L90 40 Z" fill={S.warning} opacity={0.18} transform={`rotate(${cam.heading})`} />
            <rect x={-26} y={-15} width={52} height={30} rx={6} fill={S.warning} stroke={selectedCamera === cam.id ? S.danger : 'none'} strokeWidth={4} />
            <text y={6} fill="#FFFFFF" fontSize={17} fontWeight={TOKENS.weight.medium} textAnchor="middle">
              {cam.id}
            </text>
            <title>{cam.name}</title>
          </g>
        ))}

        {pins.map(({ loc, state }) => {
          const active = patrolAt === loc.id
          return (
            <g
              key={loc.id}
              transform={`translate(${loc.x} ${loc.y})`}
              style={{ cursor: 'pointer' }}
              opacity={state === 'ghost' ? 0.45 : 1}
              onClick={(e) => onPin?.(loc, e)}
              onContextMenu={(e) => {
                e.preventDefault()
                onPinContext?.(loc, e)
              }}
            >
              <rect x={-26} y={-16} width={52} height={32} rx={16} fill={c.primary} stroke={state === 'selected' || active ? S.danger : 'none'} strokeWidth={4} />
              <text y={6} fill={t.palette.primary.contrastText} fontSize={17} fontWeight={TOKENS.weight.medium} textAnchor="middle">
                {loc.id}
              </text>
              <title>{`${loc.id} · ${loc.label}`}</title>
            </g>
          )
        })}
      </svg>
    </Box>
  )
}

export interface ViewerArrow {
  key: string
  label: string
  /** Screen position of the arrow, percent. */
  left: number
  top: number
  rotate: number
  onClick: () => void
}

interface ViewerProps {
  src: string
  filter?: string
  view: View
  onViewChange: (v: View) => void
  info: ReactNode
  height?: number | string
  arrows?: ViewerArrow[]
  overlay?: ReactNode
  /** Changing this replays the arrival fade (Street View style, 945z). */
  fadeKey?: string
  /** Show the snapshot button (default on). */
  snapshot?: boolean
  corner?: ReactNode
  /** Right-click (or press and hold) in the view: where, in which direction, and the picture with a pin there. */
  onMenu?: (m: ViewMenu) => void
  /** Things that sit at a direction in the picture and turn with it, such as tickets. */
  marks?: ReactNode
  /** Gives a picture of the view on screen. */
  shotRef?: { current: (() => ViewMenu) | null }
}
export interface ViewMenu { x: number; y: number; dir: { yaw: number; pitch: number }; shot: () => string | null }

/**
 * The one 360 viewer used by every Time Machine screen (592i / 991z): the app's PanoramaViewer plus the
 * same toolbar everywhere — zoom, first-person / equirectangular, snapshot, info, full screen.
 */
export function TmViewer({ src, filter, view, onViewChange, info, height = 440, arrows = [], overlay, fadeKey, corner, snapshot: showSnapshot = true, onMenu, shotRef, marks }: ViewerProps) {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<ViewerApi | null>(null)
  if (shotRef) shotRef.current = () => ({ x: 0, y: 0, dir: { yaw: view.yaw, pitch: view.pitch }, shot: () => api.current?.captureAt({ yaw: view.yaw, pitch: view.pitch }, view.fov, undefined, undefined, true) ?? null })
  const [flat, setFlat] = useState(false)
  const [showInfo, setShowInfo] = useState(true)
  const zoom = (d: number) => onViewChange({ ...view, fov: Math.min(FOV_RANGE[1], Math.max(FOV_RANGE[0], view.fov + d)) })
  const snapshot = () => {
    const url = api.current?.captureAt({ yaw: view.yaw, pitch: view.pitch }, view.fov, undefined, undefined, true)
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = `time-machine-${Date.now()}.jpg`
    a.click()
  }
  const glass = { bgcolor: TOKENS.overlay.bg, color: '#FFFFFF' }
  const tool = (label: string, icon: ReactNode, onClick: () => void, on = false) => (
    <Tooltip title={label} key={label}>
      <IconButton aria-label={label} size="small" onClick={onClick} sx={{ color: '#FFFFFF', bgcolor: on ? 'rgba(255,255,255,0.18)' : 'transparent', borderRadius: `${TOKENS.radius.md}px` }}>
        {icon}
      </IconButton>
    </Tooltip>
  )
  return (
    <Box
      ref={host}
      onDoubleClick={() => (document.fullscreenElement ? void document.exitFullscreen() : undefined)}
      sx={{ position: 'relative', height, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', bgcolor: TOKENS.light.header }}
    >
      <Box
        key={fadeKey}
        sx={{
          position: 'absolute',
          inset: 0,
          '@keyframes tmArrive': { from: { opacity: 0.15 }, to: { opacity: 1 } },
          animation: fadeKey ? 'tmArrive 520ms ease-out' : undefined,
        }}
      >
        {flat ? (
          <Box component="img" src={src} alt="" sx={{ width: '100%', height: '100%', objectFit: 'fill', filter }} />
        ) : (
          <PanoramaViewer keepLast src={src} view={view} fovRange={FOV_RANGE} pitchRange={PITCH_RANGE} smoothing={7} onViewChange={onViewChange} cssFilter={filter} apiRef={api}
            onPointContextMenu={onMenu ? (dir, at) => onMenu({ x: at.clientX, y: at.clientY, dir, shot: () => api.current?.captureAt(dir, view.fov, undefined, [dir]) ?? null }) : undefined}>{marks}</PanoramaViewer>
        )}
      </Box>

      {showInfo && (
        <Box sx={{ ...glass, position: 'absolute', top: 12, left: 12, px: 1.25, py: 0.75, borderRadius: `${TOKENS.radius.md}px`, fontSize: TOKENS.size.caption, lineHeight: 1.45, maxWidth: '60%' }}>{info}</Box>
      )}
      <Stack direction="row" spacing={0.25} sx={{ ...glass, position: 'absolute', top: 12, right: 12, p: 0.5, borderRadius: `${TOKENS.radius.md}px` }}>
        {tool('Zoom in', <ZoomInRoundedIcon fontSize="small" />, () => zoom(-5))}
        {tool('Zoom out', <ZoomOutRoundedIcon fontSize="small" />, () => zoom(5))}
        {tool(flat ? 'First-person view' : 'Equirectangular view', flat ? <ThreeSixtyRoundedIcon fontSize="small" /> : <PanoramaRoundedIcon fontSize="small" />, () => setFlat((f) => !f), flat)}
        {showSnapshot && tool('Snapshot', <PhotoCameraOutlinedIcon fontSize="small" />, snapshot)}
        {tool('Info', <InfoOutlinedIcon fontSize="small" />, () => setShowInfo((s) => !s), showInfo)}
        {tool('Full screen (Esc or double-click to exit)', <FullscreenRoundedIcon fontSize="small" />, () => void host.current?.requestFullscreen?.())}
      </Stack>
      {!flat &&
        arrows.map((a) => (
          <Tooltip key={a.key} title={a.label}>
            <IconButton
              aria-label={a.label}
              onClick={a.onClick}
              sx={{
                position: 'absolute',
                left: `${a.left}%`,
                top: `${a.top}%`,
                transform: `translate(-50%,-50%) rotate(${a.rotate}deg)`,
                width: 52,
                height: 52,
                color: '#FFFFFF',
                bgcolor: 'rgba(255,255,255,0.16)',
                border: '2px solid rgba(255,255,255,0.85)',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.32)' },
              }}
            >
              <ArrowUpwardRoundedIcon />
            </IconButton>
          </Tooltip>
        ))}
      {overlay}
      {corner && <Box sx={{ ...glass, position: 'absolute', right: 12, bottom: 12, px: 1.25, py: 0.5, borderRadius: `${TOKENS.radius.md}px`, fontSize: TOKENS.size.caption }}>{corner}</Box>}
    </Box>
  )
}

/** Small toolbar strip under a viewer. */
export function ControlBar({ children }: { children: ReactNode }) {
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={(t) => ({ alignItems: 'center', flexWrap: 'wrap', p: 1, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(themeColors(t.palette.mode).primary, 0.07) })}>
      {children}
    </Stack>
  )
}

export function ToolIcon({ label, onClick, children, disabled }: { label: string; onClick?: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <Tooltip title={label}>
      <span>
        <IconButton aria-label={label} onClick={onClick} disabled={disabled} sx={(t) => toolButtonSx(t)}>
          {children}
        </IconButton>
      </span>
    </Tooltip>
  )
}
