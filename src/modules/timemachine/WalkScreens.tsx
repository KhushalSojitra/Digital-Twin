import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Badge, Box, Button, Checkbox, Collapse, ToggleButton, ToggleButtonGroup, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress, MenuItem, Popover, Slider, Stack, TextField, Tooltip, Typography, alpha } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import VideoFileOutlinedIcon from '@mui/icons-material/VideoFileOutlined'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import PlayCircleOutlineRoundedIcon from '@mui/icons-material/PlayCircleOutlineRounded'
import CloudDoneOutlinedIcon from '@mui/icons-material/CloudDoneOutlined'
import UsbRoundedIcon from '@mui/icons-material/UsbRounded'
import GpsFixedRoundedIcon from '@mui/icons-material/GpsFixedRounded'
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import PublishRoundedIcon from '@mui/icons-material/PublishRounded'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import AddLocationAltOutlinedIcon from '@mui/icons-material/AddLocationAltOutlined'
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded'
import SkipPreviousRoundedIcon from '@mui/icons-material/SkipPreviousRounded'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import NavigationRoundedIcon from '@mui/icons-material/NavigationRounded'
import PauseRoundedIcon from '@mui/icons-material/PauseRounded'
import ThreeDRotationRoundedIcon from '@mui/icons-material/ThreeDRotationRounded'
import MapOutlinedIcon from '@mui/icons-material/MapOutlined'
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined'
import HourglassTopRoundedIcon from '@mui/icons-material/HourglassTopRounded'
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import type { View } from '../earth/panoramaMath'
import { NeutralChip } from '../../components/ui/figma'
import { TOKENS, readable } from '../../theme/graphite'
import { TmCard, TmViewer, useTmSetting, type ViewMenu } from './tmUi'
import DifferenceOutlinedIcon from '@mui/icons-material/DifferenceOutlined'
import InfoTip from '../tickets/InfoTip'
import LockRoundedIcon from '@mui/icons-material/LockRounded'
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded'
import InsightsRoundedIcon from '@mui/icons-material/InsightsRounded'
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { GLASS } from './tmPremise'
import { IconBtn, Titled, Wizard } from './tmWizard'
import { baseName, readDrawings, sheetPicture, sheetsOf, type Sheet } from './drawingFiles'
import { COMPARE_COLOR, MapLegend, WalkMap } from './WalkMap'
import { CalendarPopover, RecordingDatePicker } from './tmCalendar'
import TimelapseRoundedIcon from '@mui/icons-material/TimelapseRounded'
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded'
import ViewSidebarOutlinedIcon from '@mui/icons-material/ViewSidebarOutlined'
import CloudSyncOutlinedIcon from '@mui/icons-material/CloudSyncOutlined'
import HourglassEmptyRoundedIcon from '@mui/icons-material/HourglassEmptyRounded'
import VideoLibraryOutlinedIcon from '@mui/icons-material/VideoLibraryOutlined'
import EventRoundedIcon from '@mui/icons-material/EventRounded'
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined'
import BlockRoundedIcon from '@mui/icons-material/BlockRounded'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded'
import LocationOffOutlinedIcon from '@mui/icons-material/LocationOffOutlined'
import { MeasureTool, PathChevrons, TapOverlay, type Dir } from './walkTools'
import { usePreference } from '../../state/PreferencesContext'
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import LinkRoundedIcon from '@mui/icons-material/LinkRounded'
import { AiButton } from './aiAssistant'
import { MarkWork } from './MarkWork'
import { ShareProof } from './ShareProof'
import { currentVersion, drawingPlace, kindOf } from './projectData'
import { MoreMenu } from './MoreMenu'
import { VersionCompare } from './VersionCompare'
import { spotOf, useTicketPins, useWalkTickets } from './WalkTickets'
import { askConfirm } from '../../components/AskDialog'
import { goTo } from './workNav'
import { STAGE_LABEL, tradeLabel, useWork, workActions } from './workData'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import FolderSpecialOutlinedIcon from '@mui/icons-material/FolderSpecialOutlined'
import { fileUrl } from './localFolder'
import { CropDialog, cropImage, fitOf } from './cropDrawing'
import CropRoundedIcon from '@mui/icons-material/CropRounded'
import { LocalFolderButton, addLocalFiles, pickLocalVideos, canPoll, checkResults, loadResultFile, reloadResult, submitLocalJob, useLocalFolder, useLocalPicture, walkFiles } from './localUi'
import {
  STEPS,
  UNITS_PER_M,
  WALK_CAMERAS,
  atSecond,
  camYaw,
  dateLook,
  matchAt,
  walkSummary,
  cameraName,
  fmtAt,
  fmtSec,
  pictureAt,
  roomAt,
  stepOf,
  walkActions,
  walkPath,
  useWalks,
  calibScale,
  fileState,
  DEFAULT_VIDEO_FOLDER,
  flaggedStretches,
  WALK_COLORS,
  type Calibration,
  type VideoDir,
  type KnownPoint,
  type PathPoint,
  type Walk,
  type WalkStatus,
  type WalkDrawing,
} from './walkData'

const S = TOKENS.status
const SPLIT_H = 'max(380px, calc(100vh - 360px))'
const VIEW_H = 'max(400px, calc(100vh - 272px))'
const REVIEW_H = 'max(380px, calc(100vh - 345px))'

const STATUS: Record<WalkStatus, { label: string; color: string; icon: React.ReactElement }> = {
  queued: { label: 'Waiting', color: TOKENS.data.neutral, icon: <HourglassTopRoundedIcon fontSize="small" /> },
  processing: { label: 'Processing', color: S.info, icon: <HourglassTopRoundedIcon fontSize="small" /> },
  review: { label: 'Needs review', color: S.warning, icon: <FlagOutlinedIcon fontSize="small" /> },
  published: { label: 'Published', color: S.success, icon: <CheckCircleRoundedIcon fontSize="small" /> },
  failed: { label: 'Failed', color: S.danger, icon: <ErrorOutlineRoundedIcon fontSize="small" /> },
}

/* ================================================================== shared: 50/50 split with a draggable splitter */

/** Two equal cards side by side; the split is shared and remembered, so cards keep their size when you change step or tab. */
function SplitPane({ left, right, height }: { left: ReactNode; right: ReactNode; height: string }) {
  const [pct, setPct] = usePreference<number>('tm.walk.splitPct', 50, (v) => typeof v === 'number' && v >= 0 && v <= 100)
  const [minPct] = useTmSetting('walk.splitMin', 10)
  const [maxPct] = useTmSetting('walk.splitMax', 90)
  const host = useRef<HTMLDivElement>(null)
  const drag = (e: React.PointerEvent) => {
    e.preventDefault()
    const move = (ev: PointerEvent) => {
      const r = host.current?.getBoundingClientRect()
      if (r) setPct(Math.min(maxPct, Math.max(minPct, ((ev.clientX - r.left) / r.width) * 100)))
    }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <Box ref={host} sx={{ display: 'flex', height, minHeight: 0, gap: 0 }}>
      <Box sx={(t) => ({ width: `${pct}%`, minWidth: 0, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.7), color: 'text.primary', position: 'relative' })}>{left}</Box>
      <Box role="separator" aria-label="Drag to resize map and video" onPointerDown={drag} sx={{ width: 14, flexShrink: 0, cursor: 'col-resize', display: 'grid', placeItems: 'center', touchAction: 'none', '&:hover > div': { bgcolor: 'primary.main' } }}>
        <Box sx={{ width: 4, height: 48, borderRadius: 2, bgcolor: 'divider' }} />
      </Box>
      <Box sx={(t) => ({ flex: 1, minWidth: 0, position: 'relative', borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.7), color: 'text.primary' })}>{right}</Box>
    </Box>
  )
}

/** Floating glass tool bar laid over a card (Apple-style), so the card keeps its full size. */
function FloatBar({ children, at = 'top' }: { children: ReactNode; at?: 'top' | 'bottom' }) {
  return (
    <Stack direction="row" spacing={0.75} useFlexGap sx={{ ...GLASS, position: 'absolute', left: 10, [at]: 10, zIndex: 3, alignItems: 'center', flexWrap: 'wrap', maxWidth: 'calc(100% - 64px)', p: 0.5, borderRadius: `${TOKENS.radius.pill}px` }}>
      {children}
    </Stack>
  )
}

/** Pill button: icon (+ a short value such as a time); name on hover; optional small remove ✕. */
function MarkBtn({ icon, label, value, active, color, onClick, onDelete }: { icon: ReactNode; label: string; value?: string; active?: boolean; color?: string; onClick?: () => void; onDelete?: () => void }) {
  return (
    <Tooltip title={label}>
      <Stack direction="row" component="button" type="button" aria-label={label} aria-pressed={!!active} onClick={onClick}
        sx={{ alignItems: 'center', gap: 0.5, height: 32, px: 1, border: 0, borderRadius: `${TOKENS.radius.pill}px`, cursor: 'pointer', font: 'inherit', color: active ? '#FFFFFF' : '#FFFFFF', bgcolor: active ? (color ?? 'primary.main') : TOKENS.overlay.control, '&:hover': { bgcolor: active ? (color ?? 'primary.main') : TOKENS.overlay.controlHover }, '& svg': { fontSize: 18 } }}>
        {icon}
        {value && <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium, color: 'inherit' }}>{value}</Typography>}
        {onDelete && (
          <Box component="span" role="button" aria-label={`Remove: ${label}`} onClick={(e) => { e.stopPropagation(); onDelete() }} sx={{ display: 'grid', placeItems: 'center', ml: 0.25, width: 16, height: 16, borderRadius: '50%', bgcolor: TOKENS.overlay.bg, '& svg': { fontSize: 12 } }}>
            <CloseRoundedIcon />
          </Box>
        )}
      </Stack>
    </Tooltip>
  )
}

/** Time bar under the video, with flagged (low-confidence) stretches marked. */
function Scrubber({ t, setT, total, path, marks }: { t: number; setT: (t: number) => void; total: number; path?: PathPoint[]; marks?: { t: number; color: string; label: string }[] }) {
  const low = path?.filter((p) => p.conf < 0.6) ?? []
  return (
    <Box sx={{ position: 'relative', px: 1 }}>
      <Box sx={{ position: 'absolute', left: 8, right: 8, top: 10, height: 8, pointerEvents: 'none' }}>
        {low.map((p) => <Box key={p.i} sx={{ position: 'absolute', left: `${(p.t / total) * 100}%`, width: `${(1 / total) * 100 + 0.2}%`, height: '100%', bgcolor: alpha(S.warning, 0.6) }} />)}
        {marks?.map((m) => <Box key={m.label} title={m.label} sx={{ position: 'absolute', left: `${(m.t / total) * 100}%`, top: -6, width: 4, ml: '-2px', height: 20, borderRadius: 1, bgcolor: m.color }} />)}
      </Box>
      <Slider aria-label="Video time" value={t} min={0} max={total} step={0.5} onChange={(_, v) => setT(v as number)} valueLabelDisplay="auto" valueLabelFormat={fmtSec} />
    </Box>
  )
}

/* ================================================================== Setup: walks = task list */

/** Small icon (+ optional number) whose meaning shows on hover. Replaces text chips. */
export function Meta({ icon, label, value, color }: { icon: ReactNode; label: string; value?: ReactNode; color?: string }) {
  return (
    <Tooltip title={label}>
      <Stack direction="row" spacing={0.5} tabIndex={0} aria-label={label} sx={(t) => ({ alignItems: 'center', height: 26, px: 0.75, borderRadius: `${TOKENS.radius.pill}px`, bgcolor: alpha(color ?? t.palette.text.primary, 0.08), color: color ? readable(color, t.palette.mode) : 'text.secondary', '& svg': { fontSize: 16 } })}>
        {icon}
        {value !== undefined && <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium, color: 'inherit' }}>{value}</Typography>}
      </Stack>
    </Tooltip>
  )
}

type WalkFilter = 'all' | 'todo' | 'processing' | 'review' | 'published'
const inFilter = (w: Walk, f: WalkFilter) => f === 'all' || (f === 'processing' ? w.status === 'queued' || w.status === 'processing' : w.status === f)

/** Status counts as clickable icons: click to show only that kind, click again to show all. */
function StatusFilters({ counts, value, onChange, todo }: { counts: Record<'todo' | 'processing' | 'review' | 'published', number>; value: WalkFilter; onChange: (f: WalkFilter) => void; todo?: boolean }) {
  const items: { k: WalkFilter; icon: ReactNode; label: string; color?: string }[] = [
    ...(todo ? [{ k: 'todo' as const, icon: <VideoFileOutlinedIcon />, label: 'Videos not processed', color: S.info }] : []),
    { k: 'processing', icon: <HourglassTopRoundedIcon />, label: 'Being processed' },
    { k: 'review', icon: <FlagOutlinedIcon />, label: 'Need review', color: S.warning },
    { k: 'published', icon: <CheckCircleRoundedIcon />, label: 'Published', color: S.success },
  ]
  return (
    <Stack direction="row" spacing={0.75}>
      {items.map((it) => {
        const on = value === it.k
        const n = counts[it.k as keyof typeof counts]
        return (
          <Tooltip key={it.k} title={`${it.label}${on ? ' (showing only these: click to show all)' : ': click to show only these'}`}>
            <Stack direction="row" component="button" type="button" aria-pressed={on} aria-label={it.label} onClick={(e) => { e.stopPropagation(); onChange(on ? 'all' : it.k) }}
              sx={(t) => ({ alignItems: 'center', gap: 0.5, height: 28, px: 1, border: 0, cursor: 'pointer', font: 'inherit', borderRadius: `${TOKENS.radius.pill}px`, color: on ? '#FFFFFF' : (it.color ?? 'text.secondary'), bgcolor: on ? (it.color ?? t.palette.text.secondary) : alpha(it.color ?? t.palette.text.primary, 0.1), opacity: n || on ? 1 : 0.45, '& svg': { fontSize: 16 } })}>
              {it.icon}
              <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium, color: 'inherit' }}>{n}</Typography>
            </Stack>
          </Tooltip>
        )
      })}
    </Stack>
  )
}

const countWalks = (ws: Walk[]) => ({ processing: ws.filter((w) => inFilter(w, 'processing')).length, review: ws.filter((w) => w.status === 'review').length, published: ws.filter((w) => w.status === 'published').length })

export type WalkScreen = { kind: 'list' } | { kind: 'new'; files?: string[] } | { kind: 'review'; id: string }
/** `ctl` lets the project page open a new walk from any of its tabs; its own button then replaces the one here. */
export function WalksSetup({ scope, onNewDrawing, title = 'Walks', ctl }: { scope?: string[]; onNewDrawing?: (id: string) => void; title?: string; ctl?: [WalkScreen, (s: WalkScreen) => void] } = {}) {
  const all0 = useWalks()
  // Inside a project: only its drawings, their walks, and videos not yet used.
  const s = scope ? { ...all0, drawings: all0.drawings.filter((d) => scope.includes(d.id)), walks: all0.walks.filter((w) => scope.includes(w.drawingId)) } : all0
  const own = useState<WalkScreen>({ kind: 'list' })
  const [screen, setScreen] = ctl ?? own
  const [filter, setFilter] = useState<WalkFilter>('all')
  const [closed, setClosed] = usePreference<string[]>('tm.walk.closedDrawings', [], (v) => Array.isArray(v))
  useLocalFolder()
  if (screen.kind === 'new') return <NewWalkWizard preset={screen.files} scope={scope} onNewDrawing={onNewDrawing} onDone={() => setScreen({ kind: 'list' })} />
  if (screen.kind === 'review') {
    const w = s.walks.find((x) => x.id === screen.id)
    if (w) return <ReviewWalk walk={w} onDone={() => setScreen({ kind: 'list' })} onReprocess={() => { walkActions.reprocess(w.id); void submitLocalJob(w.id); setScreen({ kind: 'list' }) }} />
  }
  if (ctl) return <ProjectWalks walks={s.walks} drawings={s.drawings} onReview={(id) => setScreen({ kind: 'review', id })} />
  const todoFiles = s.files.filter((f) => !f.walkId)
  const all = { todo: todoFiles.length, ...countWalks(s.walks) }
  // Drawings with walks first (most recent walk first), then drawings without walks.
  const groups = s.drawings
    .map((d) => ({ d, walks: s.walks.filter((w) => w.drawingId === d.id).sort((a, b) => b.at.localeCompare(a.at)) }))
    .filter((g) => g.walks.length > 0)
    .sort((a, b) => b.walks[0].at.localeCompare(a.walks[0].at))
  const toggle = (id: string) => setClosed(closed.includes(id) ? closed.filter((x) => x !== id) : [...closed, id])
  return (
    <TmCard
      title={<Titled title={title} info="Walks grouped by drawing (one drawing = one floor or area). Each group shows its own counts; click a drawing to fold it. The coloured counts filter the list: click one to show only those, click again to show all. A walk is one site visit (one or more videos)." />}
      actions={
        <>
          <StatusFilters todo counts={all} value={filter} onChange={setFilter} />
          <Box sx={{ width: 8 }} />
          <LocalFolderButton />
          <IconBtn label="Reset demo data" onClick={walkActions.reset}><RestartAltRoundedIcon /></IconBtn>
          {!ctl && <Tooltip title="New walk">
            <IconButton aria-label="New walk" onClick={() => setScreen({ kind: 'new' })} sx={(t) => ({ width: 40, height: 40, bgcolor: t.palette.primary.main, color: t.palette.primary.contrastText, '&:hover': { bgcolor: t.palette.primary.dark } })}><AddRoundedIcon /></IconButton>
          </Tooltip>}
        </>
      }
      bodySx={{ p: 1 }}
    >
      {filter === 'todo' ? (
        <Stack spacing={0.5}>
          {todoFiles.length === 0 && <Typography color="textSecondary" sx={{ p: 2 }}>—</Typography>}
          {todoFiles.map((f) => (
            <Stack key={f.id} direction="row" spacing={1.5} sx={(t) => ({ alignItems: 'center', p: 1.25, minHeight: 56, borderRadius: `${TOKENS.radius.md}px`, '&:hover': { bgcolor: alpha(t.palette.primary.main, 0.04) } })}>
              <Box sx={{ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: alpha(S.info, 0.15), color: S.info }}><VideoFileOutlinedIcon fontSize="small" /></Box>
              <Typography variant="body2" noWrap sx={{ fontFamily: 'monospace', flex: '1 1 240px', minWidth: 0 }}>{f.name}</Typography>
              <Meta icon={<VideocamOutlinedIcon />} label="Camera" value={f.serial ? cameraName(f.serial) : '—'} />
              <Meta icon={<EventRoundedIcon />} label="Recorded" value={f.at ? fmtAt(f.at) : 'Date-time missing'} color={f.at ? undefined : S.warning} />
              <Meta icon={<TimerOutlinedIcon />} label="Length" value={fmtSec(f.seconds)} />
              <IconBtn label="Start a new walk with this video" onClick={() => setScreen({ kind: 'new', files: [f.id] })}><AddRoundedIcon /></IconBtn>
            </Stack>
          ))}
        </Stack>
      ) : (
        <Stack spacing={1}>
          {groups.length === 0 && <Typography color="textSecondary" sx={{ p: 2 }}>{ctl ? 'No walks yet. Press Add walk.' : 'No walks yet. Press +.'}</Typography>}
          {groups.map(({ d, walks }) => {
            const open = !closed.includes(d.id)
            const shown = walks.filter((w) => inFilter(w, filter))
            const nVideos = walks.reduce((n, w) => n + w.files.length, 0)
            if (filter !== 'all' && shown.length === 0) return null
            return (
              <Box key={d.id} sx={(t) => ({ borderRadius: `${TOKENS.radius.lg}px`, border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.5), overflow: 'hidden' })}>
                <Stack direction="row" spacing={1.25} role="button" tabIndex={0} aria-expanded={open} onClick={() => toggle(d.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(d.id) } }}
                  sx={(t) => ({ alignItems: 'center', px: 1.25, minHeight: 52, cursor: 'pointer', '&:hover': { bgcolor: alpha(t.palette.primary.main, 0.04) } })}>
                  <ExpandMoreRoundedIcon sx={{ transition: 'transform 160ms', transform: open ? 'none' : 'rotate(-90deg)', color: 'text.secondary' }} />
                  <Box sx={(t) => ({ width: 32, height: 32, borderRadius: `${TOKENS.radius.md}px`, display: 'grid', placeItems: 'center', bgcolor: alpha(t.palette.primary.main, 0.1), color: 'primary.main' })}><PictureAsPdfOutlinedIcon fontSize="small" /></Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: TOKENS.weight.medium, flex: 1, minWidth: 0 }} noWrap>{d.name}</Typography>
                  <Meta icon={<DirectionsWalkRoundedIcon />} label={`${walks.length} walk${walks.length > 1 ? 's' : ''}`} value={walks.length} />
                  <Meta icon={<VideoLibraryOutlinedIcon />} label={`${nVideos} video${nVideos > 1 ? 's' : ''}`} value={nVideos} />
                  <StatusFilters counts={{ todo: 0, ...countWalks(walks) }} value={filter} onChange={setFilter} />
                </Stack>
                <Collapse in={open}>
                  <Box sx={{ borderTop: 1, borderColor: 'divider', p: 0.5 }}>
                    {shown.map((w) => <WalkRow key={w.id} w={w} onReview={() => setScreen({ kind: 'review', id: w.id })} />)}
                  </Box>
                </Collapse>
              </Box>
            )
          })}
        </Stack>
      )}
    </TmCard>
  )
}

const STATUS_TEXT: { k: WalkFilter; label: string }[] = [{ k: 'all', label: 'All' }, { k: 'review', label: 'Needs review' }, { k: 'processing', label: 'Processing' }, { k: 'published', label: 'Published' }]

/** Walks of one project: one card per floor, newest walk first. Every version of a floor's drawing is in the same card. */
function ProjectWalks({ walks, drawings, onReview }: { walks: Walk[]; drawings: WalkDrawing[]; onReview: (id: string) => void }) {
  const [filter, setFilter] = useState<WalkFilter>('all')
  const count = (k: WalkFilter) => walks.filter((w) => inFilter(w, k)).length
  const floors = new Map<string, { name: string; many: boolean; walks: Walk[] }>()
  for (const w of [...walks].sort((a, b) => b.at.localeCompare(a.at))) {
    const at = drawingPlace(w.drawingId)
    const id = at?.level.id ?? w.drawingId
    const f = floors.get(id) ?? { name: at ? `${at.project.buildings.length > 1 ? `${at.building.name} · ` : ''}${at.level.name}` : `${drawings.find((d) => d.id === w.drawingId)?.name ?? 'Drawing'} · not on a floor yet`, many: (at?.level.versions.length ?? 0) > 1, walks: [] }
    f.walks.push(w)
    floors.set(id, f)
  }
  const cards = [...floors.entries()].map(([id, f]) => ({ id, ...f, walks: f.walks.filter((w) => inFilter(w, filter)) })).filter((f) => f.walks.length)
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        {STATUS_TEXT.map((x) => <Chip key={x.k} label={`${x.label} · ${count(x.k)}`} aria-pressed={filter === x.k} onClick={() => setFilter(x.k)} color={filter === x.k ? 'primary' : 'default'} variant={filter === x.k ? 'filled' : 'outlined'} />)}
        <Box sx={{ flex: 1 }} />
        <LocalFolderButton />
        <IconBtn label="Reset demo data" onClick={async () => { if (await askConfirm('Reset demo data?', 'All walks go back to the demo walks, in every project.', 'Reset')) walkActions.reset() }}><RestartAltRoundedIcon /></IconBtn>
      </Stack>
      {cards.map((f) => (
        <TmCard key={f.id} title={f.name} actions={<Typography variant="body2" color="textSecondary">{f.walks.length} walk{f.walks.length === 1 ? '' : 's'}</Typography>} bodySx={{ p: 0.5, gap: 0 }}>
          {f.walks.map((w) => <WalkRow key={w.id} w={w} onReview={() => onReview(w.id)} version={f.many ? drawingPlace(w.drawingId)?.version.version : undefined} full />)}
        </TmCard>
      ))}
      {!cards.length && <Typography color="textSecondary" sx={{ py: 6, textAlign: 'center' }}>{walks.length ? 'No walks with this status.' : 'No walks yet. Press Add walk to add the first one.'}</Typography>}
    </Stack>
  )
}

/** One walk inside its drawing group: status, date, camera, badges, actions. */
function WalkRow({ w, onReview, version, full }: { w: Walk; onReview: () => void; version?: number; /** Named buttons, as on the project page. */ full?: boolean }) {
  const s = useWalks()
  const busy = w.status === 'processing' || w.status === 'queued'
  // Known points changed after processing: the status itself becomes "submit for processing".
  const st = w.edited && !busy ? { label: 'Known points changed: submit for processing (open review)', color: S.warning, icon: <CloudSyncOutlinedIcon /> } : STATUS[w.status]
  const files = s.files.filter((f) => w.files.includes(f.id))
  const low = busy ? 0 : walkPath(w).filter((p) => p.conf < 0.6).length
  const n = w.pins.length + (w.known?.length ?? 0) + (w.start ? 1 : 0)
  return (
    <Stack direction="row" spacing={1.5} sx={(t) => ({ alignItems: 'center', px: 1, py: 0.75, minHeight: 56, borderRadius: `${TOKENS.radius.md}px`, '&:hover': { bgcolor: alpha(t.palette.primary.main, 0.04) } })}>
      <Tooltip title={st.label}><Box aria-label={st.label} sx={{ width: 34, height: 34, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: alpha(st.color, 0.15), color: st.color, flexShrink: 0, '& svg': { fontSize: 18 } }}>{st.icon}</Box></Tooltip>
      <Box sx={{ width: 170, flexShrink: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{fmtAt(w.at)}</Typography>
        {full && <Typography variant="caption" sx={{ color: (t) => (st.color === TOKENS.data.neutral ? 'text.secondary' : readable(st.color, t.palette.mode)) }}>{w.edited && !busy ? 'Submit for processing' : st.label}</Typography>}
      </Box>
      {version !== undefined && <Chip size="small" variant="outlined" label={`Drawing v${version}`} sx={{ height: 24 }} />}
      <Meta icon={<VideocamOutlinedIcon />} label="Camera" value={cameraName(files[0]?.serial ?? '')} />
      {w.local && <Meta icon={<FolderSpecialOutlinedIcon />} label={`Real video${w.notes ? ` · ${w.notes}` : ''}${w.loadedAt ? ` · result loaded ${w.loadedAt}` : ''}`} value={w.notes?.split(':')[0]} color={S.success} />}
      {(w.photos?.length ?? 0) > 0 && <Meta icon={<PhotoCameraOutlinedIcon />} label={`${w.photos!.length} still photo${w.photos!.length > 1 ? 's' : ''}`} value={w.photos!.length} />}
      {files.length > 1 && <Meta icon={<VideoLibraryOutlinedIcon />} label={`${files.length} videos joined`} value={files.length} />}
      <Box sx={{ flex: 1, minWidth: 120 }}>
        {busy ? (
          <Tooltip title={w.local ? `Job written to jobs/${w.id}.json in your folder. Waiting for results/${w.id}/result.json (checked every 5 s).` : w.status === 'queued' ? 'Waiting for the processing server' : `${stepOf(w.progress).label} · ${w.progress}%`}>
            <LinearProgress variant={w.status === 'queued' || w.local ? 'indeterminate' : 'determinate'} value={w.progress} sx={{ height: 6, borderRadius: 3 }} />
          </Tooltip>
        ) : (
          <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {low > 0 && <Meta icon={<FlagOutlinedIcon />} label={`${low} s unsure: needs review`} value={`${low}s`} color={S.warning} />}
            {n > 0 && <Meta icon={<PlaceOutlinedIcon />} label={`${n} known point${n > 1 ? 's' : ''}`} value={n} color={S.info} />}
            {w.calib && <Meta icon={<StraightenRoundedIcon />} label={`Calibrated: A–B = ${w.calib.metres.toFixed(2)} m`} />}
            {files.some((f) => f.gps) && <Meta icon={<GpsFixedRoundedIcon />} label="GPS used" />}
          </Stack>
        )}
      </Box>
      <Stack direction="row" spacing={0.5}>
        {w.local && busy && (canPoll()
          ? <IconBtn label="Look for the result now" onClick={() => void checkResults()}><RestartAltRoundedIcon /></IconBtn>
          : <IconBtn label="Load the result (results/<walk>/result.json)" onClick={() => loadResultFile(w.id)}><RestartAltRoundedIcon /></IconBtn>)}
        {w.local && !busy && <IconBtn label={`Result loaded${w.loadedAt ? ` at ${w.loadedAt}` : ''}${w.notes ? ` (${w.notes.split(':')[0]})` : ''}. Click only to load a newer result.json`} onClick={() => void reloadResult(w.id)}><UploadFileRoundedIcon /></IconBtn>}
        {full && w.status === 'review' && <Button size="small" variant="contained" startIcon={<RateReviewOutlinedIcon />} onClick={onReview}>Review</Button>}
        {full && w.status === 'published' && <Button size="small" variant="outlined" startIcon={<DirectionsWalkRoundedIcon />} onClick={() => goTo({ tab: 'walkthrough', walk: { id: w.id }, fromSetup: true })}>Walk through</Button>}
        {!full && (w.status === 'review' || w.status === 'published') && <IconBtn label={w.status === 'review' ? 'Review and publish' : 'Open review'} onClick={onReview}><RateReviewOutlinedIcon /></IconBtn>}
        <MoreMenu label="Walk options" items={[
          ...(full && w.status === 'published' ? [{ label: 'Open review', icon: <RateReviewOutlinedIcon />, onClick: onReview }] : []),
          { label: 'Delete walk', icon: <DeleteOutlineRoundedIcon />, danger: true, onClick: async () => { if (await askConfirm('Delete this walk?', `The walk of ${fmtAt(w.at)} is removed.${w.status === 'published' ? ' Work already marked on it stays in the record.' : ' Work marked on it in review is removed too.'}`, 'Delete walk')) { if (w.status !== 'published') workActions.removeWalkMarks(w.id); walkActions.remove(w.id) } } },
        ]} />
      </Stack>
    </Stack>
  )
}

/* ================================================================== New walk: drawing → videos → known points → calibration → process */

type MarkMode = 'start' | 'dir' | 'end' | 'known'
const CAL_COLOR = TOKENS.data.calibration

function NewWalkWizard({ onDone, preset, scope, onNewDrawing }: { onDone: () => void; preset?: string[]; scope?: string[]; onNewDrawing?: (id: string) => void }) {
  const all0 = useWalks()
  const s = scope ? { ...all0, drawings: all0.drawings.filter((d) => scope.includes(d.id)) } : all0
  // Walks go on the latest floor plan of a level; older versions and other types stay in the list, below.
  const latest = (id: string) => { const x = drawingPlace(id); return !!x && kindOf(x.version) === 'Floor plan' && currentVersion(x.level) === x.version }
  const [drawingId, setDrawingId] = useState((s.drawings.find((d) => latest(d.id)) ?? s.drawings[0])?.id ?? '')
  const [picked, setPicked] = useState<string[]>(preset ?? [])
  const [uploading, setUploading] = useState(false)
  const [t, setT] = useState(0)
  const [mode, setMode] = useState<MarkMode>('start')
  const [start, setStart] = useState<KnownPoint | null>(null)
  const [end, setEnd] = useState<KnownPoint | null>(null)
  const [known, setKnown] = useState<KnownPoint[]>([])
  const [view, setView] = useState<View>({ yaw: 0, pitch: -5, fov: 75 })
  // Calibration: two corners in the video (A, B) and the same two on the drawing.
  const [calT, setCalT] = useState(0)
  const [calView, setCalView] = useState<View>({ yaw: 0, pitch: -25, fov: 80 })
  const [vA, setVA] = useState<VideoDir | null>(null)
  const [vB, setVB] = useState<VideoDir | null>(null)
  const [dA, setDA] = useState<{ x: number; y: number } | null>(null)
  const [dB, setDB] = useState<{ x: number; y: number } | null>(null)
  const [metres, setMetres] = useState('')
  const [skipCal, setSkipCal] = useState(false)
  const drawRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLInputElement>(null)
  const drawing = s.drawings.find((d) => d.id === drawingId) ?? s.drawings[0]
  // Every drawing already in the system, most recently walked first; new uploads (no walks yet) on top.
  const drawingsByUse = s.drawings
    .map((d) => { const ws = s.walks.filter((w) => w.drawingId === d.id); return { d, n: ws.length, last: ws.map((w) => w.at).sort().at(-1) } })
    .sort((a, b) => (a.n === 0 ? -1 : b.n === 0 ? 1 : (b.last ?? '').localeCompare(a.last ?? '')))
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>(preset?.some((id) => s.files.find((f) => f.id === id)?.walkId) ? 'all' : 'todo')
  const [folderOpen, setFolderOpen] = useState(false)
  const states = s.files.map((f) => ({ f, st: fileState(f, s.walks) }))
  const counts = { todo: states.filter((x) => !x.st.done).length, done: states.filter((x) => x.st.done).length }
  const listed = states.filter(({ st }) => filter === 'all' || (filter === 'done' ? st.done : !st.done))
  const chosen = s.files.filter((f) => picked.includes(f.id)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
  const total = chosen.reduce((n, f) => n + f.seconds, 0) || 1
  const videoOk = chosen.length > 0 && chosen.every((f) => f.at && f.serial)
  // Where each video starts on the joined timeline (Sir, video 01: every video has its own known point).
  const bounds = chosen.reduce<{ f: (typeof chosen)[number]; from: number; to: number }[]>((acc, f) => [...acc, { f, from: acc.at(-1)?.to ?? 0, to: (acc.at(-1)?.to ?? 0) + f.seconds }], [])
  const marks = [...(start ? [start] : []), ...(end ? [end] : []), ...known]
  const missing = bounds.filter((b) => !marks.some((m) => m.t >= b.from && m.t <= b.to))
  const frame = atSecond(t)
  const livePic = useLocalPicture(chosen, t)
  // Real 360 frames: start looking at the frame's centre (yaw 180), not behind the camera.
  const chosenLocal = chosen.length > 0 && chosen.every((f) => f.local)
  useEffect(() => { if (chosenLocal) setView((v) => ({ ...v, yaw: 180 })) }, [chosenLocal])
  const place = (x: number, y: number) => {
    const p = { t: Math.round(t), x, y }
    if (mode === 'dir' && start) { setStart({ ...start, heading: Math.round(((Math.atan2(x - start.x, -(y - start.y)) * 180) / Math.PI + 360) % 360) }); return }
    if (mode === 'start') { setStart(p); setMode('dir') } else if (mode === 'end') { setEnd(p); setMode('known') } else setKnown((k) => [...k.filter((q) => Math.abs(q.t - p.t) > 2), p].sort((a, b) => a.t - b.t))
  }
  // Calibration distance: from the drawing's scale when the drawing has one (vector drawing), else typed in.
  const hasScale = !drawing.src
  const m = Number(metres)
  const [camH] = useTmSetting('walk.cameraHeightM', 1.7)
  // Sanity check (Calibration page, step 5): video A–B and drawing A–B must roughly agree.
  const calFactor = vA && vB && m > 0.2 ? calibScale({ video: [vA, vB], drawing: [{ x: 0, y: 0 }, { x: 0, y: 0 }], metres: m }, camH) : 1
  const calMismatch = calFactor > 1.35 || calFactor < 0.75
  const calOk = !!(vA && vB && dA && dB && m > 0.2) && !calMismatch
  const calib: Calibration | undefined = calOk && !skipCal ? { video: [vA!, vB!], drawing: [dA!, dB!], metres: m } : undefined
  const calFrame = atSecond(calT)
  const liveCal = useLocalPicture(chosen, calT)
  // Any two points may be used (floor or above). Points above the floor are solved in 3D when measurement is built (MVP-3).
  const tapVideo = (d: Dir) => {
    const p = { t: Math.round(calT), ...d }
    if (!vA || (vA && vB)) { setVA(p); setVB(null) } else setVB(p)
  }
  const dragVideo = (k: number, d: Dir) => { const p = { t: Math.round(calT), ...d }; if (k === 0) setVA(p); else setVB(p) }
  const dragDrawing = (label: string, x: number, y: number) => {
    const A = label === 'A' ? { x, y } : dA
    const B = label === 'B' ? { x, y } : dB
    if (label === 'A') setDA({ x, y }); else setDB({ x, y })
    if (hasScale && A && B) setMetres((Math.hypot(A.x - B.x, A.y - B.y) / UNITS_PER_M).toFixed(2))
  }
  const tapDrawing = (x: number, y: number) => {
    if (!dA || (dA && dB)) { setDA({ x, y }); setDB(null); return }
    setDB({ x, y })
    if (hasScale) setMetres((Math.hypot(dA.x - x, dA.y - y) / UNITS_PER_M).toFixed(2))
  }
  const uploadDrawing = async (f: File) => {
    setUploading(true)
    try {
      // Every page and plan of the file becomes a drawing in the list; the first is selected.
      const sheets: Sheet[] = []
      await readDrawings([f], (x) => sheets.push(...sheetsOf(x).filter((y) => y.plan)), () => undefined)
      const ids: string[] = []
      for (const x of sheets) { const id = await walkActions.saveDrawing(x.title ?? (x.page > 1 ? `${baseName(f)}, page ${x.page}` : baseName(f)), await sheetPicture(x)); onNewDrawing?.(id); ids.push(id) }
      if (ids[0]) setDrawingId(ids[0])
      if (ids.length === 1 && !sheets[0].box) setCropId(ids[0])
    } finally { setUploading(false) }
  }
  // Crop (Khushal 21 Dec): offered right after upload, and any time from the toolbar. Walks on the drawing move with it.
  const [cropId, setCropId] = useState<string | null>(null)
  const cropSrc = cropId ? s.drawings.find((d) => d.id === cropId)?.src ?? null : null
  const applyCrop = async (r: { x: number; y: number; w: number; h: number }, size: { w: number; h: number }) => {
    const id = cropId!
    const out = await cropImage(cropSrc!, r)
    const a = fitOf(size.w, size.h), b = fitOf(r.w, r.h)
    walkActions.cropDrawing(id, out, (x, y) => ({ x: Math.round(((x - a.ox) / a.s - r.x) * b.s + b.ox), y: Math.round(((y - a.oy) / a.s - r.y) * b.s + b.oy) }))
    setCropId(null)
  }
  return (
    <Wizard
      title="New walk"
      onCancel={onDone}
      finishLabel="Start processing"
      onFinish={() => { const id = walkActions.createWalk(drawing.id, chosen.map((f) => f.id), { start: start ?? undefined, end: end ?? undefined, known }, calib); void submitLocalJob(id); onDone() }}
      steps={[
        {
          label: 'Drawing',
          icon: <PictureAsPdfOutlinedIcon />,
          info: 'Pick the drawing (plan) of the floor or area that was walked, or upload one (PDF, PNG, JPG).',
          ready: !!drawing,
          hint: 'Pick or upload a drawing',
          content: (
            <SplitPane
              height={SPLIT_H}
              left={drawing && <WalkMap drawing={drawing} />}
              right={
                <Stack spacing={1} sx={{ p: 1.5, height: '100%', overflow: 'auto' }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
                    <Meta icon={<PictureAsPdfOutlinedIcon />} label={`${s.drawings.length} drawing${s.drawings.length > 1 ? 's' : ''}`} value={s.drawings.length} />
                    <Box sx={{ flex: 1 }} />
                    <IconBtn label={drawing?.src ? 'Crop this drawing (walks on it move with it)' : 'Only uploaded drawings can be cropped'} disabled={!drawing?.src} onClick={() => drawing && setCropId(drawing.id)}><CropRoundedIcon /></IconBtn>
                    <IconBtn label={uploading ? 'Reading the file…' : 'Upload a drawing (PDF, PNG, JPG)'} disabled={uploading} onClick={() => drawRef.current?.click()}>{uploading ? <HourglassTopRoundedIcon /> : <UploadFileRoundedIcon />}</IconBtn>
                  </Stack>
                  {[...drawingsByUse].sort((x, y) => Number(latest(y.d.id)) - Number(latest(x.d.id))).map(({ d, n, last }) => {
                    const on = drawing?.id === d.id
                    const at = drawingPlace(d.id)
                    const old = !!at && kindOf(at.version) === 'Floor plan' && !latest(d.id)
                    return (
                      <Stack key={d.id} direction="row" component="button" type="button" aria-pressed={on} onClick={() => setDrawingId(d.id)} spacing={1.5}
                        sx={(t) => ({ flexShrink: 0, alignItems: 'center', p: 1.25, minHeight: 60, textAlign: 'left', font: 'inherit', color: 'text.primary', cursor: 'pointer', borderRadius: `${TOKENS.radius.lg}px`, border: `2px solid ${on ? t.palette.primary.main : 'transparent'}`, bgcolor: on ? alpha(t.palette.primary.main, 0.08) : alpha(t.palette.text.primary, 0.04), '&:hover': { borderColor: t.palette.primary.main } })}>
                        <Box sx={(t) => ({ width: 36, height: 36, borderRadius: `${TOKENS.radius.md}px`, display: 'grid', placeItems: 'center', bgcolor: on ? t.palette.primary.main : alpha(t.palette.primary.main, 0.1), color: on ? 'primary.contrastText' : 'primary.main' })}><PictureAsPdfOutlinedIcon fontSize="small" /></Box>
                        <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium, flex: 1, minWidth: 0 }}>{at?.label ?? d.name}{old && <Box component="span" sx={{ color: 'text.secondary' }}> · older version</Box>}<Typography component="span" variant="caption" color="textSecondary" noWrap sx={{ display: 'block' }}>{at ? d.name : scope ? 'Not placed on a level yet' : ''}</Typography></Typography>
                        <Meta icon={<DirectionsWalkRoundedIcon />} label={n ? `${n} walk${n > 1 ? 's' : ''} · last ${fmtAt(last!).split(',')[0]}` : 'No walks yet'} value={n} />
                      </Stack>
                    )
                  })}
                  <input ref={drawRef} hidden type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadDrawing(f); e.target.value = '' }} />
                  <CropDialog src={cropSrc} onCancel={() => setCropId(null)} onCrop={(r, size) => void applyCrop(r, size)} />
                </Stack>
              }
            />
          ),
        },
        {
          label: 'Videos',
          icon: <VideoFileOutlinedIcon />,
          info: 'Pick the video(s) of this walk from the video folder, or upload one (it is copied into the folder). Several videos of one walk are joined in time order. Camera and date-time come from each file and can be corrected; compare and time-lapse depend on them. The gear sets the folder.',
          ready: videoOk,
          hint: chosen.length ? 'Fill the missing date-time / camera' : 'Pick at least one video',
          content: (
            <SplitPane
              height={SPLIT_H}
              left={<WalkMap drawing={drawing} />}
              right={
            <Stack spacing={1} sx={{ p: 1.5, height: '100%', overflow: 'auto' }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <ToggleButtonGroup exclusive size="small" sx={{ '& .MuiToggleButton-root': { px: 1.5 }, '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16, px: 0.5, top: -2, right: -6 } }} value={filter} onChange={(_, v) => v && setFilter(v)} aria-label="Show videos">
                  <ToggleButton value="todo" aria-label="Not processed"><Tooltip title="Not processed"><Badge badgeContent={counts.todo} color="info"><HourglassEmptyRoundedIcon fontSize="small" /></Badge></Tooltip></ToggleButton>
                  <ToggleButton value="done" aria-label="Processed"><Tooltip title="Processed"><Badge badgeContent={counts.done} color="success"><CheckCircleRoundedIcon fontSize="small" /></Badge></Tooltip></ToggleButton>
                  <ToggleButton value="all" aria-label="All videos"><Tooltip title="All videos"><Badge badgeContent={s.files.length} color="default"><VideoLibraryOutlinedIcon fontSize="small" /></Badge></Tooltip></ToggleButton>
                </ToggleButtonGroup>
                <Box sx={{ flex: 1 }} />
                <IconBtn label="Add videos and photos from this computer (read here, nothing is uploaded; MP4 shows in the app)" onClick={() => void pickLocalVideos(() => videoRef.current?.click()).then((ids) => { if (ids.length) { setPicked((p) => [...new Set([...p, ...ids.filter((id) => /\.(mp4|mov)$/i.test(id))])]); setFilter('todo') } })}><UploadFileRoundedIcon /></IconBtn>
                <input ref={videoRef} hidden multiple type="file" accept=".insv,.mp4,.mov,.insp,.jpg,.jpeg,video/*,image/jpeg" onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ''; if (fs.length) void addLocalFiles(fs).then((ids) => { setPicked((p) => [...new Set([...p, ...ids.filter((id) => /\.(mp4|mov)$/i.test(id))])]); setFilter('todo') }) }} />
                <IconBtn label="Video folder settings" onClick={() => setFolderOpen(true)}><SettingsOutlinedIcon /></IconBtn>
                <VideoFolderDialog key={String(folderOpen)} open={folderOpen} onClose={() => setFolderOpen(false)} />
              </Stack>
              {listed.length === 0 && <Typography color="textSecondary" sx={{ p: 2, textAlign: 'center' }}>—</Typography>}
              {listed.map(({ f, st }) => {
                const on = picked.includes(f.id)
                const oldWalk = f.walkId ? s.walks.find((w) => w.id === f.walkId) : undefined
                const oldDrawing = oldWalk ? s.drawings.find((d) => d.id === oldWalk.drawingId) : undefined
                return (
                  <Box key={f.id} sx={(th) => ({ flexShrink: 0, display: 'grid', gridTemplateColumns: 'auto 1fr auto', columnGap: 1, rowGap: 0.5, alignItems: 'center', p: 1, borderRadius: `${TOKENS.radius.md}px`, border: 2, borderColor: on ? th.palette.primary.main : th.palette.divider, bgcolor: on ? alpha(th.palette.primary.main, 0.05) : 'transparent' })}>
                    <Checkbox checked={on} onChange={() => setPicked((p) => (on ? p.filter((x) => x !== f.id) : [...p, f.id]))} slotProps={{ input: { 'aria-label': `Use ${f.name}` } }} sx={{ gridRow: 'span 2' }} />
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
                      <Tooltip title={f.name}><Typography variant="body2" noWrap sx={{ fontFamily: 'monospace', minWidth: 0 }}>{f.name}</Typography></Tooltip>
                      <Meta icon={st.done ? <CheckCircleRoundedIcon /> : st.label === 'Processing' ? <HourglassTopRoundedIcon /> : <HourglassEmptyRoundedIcon />} label={oldWalk ? `${st.label} on ${oldDrawing?.name ?? '—'}${on ? ': it will move to this new walk' : ''}` : st.label} color={st.done ? (on ? S.warning : S.success) : st.label === 'Processing' ? S.info : undefined} />
                    </Stack>
                    <TextField select size="small" value={f.serial} onChange={(e) => walkActions.updateFile(f.id, { serial: e.target.value })} sx={{ width: 196 }} error={on && !f.serial} slotProps={{ htmlInput: { 'aria-label': 'Camera' } }}>
                      {Object.entries(WALK_CAMERAS).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                      {f.serial && !WALK_CAMERAS[f.serial] && <MenuItem value={f.serial}>{cameraName(f.serial)}</MenuItem>}
                    </TextField>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                      <Tooltip title={f.source === 'automatic' ? 'Automatic upload' : 'Manual transfer'}>{f.source === 'automatic' ? <CloudDoneOutlinedIcon fontSize="small" color="action" /> : <UsbRoundedIcon fontSize="small" color="action" />}</Tooltip>
                      <Meta icon={<TimerOutlinedIcon />} label={`Length ${fmtSec(f.seconds)} · ${(f.sizeMB / 1000).toFixed(1)} GB`} value={fmtSec(f.seconds)} />
                      {f.gps && <Tooltip title="Has GPS"><GpsFixedRoundedIcon fontSize="small" color="action" /></Tooltip>}
                    </Stack>
                    <Tooltip title={f.at ? 'Recording date-time (from the file; you can correct it)' : 'Date-time missing: camera clock was not set. Enter it.'}>
                      <TextField type="datetime-local" size="small" value={f.at ?? ''} error={!f.at} onChange={(e) => walkActions.updateFile(f.id, { at: e.target.value || null })} slotProps={{ htmlInput: { 'aria-label': 'Date-time' } }} sx={{ width: 196, '& input': { fontSize: 13 } }} />
                    </Tooltip>
                  </Box>
                )
              })}
            </Stack>
              }
            />
          ),
        },
        {
          label: 'Known points',
          icon: <PlaceOutlinedIcon />,
          info: "Tell the system where the walker was at one or more moments. After the start, you can click once more to show which way the walker set off (optional). If you know where the walk started, mark the start. If you don't, play the video until you recognise a place (a door, a corner, a numbered marker) and mark that moment instead. At least one point in every video. More points = more accurate path.",
          ready: marks.length > 0 && missing.length === 0,
          hint: marks.length ? `Add a point in ${missing.map((b) => `video ${bounds.indexOf(b) + 1}`).join(', ')}` : 'Mark at least one point',
          content: (
            <Stack spacing={1}>
              <SplitPane
                height={SPLIT_H}
                left={
                  <>
                    <FloatBar>
                      <MarkBtn icon={<PlaceOutlinedIcon />} label={start ? `Start at ${fmtSec(start.t)}: click to move it` : 'Start (if known): click where the walk started'} value={start ? fmtSec(start.t) : undefined} active={mode === 'start'} color={S.success} onClick={() => { setMode('start'); setT(start?.t ?? 0) }} onDelete={start ? () => setStart(null) : undefined} />
                      {start && <MarkBtn icon={<NavigationRoundedIcon sx={{ transform: `rotate(${start.heading ?? 0}deg)` }} />} label={start.heading !== undefined ? 'Walking direction at the start: click to change' : 'Walking direction (optional): click which way the walker set off'} active={mode === 'dir'} color={S.success} onClick={() => setMode('dir')} onDelete={start.heading !== undefined ? () => setStart({ t: start.t, x: start.x, y: start.y }) : undefined} />}
                      <MarkBtn icon={<FlagOutlinedIcon />} label={end ? `End at ${fmtSec(end.t)}: click to move it` : 'End (if known)'} value={end ? fmtSec(end.t) : undefined} active={mode === 'end'} color={S.danger} onClick={() => { setMode('end'); setT(end?.t ?? total) }} onDelete={end ? () => setEnd(null) : undefined} />
                      <MarkBtn icon={<AddLocationAltOutlinedIcon />} label="Known point: move the video to a place you recognise, then click it on the drawing" active={mode === 'known'} color={S.info} onClick={() => setMode('known')} />
                      {known.map((p) => <MarkBtn key={p.t} icon={<PlaceOutlinedIcon />} label={`Known point at ${fmtSec(p.t)}: go there`} value={fmtSec(p.t)} onClick={() => setT(p.t)} onDelete={() => setKnown((k) => k.filter((q) => q.t !== p.t))} />)}
                    </FloatBar>
                    <WalkMap drawing={drawing} start={start ?? undefined} startHeading={start?.heading} onStartHeadingChange={start ? (deg) => { setStart({ ...start, heading: deg }); setMode('dir') } : undefined} end={end ?? undefined} pins={known} onMapClick={place} />
                  </>
                }
                right={<TmViewer snapshot={false} src={livePic ?? pictureAt(frame.x, frame.y)} view={view} onViewChange={setView} height={SPLIT_H} fadeKey={livePic ?? pictureAt(frame.x, frame.y)} info={<><strong>Video {(bounds.findIndex((b) => t <= b.to) + 1) || 1}</strong> · {fmtSec(t)} / {fmtSec(total)}</>} />}
              />
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <IconBtn label="Go to the first second" onClick={() => setT(0)}><SkipPreviousRoundedIcon /></IconBtn>
                <Box sx={{ flex: 1 }}>
                  <Scrubber t={t} setT={setT} total={total} marks={[
                    ...bounds.slice(1).map((b, n) => ({ t: b.from, color: TOKENS.data.neutral, label: `Video ${n + 2} starts` })),
                    ...(start ? [{ t: start.t, color: S.success, label: 'Start' }] : []),
                    ...(end ? [{ t: end.t, color: S.danger, label: 'End' }] : []),
                    ...known.map((p) => ({ t: p.t, color: S.info, label: `Known point ${fmtSec(p.t)}` })),
                  ]} />
                </Box>
                <IconBtn label="Go to the last second" onClick={() => setT(total)}><SkipNextRoundedIcon /></IconBtn>
              </Stack>
            </Stack>
          ),
        },
        {
          label: 'Calibration',
          icon: <StraightenRoundedIcon />,
          info: "Pick two clear points visible in the video, a few metres apart: floor corners, door frame tops or wall edges all work. Click them in the video as A and B, then the same two on the drawing. The distance comes from the drawing's dimensions and can be corrected. It sets the scale for the path and, later, for measuring (heights included, MVP-3). The size check runs when both points are floor corners. Moving the video clears the video corners.",
          ready: skipCal || calOk,
          hint: calMismatch && dA && dB ? 'A–B in the video and on the drawing don\'t match' : 'Mark A and B in the video and on the drawing, or skip',
          content: (
            <Stack spacing={1}>
              <SplitPane
                height={SPLIT_H}
                left={
                  <>
                    <FloatBar>
                      <MarkBtn icon={<PictureAsPdfOutlinedIcon />} label={dA && dB ? 'Drawing: A and B marked. Drag A or B to correct, or click to start again' : dA ? 'Drawing: click corner B' : 'Drawing: click corner A'} value={dA && dB ? 'A·B' : dA ? 'B' : 'A'} active={!!(dA && dB)} color={S.success} />
                      <Tooltip title={hasScale ? 'Real distance A–B, from the drawing (you can correct it)' : 'Real distance A–B: type it from the drawing dimensions'}>
                        <TextField size="small" value={metres} onChange={(e) => setMetres(e.target.value)} disabled={skipCal} placeholder="A–B" slotProps={{ htmlInput: { 'aria-label': 'Real distance A–B in metres' }, input: { endAdornment: <Typography variant="caption" sx={{ color: '#FFFFFF' }}>m</Typography>, sx: { color: '#FFFFFF', height: 32, borderRadius: `${TOKENS.radius.pill}px`, bgcolor: TOKENS.overlay.control, '& fieldset': { border: 0 } } } }} sx={{ width: 104 }} />
                      </Tooltip>
                      {vA && vB && dA && dB && calMismatch && !skipCal && <MarkBtn icon={<WarningAmberRoundedIcon />} label={`The two corners look ${calFactor > 1 ? 'much closer together' : 'much further apart'} in the video than on the drawing (×${calFactor.toFixed(1)}). Check you clicked the same two corners, where wall meets floor, close to the camera.`} value={`×${calFactor.toFixed(1)}`} active color={S.danger} />}
                      <MarkBtn icon={<BlockRoundedIcon />} label={skipCal ? 'Calibration skipped: measurements will be rough (click to calibrate)' : 'Skip calibration (no two corners visible)'} active={skipCal} color={S.warning} onClick={() => setSkipCal((x) => !x)} />
                    </FloatBar>
                    <WalkMap drawing={drawing} onMapClick={skipCal ? undefined : tapDrawing} onMarkDrag={skipCal ? undefined : dragDrawing} marks={[...(dA ? [{ ...dA, label: 'A', color: CAL_COLOR }] : []), ...(dB ? [{ ...dB, label: 'B', color: CAL_COLOR }] : [])]} />
                  </>
                }
                right={
                  <>
                    <FloatBar at="bottom">
                      <MarkBtn icon={<VideocamOutlinedIcon />} label={vA && vB ? 'Video: A and B marked. Drag A or B to correct, or click to start again' : vA ? 'Video: click point B' : 'Video: click point A (any clear corner or edge)'} value={vA && vB ? 'A·B' : vA ? 'B' : 'A'} active={!!(vA && vB)} color={S.success} />
                    </FloatBar>
                    <TmViewer snapshot={false} src={liveCal ?? pictureAt(calFrame.x, calFrame.y)} view={calView} onViewChange={setCalView} height={SPLIT_H} fadeKey={liveCal ?? pictureAt(calFrame.x, calFrame.y)}
                      info={<><strong>{fmtSec(calT)}</strong></>}
                      overlay={<TapOverlay view={calView} onTap={skipCal ? undefined : tapVideo} onDragMark={skipCal ? undefined : dragVideo} lines marks={[...(vA && Math.abs(vA.t - calT) < 1 ? [{ dir: vA, label: 'A', color: CAL_COLOR }] : []), ...(vB && Math.abs(vB.t - calT) < 1 ? [{ dir: vB, label: 'B', color: CAL_COLOR }] : [])]} segLabels={m > 0 ? [`${m.toFixed(2)} m`] : undefined} />} />
                  </>
                }
              />
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Box sx={{ flex: 1 }}><Scrubber t={calT} setT={(x) => { setCalT(x); if (vA && Math.abs(vA.t - x) > 1) { setVA(null); setVB(null) } }} total={total} marks={vA ? [{ t: vA.t, color: CAL_COLOR, label: 'Calibration frame' }] : []} /></Box>
              </Stack>
            </Stack>
          ),
        },
        {
          label: 'Process',
          icon: <PlayCircleOutlineRoundedIcon />,
          info: 'The system now builds the path from the original video. Your points are the first anchors; after that the path is pinned to every door, opening and numbered marker it recognises, so errors cannot build up. It runs as a task: you can close this page. Weak stretches come back flagged for review.',
          ready: true,
          content: (
            <SplitPane
              height={SPLIT_H}
              left={<WalkMap drawing={drawing} start={start ?? undefined} startHeading={start?.heading} end={end ?? undefined} pins={known} marks={calib ? [{ ...calib.drawing[0], label: 'A', color: CAL_COLOR }, { ...calib.drawing[1], label: 'B', color: CAL_COLOR }] : undefined} />}
              right={
                <Stack spacing={1.25} sx={{ p: 2, height: '100%', overflow: 'auto' }}>
                  {[
                    { icon: <PictureAsPdfOutlinedIcon />, label: 'Drawing', value: drawing.name },
                    ...chosen.map((f) => ({ icon: <VideoFileOutlinedIcon />, label: `Video · ${cameraName(f.serial)}`, value: `${f.name} · ${fmtAt(f.at)}` })),
                    { icon: <PlaceOutlinedIcon />, label: start ? 'Known points (incl. start)' : 'Known points (start not known)', value: String(marks.length) },
                    { icon: <StraightenRoundedIcon />, label: calib ? 'Calibration A–B' : 'Not calibrated: measurements rough', value: calib ? `${calib.metres.toFixed(2)} m` : '—' },
                    ...(chosen.some((f) => f.gps) ? [{ icon: <GpsFixedRoundedIcon />, label: 'GPS found: used where it helps', value: 'GPS' }] : []),
                  ].map((r) => (
                    <Tooltip key={r.label + r.value} title={r.label} placement="left">
                      <Stack direction="row" spacing={1.5} sx={(t) => ({ flexShrink: 0, alignItems: 'center', p: 1.25, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: alpha(t.palette.text.primary, 0.04), '& svg': { color: 'primary.main' } })}>
                        {r.icon}
                        <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium, wordBreak: 'break-all' }}>{r.value}</Typography>
                      </Stack>
                    </Tooltip>
                  ))}
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', pt: 1 }}>
                    <Stack direction="row" spacing={0.5} sx={{ color: 'text.secondary' }}>{STEPS.map((x) => <Tooltip key={x.label} title={x.label}><Box sx={(t) => ({ width: 22, height: 6, borderRadius: 3, bgcolor: alpha(t.palette.primary.main, 0.35) })} /></Tooltip>)}</Stack>
                    <InfoTip label="What processing does">{STEPS.map((x, i) => <div key={x.label}>{i + 1}. {x.label}</div>)}</InfoTip>
                  </Stack>
                </Stack>
              }
            />
          ),
        },
      ]}
    />
  )
}

/* ================================================================== Review: flagged stretches, known points, publish */

function ReviewWalk({ walk, onDone, onReprocess }: { walk: Walk; onDone: () => void; onReprocess: () => void }) {
  const s = useWalks()
  const drawing = s.drawings.find((d) => d.id === walk.drawingId) ?? s.drawings[0]
  const path = useMemo(() => walkPath(walk), [walk])
  const total = path.at(-1)?.t ?? 1
  const [t, setT] = useState(path.find((p) => p.conf < 0.6)?.t ?? 0)
  const [adding, setAdding] = useState(false)
  const [view, setView] = useState<View>({ yaw: walk.local ? 180 : 0, pitch: -5, fov: 75 })
  const [pop, setPop] = useState<{ id: string; el: Element } | null>(null)
  const [photo, setPhoto] = useState<string | null>(null)
  const at = path[Math.max(0, Math.min(path.length - 1, Math.round(t)))]
  const frame = atSecond(t)
  const livePic = useLocalPicture(walkFiles(walk), t, walk.frames?.[at?.i ?? 0], walk.id)
  const issues = flaggedStretches(path)
  const issue = pop ? issues.find((q) => q.id === pop.id) : undefined
  const nextFlag = () => { const n = issues.find((q) => q.from > t + 1) ?? issues[0]; if (n) setT(n.mid.t) }
  // Every other walk on this drawing, in its own colour (Sir, 17 Dec: old and new paths together).
  const others = useWalkLayers(walk)
  const marks = [...(walk.known ?? []), ...walk.pins]
  const work = useWork()
  const seen = work.items.flatMap((it) => it.sightings.filter((x) => x.walkId === walk.id && x.by !== 'Site reviewer').map((x) => ({ it, x, t: path[x.i ?? 0]?.t ?? 0 }))).sort((a, b) => a.t - b.t)
  const pic = livePic ?? pictureAt(frame.x, frame.y)
  const [askMark, setAskMark] = useState(0)
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <IconBtn label="Back to walks" onClick={onDone}><ArrowBackRoundedIcon /></IconBtn>
        {(() => { const st = walk.edited ? { label: 'Known points changed: submit for processing', color: S.warning, icon: <CloudSyncOutlinedIcon /> } : STATUS[walk.status]; return <Tooltip title={st.label}><Box aria-label={st.label} sx={{ display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: '50%', bgcolor: alpha(st.color, 0.15), color: st.color, '& svg': { fontSize: 18 } }}>{st.icon}</Box></Tooltip> })()}
        <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium }}>{fmtAt(walk.at)}</Typography>
        <InfoTip label="About: Review">Orange "!" on the drawing = the system is not sure where the walker was. Click it, look at the video, then Add known point and click where the walker really was. The path is recalculated at once and the "!" goes away when that stretch is sure. Other walks on this drawing are drawn in their own colours.</InfoTip>
        <Box sx={{ flex: 1 }} />
        <IconBtn label={issues.length ? `Next unsure stretch (${issues.length} left)` : 'Nothing unsure'} disabled={!issues.length} onClick={nextFlag}>
          <Badge badgeContent={issues.length} color="warning"><FlagOutlinedIcon /></Badge>
        </IconBtn>
        {walk.local && <LocalFolderButton />}
        <IconBtn label={adding ? 'Click on the drawing where the walker was at this moment' : 'Add known point'} active={adding} onClick={() => setAdding((a) => !a)}><AddLocationAltOutlinedIcon /></IconBtn>
        <MarkWork review trigger={askMark} drawingId={walk.drawingId} walkId={walk.id} date={walk.at.slice(0, 10)} i={path.indexOf(at)} yaw={view.yaw} pitch={view.pitch} room={roomAt(at.x, at.y, drawing)?.name} src={pic} />
        {walk.edited ? (
          <Tooltip title="Known points changed: submit for processing (the server uses them as anchors; publish after it finishes)">
            <IconButton aria-label="Submit for processing" onClick={onReprocess} sx={{ width: 40, height: 40, bgcolor: S.warning, color: '#FFFFFF', '&:hover': { bgcolor: S.warning, filter: 'brightness(0.92)' } }}>
              <CloudSyncOutlinedIcon />
            </IconButton>
          </Tooltip>
        ) : (
          <Tooltip title={walk.status === 'published' ? 'Published' : 'Publish'}>
            <span>
              <IconButton aria-label="Publish" disabled={walk.status === 'published'} onClick={() => { walkActions.publish(walk.id); onDone() }} sx={(t) => ({ width: 40, height: 40, bgcolor: t.palette.primary.main, color: t.palette.primary.contrastText, '&:hover': { bgcolor: t.palette.primary.dark }, '&.Mui-disabled': { bgcolor: alpha(S.success, 0.2), color: S.success } })}>
                {walk.status === 'published' ? <CheckCircleRoundedIcon /> : <PublishRoundedIcon />}
              </IconButton>
            </span>
          </Tooltip>
        )}
      </Stack>
      <SplitPane
        height={REVIEW_H}
        left={
          <>
            <MapLegend review flags={issues.length > 0} start={!!walk.start} end={!!walk.end} pins={marks.length > 0} doors={!!drawing.doors?.length} outdoor={!!drawing.rooms?.some((r) => r.outdoor)} walks={others.map((o) => ({ color: o.color, label: o.label }))} />
            <WalkMap drawing={drawing} path={path} at={at} yaw={camYaw(walk, at, view.yaw)} fov={view.fov} start={walk.start} startHeading={walk.start?.heading} end={walk.end} pins={marks} others={others}
              issues={issues.map((q) => ({ id: q.id, x: q.mid.x, y: q.mid.y, severe: q.to - q.from > 8, label: `Unsure ${fmtSec(q.from)}–${fmtSec(q.to)}: click for details` }))}
              onIssueClick={(id, el) => setPop({ id, el })}
              photos={photoMarks(walk, path, drawing)} onPhotoClick={setPhoto}
              onMapClick={adding ? (x, y) => { walkActions.addPin(walk.id, { t: Math.round(t), x, y }); setAdding(false) } : undefined}
              onPointClick={adding ? undefined : (p) => setT(p.t)} />
          </>
        }
        right={<TmViewer snapshot={false} src={livePic ?? pictureAt(frame.x, frame.y)} view={view} onViewChange={setView} height={REVIEW_H} fadeKey={livePic ?? pictureAt(frame.x, frame.y)} onMenu={() => setAskMark((n) => n + 1)} info={<><strong>{fmtSec(t)}</strong> · {roomAt(at.x, at.y, drawing)?.name ?? '—'}</>} />}
      />
      <Popover open={!!issue} anchorEl={pop?.el} onClose={() => setPop(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} transformOrigin={{ vertical: 'top', horizontal: 'center' }}>
        {issue && (
          <Stack spacing={1} sx={{ p: 1.5, maxWidth: 280 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <WarningAmberRoundedIcon sx={{ color: issue.to - issue.from > 8 ? S.danger : S.warning }} />
              <Typography variant="subtitle2">{fmtSec(issue.from)}–{fmtSec(issue.to)} · {issue.to - issue.from + 1} s</Typography>
            </Stack>
            <Typography variant="body2" color="textSecondary">Position not sure here ({roomAt(issue.mid.x, issue.mid.y, drawing)?.name ?? 'between rooms'}): few details in the video, e.g. a dark stretch.</Typography>
            <Stack direction="row" spacing={1}>
              <Button size="small" variant="outlined" startIcon={<PlayArrowRoundedIcon />} onClick={() => { setT(issue.mid.t); setPop(null) }}>Go there</Button>
              <Button size="small" variant="contained" color="info" startIcon={<AddLocationAltOutlinedIcon />} onClick={() => { setT(issue.mid.t); setAdding(true); setPop(null) }}>Add known point</Button>
            </Stack>
          </Stack>
        )}
      </Popover>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Box sx={{ flex: 1 }}><Scrubber t={t} setT={setT} total={total} path={path} marks={[...marks.map((p) => ({ t: p.t, color: S.info, label: `Known point ${fmtSec(p.t)}` })), ...(walk.photos ?? []).map((ph) => ({ t: ph.t, color: TOKENS.data.ink, label: `Still photo ${fmtSec(ph.t)}` })), ...seen.map((q) => ({ t: q.t, color: S.success, label: `${tradeLabel(q.it.trade)} ${STAGE_LABEL[q.x.stage].toLowerCase()}, ${q.x.room} (${fmtSec(q.t)})` }))]} /></Box>
        {walk.pins.map((p) => <Chip key={p.t} size="small" icon={<PlaceOutlinedIcon />} label={fmtSec(p.t)} onClick={() => setT(p.t)} onDelete={() => walkActions.removePin(walk.id, p.t)} />)}
      </Stack>
      {seen.length > 0 && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="body2" color="textSecondary">{walk.status === 'published' ? 'Work marked' : 'Work marked, counts after publishing'}</Typography>
          {seen.map(({ it, x, t: at2 }) => <Chip key={x.id} size="small" icon={<FactCheckOutlinedIcon />} label={`${tradeLabel(it.trade)} · ${x.room} · ${STAGE_LABEL[x.stage]}`} onClick={() => { setT(at2); if (x.yaw !== undefined) setView((v) => ({ ...v, yaw: x.yaw! })) }} onDelete={() => workActions.removeSighting(it.id, x.id)} />)}
        </Stack>
      )}
      <PhotoDialog walk={walk} id={photo} path={path} drawing={drawing} onClose={() => setPhoto(null)} onGo={setT} />
    </Stack>
  )
}

const nearestT = (path: PathPoint[], t: number) => path.reduce<PathPoint | undefined>((b, p) => (!b || Math.abs(p.t - t) < Math.abs(b.t - t) ? p : b), undefined)

/** Real 360 frames are not north-aligned: the frame's centre faces the camera's heading at that moment.
 *  Map direction = frame-centre heading + where the viewer looks inside the frame. */
// The viewer shows the frame's centre at yaw 180 (yaw = 360 × horizontal position), clockwise positive.

/** Still photos as map marks: placed where the path is at the photo's time. */
function photoMarks(walk: Walk, path: PathPoint[], drawing: WalkDrawing) {
  return (walk.photos ?? []).map((ph) => {
    const q = ph.x !== undefined && ph.y !== undefined ? { x: ph.x, y: ph.y } : nearestT(path, ph.t) ?? { x: 0, y: 0 }
    return { id: ph.id, x: q.x, y: q.y, label: `Still photo ${fmtSec(ph.t)} · ${roomAt(q.x, q.y, drawing)?.name ?? '—'}: click to open` }
  })
}

/** Full-resolution still photo (72 MP 360) in a large viewer. */
function PhotoDialog({ walk, id, path, drawing, onClose, onGo }: { walk: Walk; id: string | null; path: PathPoint[]; drawing: WalkDrawing; onClose: () => void; onGo: (t: number) => void }) {
  const ph = walk.photos?.find((x) => x.id === id)
  const [pv, setPv] = useState<View>({ yaw: 0, pitch: -5, fov: 75 })
  const [src, setSrc] = useState<string | null>(null)
  const q = ph ? (ph.x !== undefined && ph.y !== undefined ? { x: ph.x, y: ph.y } : nearestT(path, ph.t)) : undefined
  useEffect(() => {
    let live = true
    setSrc(null)
    if (ph?.src) setSrc(ph.src)
    else if (ph && walk.local) void fileUrl(ph.name).then((u) => live && setSrc(u))
    return () => { live = false }
  }, [ph, walk.local])
  const pic = src ?? (q ? pictureAt(q.x, q.y) : '')
  return (
    <Dialog open={!!ph} onClose={onClose} maxWidth="lg" fullWidth>
      {ph && q && (
        <>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, pt: 1.5 }}>
            <PhotoCameraOutlinedIcon />
            <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium }}>{fmtSec(ph.t)} · {roomAt(q.x, q.y, drawing)?.name ?? '—'}</Typography>
            <InfoTip label="About: still photo">Taken with the camera remote while the walker stood still. A separate, sharper file than the video (72 MP). Use it for detail.</InfoTip>
            <Box sx={{ flex: 1 }} />
            <Tooltip title={ph.name}><Typography variant="caption" color="textSecondary" noWrap sx={{ maxWidth: 260 }}>{ph.name}</Typography></Tooltip>
            <IconBtn label="Go to this moment in the walk" onClick={() => { onGo(ph.t); onClose() }}><PlayArrowRoundedIcon /></IconBtn>
            <IconBtn label="Close" onClick={onClose}><CloseRoundedIcon /></IconBtn>
          </Stack>
          <Box sx={{ p: 2 }}>
            <TmViewer snapshot={false} src={pic} view={pv} onViewChange={setPv} height="min(70vh, 720px)" fadeKey={pic} info={<><strong>Still photo</strong> · {fmtSec(ph.t)}</>} />
          </Box>
        </>
      )}
    </Dialog>
  )
}

/** Other walks on the same drawing, each with its colour (by date) and date label. */
function useWalkLayers(walk: Walk | undefined, skipId?: string) {
  const s = useWalks()
  return useMemo(() => {
    if (!walk) return []
    const all = s.walks.filter((w) => w.drawingId === walk.drawingId && w.base.length).sort((a, b) => a.at.localeCompare(b.at))
    return all
      .map((w, n) => ({ w, color: WALK_COLORS[n % WALK_COLORS.length] }))
      .filter(({ w }) => w.id !== walk.id && w.id !== skipId)
      .map(({ w, color }) => ({ id: w.id, path: walkPath(w), color, label: fmtAt(w.at).split(',')[0] }))
  }, [s.walks, walk, skipId])
}

/* ================================================================== Monitoring: Street View walkthrough */

/** Arrows to the next / previous view points and to crossing points of the walk, at their real direction. */
/** Side panel: every published walk, grouped by drawing (floor), newest first. Pick any walk, including other floors and several walks on one day. */
function WalkPicker({ current, walks, onPick }: { current: string; walks: Walk[]; onPick: (w: Walk) => void }) {
  const s = useWalks()
  const groups = s.drawings.map((d) => ({ d, ws: walks.filter((w) => w.drawingId === d.id).sort((a, b) => b.at.localeCompare(a.at)) })).filter((g) => g.ws.length)
  return (
    <Box sx={(t) => ({ position: 'absolute', left: 8, top: 56, maxHeight: 'calc(100% - 64px)', width: 250, maxWidth: 'calc(100% - 16px)', zIndex: 5, overflow: 'auto', borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.96), boxShadow: '0 8px 24px rgba(0,0,0,0.18)', p: 1 })}>
      {groups.map(({ d, ws }) => (
        <Box key={d.id} sx={{ mb: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 0.75, py: 0.5 }}>
            <PictureAsPdfOutlinedIcon fontSize="small" sx={{ color: 'primary.main' }} />
            <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium, flex: 1 }} noWrap>{d.name}</Typography>
            <Meta icon={<DirectionsWalkRoundedIcon />} label={`${ws.length} walk${ws.length > 1 ? 's' : ''}`} value={ws.length} />
          </Stack>
          {ws.map((w) => {
            const on = w.id === current
            const cam = cameraName(s.files.find((f) => w.files.includes(f.id))?.serial ?? '')
            return (
              <Tooltip key={w.id} title={`${fmtAt(w.at)} · ${cam}`} placement="right">
                <Stack direction="row" component="button" type="button" aria-pressed={on} onClick={() => onPick(w)} spacing={1}
                  sx={(t) => ({ width: '100%', alignItems: 'center', px: 1, py: 0.75, mb: 0.25, border: 0, font: 'inherit', textAlign: 'left', cursor: 'pointer', borderRadius: `${TOKENS.radius.md}px`, color: on ? 'primary.contrastText' : 'text.primary', bgcolor: on ? t.palette.primary.main : 'transparent', '&:hover': { bgcolor: on ? t.palette.primary.main : alpha(t.palette.primary.main, 0.08) } })}>
                  <EventRoundedIcon sx={{ fontSize: 16, opacity: 0.8 }} />
                  <Typography variant="body2" sx={{ fontWeight: on ? TOKENS.weight.medium : TOKENS.weight.regular, color: 'inherit', flex: 1 }}>{fmtAt(w.at)}</Typography>
                  <VideocamOutlinedIcon sx={{ fontSize: 15, opacity: 0.6 }} />
                </Stack>
              </Tooltip>
            )
          })}
        </Box>
      ))}
    </Box>
  )
}

/** Link to one view: walk, second and direction (Sir: share a spot in a meeting). */
const linkParams = () => { try { return new URLSearchParams(window.location.search) } catch { return new URLSearchParams() } }

export function WalkthroughScreen({ scope, initialWalk, initialAt, onBack, backLabel = 'Back to results' }: { scope?: string[]; initialWalk?: string; initialAt?: { i?: number; yaw?: number; lapse?: boolean; versus?: string }; onBack?: () => void; backLabel?: string } = {}) {
  const s = useWalks()
  useLocalFolder()
  const published = useMemo(() => s.walks.filter((w) => w.status === 'published' && (!scope || scope.includes(w.drawingId))).sort((a, b) => a.at.localeCompare(b.at)), [s.walks, scope])
  const [wid, setWid] = useState(() => { const q = initialWalk ?? linkParams().get('walk'); return q && published.some((w) => w.id === q) ? q : published.at(-1)?.id ?? '' })
  const walk = published.find((w) => w.id === wid) ?? published.at(-1)
  // Dates and compare stay on the same drawing (one floor); other floors are picked in the side panel.
  const sameDrawing = useMemo(() => published.filter((w) => w.drawingId === walk?.drawingId), [published, walk?.drawingId])
  const walkOnDay = (d: string) => sameDrawing.find((w) => w.at.startsWith(d))
  const days = useMemo(() => [...new Set(sameDrawing.map((w) => w.at.slice(0, 10)))], [sameDrawing])
  const [panel, setPanel] = usePreference<boolean>('tm.walk.panel2', false, (v) => typeof v === 'boolean')
  const path = useMemo(() => (walk ? walkPath(walk) : []), [walk])
  const [cid, setCid] = useState<string | null>(null)
  const other = cid && cid !== walk?.id ? published.find((w) => w.id === cid) : undefined
  // Other published walks on this drawing, each in its own colour (Sir, 17 Dec).
  const layers = useWalkLayers(walk, other?.id).filter((l) => published.some((w) => w.id === l.id))
  const path2 = useMemo(() => (other ? walkPath(other) : []), [other])
  const [radius] = useTmSetting('walk.radiusM', 0.5)
  const [i, setI] = useState(() => initialAt?.i ?? 0)
  // Start looking the way the walker went (or the direction a shared link gives).
  const [view, setView] = useState<View>(() => initialAt?.yaw !== undefined ? { yaw: initialAt.yaw, pitch: Number(linkParams().get('pitch') ?? -12), fov: 75 } : ({ yaw: published.at(-1)?.local ? 180 : (published.at(-1) && walkPath(published.at(-1)!)[0]?.heading) || 0, pitch: -12, fov: 75 }))
  const [view2, setView2] = useState<View>({ yaw: 0, pitch: -5, fov: 70 })
  const [locked, setLocked] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [map3d, setMap3d] = useState(false)
  const [plusAt, setPlusAt] = useState<HTMLElement | null>(null)
  const [speed] = useTmSetting('walk.autoSeconds', 0.9)
  const [camH] = useTmSetting('walk.cameraHeightM', 1.7)
  const [showSummary, setShowSummary] = useState(false)
  const [measuring, setMeasuring] = useState(false)
  const [photo, setPhoto] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [arrowSize] = useTmSetting('walk.arrowSize', 54)
  const [arrowOpacity] = useTmSetting('walk.arrowOpacity', 80)
  // Time-lapse (Sir, video 10): every walk on this drawing with a view within the same-spot radius of here.
  const [lapse, setLapse] = useState(!!initialAt?.lapse)
  const [li, setLi] = useState(0)
  const [lapsePlay, setLapsePlay] = useState(!!initialAt?.lapse)
  const [lapseSec] = useTmSetting('walk.lapseSeconds', 1)
  const allPaths = useMemo(() => new Map(published.map((w) => [w.id, walkPath(w)])), [published])
  // Opened as a time-lapse: start at the spot that the most walks passed.
  useEffect(() => {
    if (!initialAt?.lapse || !walk) return
    const others = published.filter((w) => w.drawingId === walk.drawingId).map((w) => allPaths.get(w.id) ?? [])
    const step = Math.max(1, Math.floor(path.length / 40))
    let best = 0, most = 0
    for (let j = 0; j < path.length; j += step) { const n = others.filter((o) => matchAt(path[j], o, radius).q).length; if (n > most) { most = n; best = j } }
    setI(best)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const k = Math.min(i, Math.max(0, path.length - 1))
  useEffect(() => {
    if (!playing) return
    const h = window.setInterval(() => setI((x) => (x < path.length - 1 ? x + 1 : (setPlaying(false), x))), speed * 1000)
    return () => window.clearInterval(h)
  }, [playing, path.length, speed])
  const lapseList = useMemo(() => {
    const here = path[Math.min(i, path.length - 1)]
    if (!lapse || !walk || !here) return []
    return published.filter((w) => w.drawingId === walk.drawingId).map((w) => ({ w, q: matchAt(here, allPaths.get(w.id) ?? [], radius).q })).filter((x) => x.q).sort((a, b) => a.w.at.localeCompare(b.w.at))
  }, [lapse, walk, path, i, published, allPaths, radius])
  useEffect(() => {
    if (!lapsePlay || lapseList.length < 2) return
    const h = window.setInterval(() => setLi((x) => (x + 1) % lapseList.length), lapseSec * 1000)
    return () => window.clearInterval(h)
  }, [lapsePlay, lapseList.length, lapseSec])
  const tickets = useWalkTickets()
  const ticketPins = useTicketPins(walk?.drawingId ?? '')
  const shot = useRef<(() => ViewMenu) | null>(null)
  const [askMark, setAskMark] = useState(0)
  // Walks on every version of this floor's plan, for comparing versions side by side.
  const floor = walk && drawingPlace(walk.drawingId)?.level
  const floorWalks = floor ? s.walks.filter((w) => w.status === 'published' && floor.versions.some((v) => v.drawingId === w.drawingId)).sort((a, b) => b.at.localeCompare(a.at)) : []
  const [versus, setVersus] = useState<string | null>(initialAt?.versus ?? null)
  // Real 360 frames for walks from the local folder (result frames, else read from the MP4).
  const pk = path[k] as PathPoint | undefined
  const live1 = useLocalPicture(walkFiles(walk), pk?.t ?? 0, walk?.frames?.[pk?.i ?? 0], walk?.id)
  const mq = other && pk ? matchAt(pk, path2, radius).q : undefined
  const live2 = useLocalPicture(walkFiles(other ?? undefined), mq?.t ?? 0, other?.frames?.[mq?.i ?? 0], other?.id)
  if (!walk) return <TmCard title="Walkthrough"><Typography color="textSecondary">No published walks yet. Process and publish one in Time Machine Setup → Walks.</Typography></TmCard>
  const drawing = s.drawings.find((d) => d.id === walk.drawingId) ?? s.drawings[0]
  if (versus && floorWalks.some((w) => w.id === versus)) return <VersionCompare key={`${walk.id}${versus}`} walks={floorWalks} first={walk.id} second={versus} startAt={k} startView={view} height={VIEW_H} onClose={() => setVersus(null)} />
  const p = path[k]
  const otherVersion = floorWalks.find((w) => w.drawingId !== walk.drawingId)
  const manyVersions = (floor?.versions.filter((v) => kindOf(v) === 'Floor plan').length ?? 0) > 1
  const truth = atSecond(p.t)
  const files = s.files.filter((f) => walk.files.includes(f.id))
  const go = (j: number) => setI(Math.max(0, Math.min(path.length - 1, j)))
  // Compare: the other day's view at this spot, only if within the same-spot radius (Sir's tolerance rule).
  const m = other ? matchAt(p, path2, radius) : undefined
  const both = !!(other && m?.q)
  const truth2 = m?.q ? atSecond(m.q.t) : undefined
  const v2 = locked ? view : view2
  const setV2 = (v: View) => (locked ? setView(v) : setView2(v))
  const compareDays = days.filter((d) => d !== walk.at.slice(0, 10))
  const pickWalk = (w: Walk) => { setWid(w.id); setI(0); setView((v) => ({ ...v, yaw: w.local ? 180 : walkPath(w)[0]?.heading ?? v.yaw })); setPlaying(false); setLapse(false); if (cid === w.id || w.drawingId !== walk.drawingId) setCid(null) }
  const lp = lapse ? lapseList[Math.min(li, lapseList.length - 1)] : undefined
  const lt = lp?.q ? atSecond(lp.q.t) : undefined
  // The walk whose picture is on screen: during a time-lapse, that is the date being shown.
  const shown = lp?.q ? lp.w : walk
  const shownAt = lp?.q ?? p
  const shownI = Math.max(0, (allPaths.get(shown.id) ?? path).indexOf(shownAt))
  const here = () => (shot.current ? spotOf(shown, drawing, shownAt, shownI, shot.current()) : null)
  const startLapse = () => {
    if (lapse) { setLapse(false); setLapsePlay(false); return }
    setLapse(true); setPlaying(false); setMeasuring(false); setCid(null)
    const here = path[k]
    const list = published.filter((w) => w.drawingId === walk.drawingId && matchAt(here, allPaths.get(w.id) ?? [], radius).q).sort((a, b) => a.at.localeCompare(b.at))
    setLi(Math.max(0, list.findIndex((w) => w.id === walk.id)))
  }
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        {onBack && <IconBtn label={backLabel} onClick={onBack}><ArrowBackRoundedIcon /></IconBtn>}
        <RecordingDatePicker title="Walk" value={walk.at.slice(0, 10)} days={days} onChange={(d) => { const w = walkOnDay(d); if (w) pickWalk(w) }} />
        {other && (
          <>
            <CompareArrowsRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
            <Chip label={fmtAt(other.at)} onDelete={() => setCid(null)} sx={{ bgcolor: alpha(COMPARE_COLOR, 0.15), '& .MuiChip-label': { fontWeight: TOKENS.weight.medium } }} icon={<Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: COMPARE_COLOR, ml: '8px !important' }} />} />
            {!both && <Meta icon={<LocationOffOutlinedIcon />} label={`Not recorded here that day (nearest view ${Number.isFinite(m!.metres) ? `${m!.metres.toFixed(1)} m` : '—'} away)`} value={Number.isFinite(m!.metres) ? `${m!.metres.toFixed(1)} m` : '—'} color={S.warning} />}
            {both && <IconBtn label={locked ? 'Locked: both turn together (click to unlock)' : 'Unlocked: each turns alone (click to lock)'} active={locked} onClick={() => { if (locked) setView2(view); setLocked((l) => !l) }}>{locked ? <LockRoundedIcon /> : <LockOpenRoundedIcon />}</IconBtn>}
          </>
        )}
        <Meta icon={<MapOutlinedIcon />} label={`${drawing.name} · ${cameraName(files[0]?.serial ?? '')}`} />
        <Titled title="" info={`Street View on the drawing. Drag the picture to look around: the cone on the map turns with you. Arrows or a dot on the map move you. Press + to compare with another day (green dates have a walk): its path is drawn in blue and its view opens next to yours wherever it passed within ${radius} m of you. Elsewhere it stays hidden.`} />
        <Box sx={{ flex: 1 }} />
        {s.walks.some((w) => w.local) && <LocalFolderButton onlyWhenNeeded />}
        <IconBtn label={copied ? 'Link copied: it opens this spot, date and direction' : 'Copy a link to this exact view (spot, date, direction)'} active={copied} onClick={() => {
          const u = `${window.location.origin}${window.location.pathname}?walk=${walk.id}&i=${k}&yaw=${Math.round(view.yaw)}&pitch=${Math.round(view.pitch)}`
          void navigator.clipboard?.writeText(u).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500) })
        }}><LinkRoundedIcon /></IconBtn>
        <IconBtn label="Time-lapse: this spot on every date" active={lapse} onClick={startLapse}><TimelapseRoundedIcon /></IconBtn>
        {manyVersions && <IconBtn label={otherVersion ? 'Compare with a walk on another drawing version' : 'Another drawing version has no published walk yet'} disabled={!otherVersion} onClick={() => { setPlaying(false); setLapse(false); setVersus(otherVersion!.id) }}><DifferenceOutlinedIcon /></IconBtn>}
        <IconBtn label="Walk summary: how much was walked and covered" active={showSummary} onClick={() => setShowSummary((x) => !x)}><InsightsRoundedIcon /></IconBtn>
        <IconBtn label={walk.calib ? 'Measure length and area (calibrated)' : 'Measure length and area (not calibrated: rough)'} active={measuring} onClick={() => { setMeasuring((x) => !x); setPlaying(false) }}><StraightenRoundedIcon /></IconBtn>
        <IconBtn label={map3d ? 'Flat map (north up)' : '3D map (the way you look is up)'} active={map3d} onClick={() => setMap3d((x) => !x)}>{map3d ? <MapOutlinedIcon /> : <ThreeDRotationRoundedIcon />}</IconBtn>
        <IconBtn label="Create ticket (or right-click the view)" disabled={!tickets.canCreate} onClick={() => shot.current && tickets.create(spotOf(shown, drawing, shownAt, shownI, shot.current()))}><ConfirmationNumberOutlinedIcon /></IconBtn>
        <MarkWork trigger={askMark} drawingId={walk.drawingId} walkId={walk.id} date={walk.at.slice(0, 10)} i={k} yaw={view.yaw} pitch={view.pitch} room={roomAt(path[k]?.x ?? 0, path[k]?.y ?? 0, drawing)?.name} src={live1 ?? pictureAt(path[k]?.x ?? 0, path[k]?.y ?? 0)} />
        <ShareProof drawingId={walk.drawingId} walkId={walk.id} date={walk.at.slice(0, 10)} i={k} yaw={view.yaw} pitch={view.pitch} room={roomAt(path[k]?.x ?? 0, path[k]?.y ?? 0, drawing)?.name} src={live1 ?? pictureAt(path[k]?.x ?? 0, path[k]?.y ?? 0)} />
        <AiButton where={`Walkthrough · ${drawing.name}`} project={drawingPlace(walk.drawingId)?.project.id} suggestions={['When did the electrical work start and finish?', 'What changed in the last two weeks?', 'Proof of tiling on the ground floor']} />
      </Stack>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'stretch' }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <SplitPane
            height={VIEW_H}
            left={<>
              <Box sx={{ position: 'absolute', left: 8, top: 8, zIndex: 5 }}>
                <IconBtn label={panel ? 'Hide the walk list' : 'Show all walks by drawing'} active={panel} onClick={() => setPanel(!panel)}><ViewSidebarOutlinedIcon /></IconBtn>
              </Box>
              {panel && <WalkPicker current={walk.id} walks={published} onPick={pickWalk} />}
              <WalkMap drawing={drawing} path={path} path2={other ? path2 : undefined} at={p} at2={m?.q} yaw={camYaw(walk, p, view.yaw)} fov={view.fov} mode3d={map3d} onPointClick={map3d ? undefined : (q) => go(q.i - path[0].i)} showDots={!map3d} others={map3d ? undefined : layers} start={walk.start} startHeading={walk.start?.heading} end={walk.end} pins={[...(walk.known ?? []), ...walk.pins]} photos={map3d ? undefined : photoMarks(walk, path, drawing)} onPhotoClick={setPhoto} tickets={map3d ? undefined : ticketPins} onTicketClick={(id, el) => tickets.openPin(id, el, here)} visited={showSummary ? walkSummary(path, drawing).rooms.map((r) => r.name) : undefined} />{showSummary && <WalkSummaryCard path={path} drawing={drawing} onClose={() => setShowSummary(false)} />}<PhotoDialog walk={walk} id={photo} path={path} drawing={drawing} onClose={() => setPhoto(null)} onGo={(t) => { setPlaying(false); go(path.findIndex((q) => q.t >= t)) }} /><MapLegend walks={map3d ? undefined : layers.map((l) => ({ color: l.color, label: l.label }))} compare={!!other} flags={path.some((q) => q.conf < 0.6)} start={!!walk.start} end={!!walk.end} pins={walk.pins.length + (walk.known?.length ?? 0) > 0} doors={!!drawing.doors?.length} outdoor={!!drawing.rooms?.some((r) => r.outdoor)} /></>}
            right={
              <Box sx={{ position: 'relative', display: 'flex', gap: both ? 1 : 0, height: VIEW_H }}>
                <Box sx={{ flex: 1, minWidth: 0, position: 'relative', transition: 'flex 300ms' }}>
                  <TmViewer snapshot={false} src={lt ? pictureAt(lt.x, lt.y) : live1 ?? pictureAt(truth.x, truth.y)} filter={dateLook(lp ? lp.w.at : walk.at)} view={view} onViewChange={setView} height={VIEW_H} fadeKey={lp ? 'lapse' : pictureAt(truth.x, truth.y)} shotRef={shot}
                    onMenu={measuring ? undefined : (e) => tickets.openMenu(spotOf(shown, drawing, shownAt, shownI, e), e, lapse ? undefined : () => setAskMark((n) => n + 1))}
                    info={lp ? <><strong>{fmtAt(lp.w.at)}</strong> · {Math.min(li, lapseList.length - 1) + 1} / {lapseList.length}</> : <Tooltip title={`${fmtAt(walk.at)} · ${roomAt(p.x, p.y, drawing)?.name ?? '—'} · ${fmtSec(p.t)} · view ${k + 1} of ${path.length}`}><span><strong>{fmtAt(walk.at).split(',')[0]}</strong> · {roomAt(p.x, p.y, drawing)?.name ?? '—'}</span></Tooltip>}
                    overlay={lapse ? undefined : measuring ? <MeasureTool key={k} view={view} heightM={camH} scale={calibScale(walk.calib, camH)} calibrated={!!walk.calib} onClose={() => setMeasuring(false)} /> : <PathChevrons path={path} i={k} view={walk.local ? { ...view, yaw: camYaw(walk, p, view.yaw) } : view} heightM={camH} size={arrowSize} opacity={arrowOpacity} onGo={(j) => go(j)} />} />
                </Box>
                <Box sx={{ flex: both ? 1 : 0, width: both ? 'auto' : 0, minWidth: 0, overflow: 'hidden', transition: 'flex 300ms', position: 'relative', outline: both ? `3px solid ${COMPARE_COLOR}` : 'none', borderRadius: `${TOKENS.radius.md}px` }}>
                  {both && truth2 && (
                    <TmViewer snapshot={false} src={live2 ?? pictureAt(truth2.x, truth2.y)} filter={dateLook(other!.at)} view={v2} onViewChange={setV2} height={VIEW_H} fadeKey={pictureAt(truth2.x, truth2.y)} onMenu={(e) => tickets.openMenu(spotOf(other!, drawing, m!.q!, path2.indexOf(m!.q!), e), e)}
                      info={<><strong>{fmtAt(other!.at)}</strong><br />{m!.metres.toFixed(2)} m from your spot</>} />
                  )}
                </Box>
                <Tooltip title={compareDays.length ? 'Compare with another day' : otherVersion ? 'Compare with a walk on another drawing version' : 'No other day has a walk on this drawing'}>
                  <span style={{ position: 'absolute', right: 20, bottom: 84, zIndex: 4, display: lapse ? 'none' : undefined }}>
                    <IconButton aria-label="Compare with another day" disabled={!compareDays.length && !otherVersion} onClick={(e) => { if (compareDays.length) setPlusAt(e.currentTarget); else { setPlaying(false); setVersus(otherVersion!.id) } }}
                      sx={{ width: 60, height: 60, bgcolor: 'primary.main', color: 'primary.contrastText', boxShadow: '0 6px 18px rgba(0,0,0,0.45)', '&:hover': { bgcolor: 'primary.dark' }, '&.Mui-disabled': { bgcolor: TOKENS.overlay.bg, color: TOKENS.overlay.line } }}>
                      <AddRoundedIcon sx={{ fontSize: 34 }} />
                    </IconButton>
                  </span>
                </Tooltip>
                <CalendarPopover title="Compare with which day?" anchor={plusAt} onClose={() => setPlusAt(null)} days={compareDays} value={other?.at.slice(0, 10)} onPick={(d) => { const w = walkOnDay(d); if (w) { setCid(w.id); setView2(view) } setPlusAt(null) }} />
                <Box sx={{ ...GLASS, position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 16, borderRadius: `${TOKENS.radius.pill}px`, px: 1.5, py: 0.5, zIndex: 3, maxWidth: 'calc(100% - 88px)', boxSizing: 'border-box' }}>
                  {lapse ? (
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <TimelapseRoundedIcon sx={{ color: '#FFFFFF' }} />
                      <IconBtn label={lapsePlay ? 'Pause time-lapse' : 'Play time-lapse'} disabled={lapseList.length < 2} onClick={() => setLapsePlay((x) => !x)}>{lapsePlay ? <PauseRoundedIcon sx={{ color: '#FFFFFF' }} /> : <PlayArrowRoundedIcon sx={{ color: '#FFFFFF' }} />}</IconBtn>
                      {lapseList.length < 2 ? (
                        <Typography variant="caption" sx={{ color: '#FFFFFF', px: 1 }}>Only one date within {radius} m</Typography>
                      ) : (
                        <Slider aria-label="Date" value={Math.min(li, lapseList.length - 1)} min={0} max={lapseList.length - 1} step={1} marks={lapseList.map((x, n) => ({ value: n, label: x.w.at.slice(8, 10) + '/' + x.w.at.slice(5, 7) }))} onChange={(_, v) => { setLi(v as number); setLapsePlay(false) }} sx={{ width: Math.max(160, lapseList.length * 60), color: '#FFFFFF', mb: 1.5, '& .MuiSlider-markLabel': { color: '#FFFFFF', fontSize: 11 } }} />
                      )}
                      <IconBtn label="Close time-lapse" onClick={startLapse}><CloseRoundedIcon sx={{ color: '#FFFFFF' }} /></IconBtn>
                    </Stack>
                  ) : (
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <IconBtn label="Previous view" onClick={() => go(k - 1)}><SkipPreviousRoundedIcon sx={{ color: '#FFFFFF' }} /></IconBtn>
                    <IconBtn label={playing ? 'Pause' : 'Auto-walk'} onClick={() => setPlaying((x) => !x)}>{playing ? <PauseRoundedIcon sx={{ color: '#FFFFFF' }} /> : <PlayArrowRoundedIcon sx={{ color: '#FFFFFF' }} />}</IconBtn>
                    <IconBtn label="Next view" onClick={() => go(k + 1)}><SkipNextRoundedIcon sx={{ color: '#FFFFFF' }} /></IconBtn>
                    <Slider aria-label="Position on the walk" value={k} min={0} max={path.length - 1} onChange={(_, v) => go(v as number)} sx={{ width: 200, minWidth: 40, flexShrink: 1, color: '#FFFFFF' }} />
                  </Stack>
                  )}
                </Box>
              </Box>
            }
          />
        </Box>
      </Stack>
      {tickets.ui}
    </Stack>
  )
}

/* ================================================================== Settings for walks */

const WALK_SETTINGS: { key: string; label: string; info: string; min: number; max: number; step: number; def: number; unit: string; live: boolean }[] = [
  { key: 'walk.splitMin', label: 'Splitter: smallest map width', info: 'How narrow the drawing side can be dragged (Sir: 5 or 10% of the width).', min: 0, max: 30, step: 5, def: 10, unit: '%', live: true },
  { key: 'walk.splitMax', label: 'Splitter: largest map width', info: 'How wide the drawing side can be dragged (Sir: 90, 95 or 100%).', min: 70, max: 100, step: 5, def: 90, unit: '%', live: true },
  { key: 'walk.arrowSize', label: 'Arrows in the view: size', info: 'Size of the Street View arrows in the 360 view (Sir, video 05).', min: 32, max: 90, step: 2, def: 54, unit: 'px', live: true },
  { key: 'walk.arrowOpacity', label: 'Arrows in the view: opacity', info: 'How see-through the arrows are.', min: 20, max: 100, step: 5, def: 80, unit: '%', live: true },
  { key: 'walk.lapseSeconds', label: 'Time-lapse: time per date', info: 'How long each date stays on screen when a time-lapse plays (Sir, video 10). ', min: 0.5, max: 5, step: 0.5, def: 1, unit: 's', live: true },
  { key: 'walk.cameraHeightM', label: 'Camera height (floor measuring)', info: 'Height of the camera above the floor, used by the rough floor measuring tool. Helmet camera on an average person: about 1.7 m. A 10 cm error here gives about a 6% error in every measurement.', min: 1.2, max: 2.2, step: 0.05, def: 1.7, unit: 'm', live: true },
  { key: 'walk.radiusM', label: 'Same-spot radius (compare, time-lapse)', info: "Views from two walks count as the same spot only if they are this close (Sir: 0.3 / 0.5 / 1 m). Too small hides real overlaps (paths agree to about 0.6–1 m locally); too big can pair views from both sides of a wall.", min: 0.3, max: 2, step: 0.1, def: 0.5, unit: 'm', live: true },
  { key: 'walk.autoSeconds', label: 'Auto-walk: time per view', info: 'How long auto-walk stays on each view before moving on.', min: 0.3, max: 3, step: 0.1, def: 0.9, unit: 's', live: true },
  { key: 'walk.spacingM', label: 'View spacing on the path', info: 'One 360 view is placed every this many metres. Applies to walks processed after the change.', min: 0.5, max: 3, step: 0.5, def: 1, unit: 'm', live: false },
  { key: 'walk.pinSeconds', label: 'Known point: how far it bends the path', info: 'A known point added in review corrects the path only this many seconds before and after it.', min: 5, max: 40, step: 5, def: 15, unit: 's', live: false },
  { key: 'walk.flagBelow', label: 'Flag positions below this confidence', info: 'Stretches where the system is less sure than this are shown amber and need review before they count as correct.', min: 30, max: 90, step: 5, def: 60, unit: '%', live: false },
]

function SettingRow({ d }: { d: (typeof WALK_SETTINGS)[number] }) {
  const [v, setV] = useTmSetting(d.key, d.def)
  return (
    <Stack direction="row" spacing={2} sx={(t) => ({ alignItems: 'center', p: 1.5, minHeight: 72, borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.6) })}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flex: '0 0 340px' }}>
        <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{d.label}</Typography>
        <InfoTip label={`About: ${d.label}`}>{d.info}</InfoTip>
      </Stack>
      <Slider aria-label={d.label} value={v} min={d.min} max={d.max} step={d.step} onChange={(_, x) => setV(x as number)} sx={{ flex: 1 }} />
      <Typography variant="body2" sx={{ width: 56, textAlign: 'right' }}>{v} {d.unit}</Typography>
      {!d.live && <NeutralChip label="Processing" />}
      <IconBtn label="Back to default" disabled={v === d.def} onClick={() => setV(d.def)}><RestartAltRoundedIcon fontSize="small" /></IconBtn>
    </Stack>
  )
}

export function useVideoFolder() {
  return usePreference<string>('tm.walk.videoFolder', DEFAULT_VIDEO_FOLDER, (v) => typeof v === 'string' && v.trim().length > 0)
}

/** Settings of one screen (rule: each screen's gear shows only that screen's settings). */
export function WalkSettings({ group }: { group: 'processing' | 'viewing' }) {
  return <Stack spacing={1}>{WALK_SETTINGS.filter((d) => d.live === (group === 'viewing')).map((d) => <SettingRow key={d.key} d={d} />)}</Stack>
}

/** Video folder setting (gear on the Videos step): where automatic uploads, manual transfers and uploads land. */
function VideoFolderDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [folder, setFolder] = useVideoFolder()
  const [draft, setDraft] = useState(folder)
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <FolderOpenOutlinedIcon />
        <Typography variant="h6" sx={{ flex: 1 }}>Video folder</Typography>
        <InfoTip label="About: Video folder">A network folder on the processing server. Automatic uploads from the camera, manual transfers from the memory card and videos uploaded here all land in it; the server lists it.</InfoTip>
      </DialogTitle>
      <DialogContent dividers>
        <TextField fullWidth size="small" value={draft} onChange={(e) => setDraft(e.target.value)} slotProps={{ input: { sx: { fontFamily: 'monospace' } } }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!draft.trim()} onClick={() => { setFolder(draft.trim()); onClose() }}>Save</Button>
      </DialogActions>
    </Dialog>
  )
}

/* ================================================================== Walk summary (how much was walked) */

function WalkSummaryCard({ path, drawing, onClose }: { path: PathPoint[]; drawing: WalkDrawing; onClose: () => void }) {
  const w = walkSummary(path, drawing)
  const pct = w.areaTotal ? Math.round((w.areaVisited / w.areaTotal) * 100) : 0
  const max = Math.max(1, ...w.rooms.map((r) => r.seconds))
  return (
    <Box sx={(t) => ({ position: 'absolute', left: 8, bottom: 8, zIndex: 3, width: 'min(330px, calc(100% - 16px))', maxHeight: 'calc(100% - 56px)', overflow: 'auto', p: 1.5, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.background.paper, 0.96), border: 1, borderColor: 'divider', boxShadow: 6 })}>
      <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: TOKENS.weight.medium, flex: 1 }}>Walk summary</Typography>
        <InfoTip label="About the walk summary">Worked out from the drawn path, so it is only as good as the path. Distance uses the drawing's scale, so it cannot check that scale. Green rooms were entered; red rooms were not.</InfoTip>
        <IconBtn label="Close summary" onClick={onClose}><CloseRoundedIcon fontSize="small" /></IconBtn>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, mb: 1.25 }}>
        {[
          [`${w.metres.toFixed(0)} m`, 'walked'],
          [fmtSec(w.seconds), 'time'],
          [`${w.speed.toFixed(1)} m/s`, 'average pace'],
          [`${w.roomsVisited}/${w.roomsTotal}`, 'rooms entered'],
          [`${pct}%`, `of floor (${w.areaVisited.toFixed(0)} of ${w.areaTotal.toFixed(0)} m²)`],
          [`${w.flaggedSeconds} s`, 'flagged'],
        ].map(([v, l]) => (
          <Box key={l} sx={(t) => ({ p: 1, borderRadius: `${TOKENS.radius.sm}px`, bgcolor: alpha(t.palette.primary.main, 0.06) })}>
            <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium, lineHeight: 1.1 }}>{v}</Typography>
            <Typography variant="caption" color="textSecondary">{l}</Typography>
          </Box>
        ))}
      </Box>
      {w.missed.length > 0 && (
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', mb: 1, alignItems: 'center' }}>
          <Typography variant="caption" color="textSecondary">Not entered:</Typography>
          {w.missed.map((m) => <Chip key={m} size="small" label={m} sx={{ bgcolor: alpha(S.danger, 0.12) }} />)}
        </Stack>
      )}
      <Typography variant="caption" color="textSecondary">Time in each area</Typography>
      <Stack spacing={0.5} sx={{ mt: 0.5 }}>
        {w.rooms.map((r) => (
          <Stack key={r.name} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography variant="caption" sx={{ width: 78 }} noWrap>{r.name}</Typography>
            <Box sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: alpha(S.success, 0.15) }}>
              <Box sx={{ width: `${(r.seconds / max) * 100}%`, height: '100%', borderRadius: 4, bgcolor: S.success }} />
            </Box>
            <Typography variant="caption" sx={{ width: 36, textAlign: 'right' }}>{fmtSec(r.seconds)}</Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  )
}
