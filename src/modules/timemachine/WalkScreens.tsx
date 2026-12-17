import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Alert, Box, Button, Checkbox, Chip, IconButton, LinearProgress, MenuItem, Slider, Stack, TextField, Tooltip, Typography, alpha } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import VideoFileOutlinedIcon from '@mui/icons-material/VideoFileOutlined'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import PlayCircleOutlineRoundedIcon from '@mui/icons-material/PlayCircleOutlineRounded'
import CloudDoneOutlinedIcon from '@mui/icons-material/CloudDoneOutlined'
import UsbRoundedIcon from '@mui/icons-material/UsbRounded'
import GpsFixedRoundedIcon from '@mui/icons-material/GpsFixedRounded'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import PublishRoundedIcon from '@mui/icons-material/PublishRounded'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import AddLocationAltOutlinedIcon from '@mui/icons-material/AddLocationAltOutlined'
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded'
import SkipPreviousRoundedIcon from '@mui/icons-material/SkipPreviousRounded'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import PauseRoundedIcon from '@mui/icons-material/PauseRounded'
import ThreeDRotationRoundedIcon from '@mui/icons-material/ThreeDRotationRounded'
import MapOutlinedIcon from '@mui/icons-material/MapOutlined'
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined'
import HourglassTopRoundedIcon from '@mui/icons-material/HourglassTopRounded'
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import type { View } from '../earth/panoramaMath'
import { NeutralChip, StatusChip } from '../../components/ui/figma'
import { TOKENS } from '../../theme/theme'
import { TmCard, TmViewer, useTmSetting } from './tmUi'
import InfoTip from '../tickets/InfoTip'
import LockRoundedIcon from '@mui/icons-material/LockRounded'
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded'
import InsightsRoundedIcon from '@mui/icons-material/InsightsRounded'
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { GLASS } from './tmPremise'
import { IconBtn, OptionCard, Titled, Wizard } from './tmWizard'
import { fileToPicture } from './SetupScreens'
import { COMPARE_COLOR, MAIN_COLOR, MapLegend, WalkMap } from './WalkMap'
import { CalendarPopover, RecordingDatePicker } from './tmCalendar'
import { MeasureTool, TapOverlay, type Dir } from './walkTools'
import { usePreference } from '../../state/PreferencesContext'
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined'
import {
  STEPS,
  UNITS_PER_M,
  WALK_CAMERAS,
  atSecond,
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
  type Calibration,
  type VideoDir,
  type KnownPoint,
  type PathPoint,
  type Walk,
  type WalkStatus,
  type WalkDrawing,
} from './walkData'

const S = TOKENS.status
const SPLIT_H = 'max(440px, calc(100vh - 330px))'
const VIEW_H = 'max(460px, calc(100vh - 250px))'
const norm = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180

const STATUS: Record<WalkStatus, { label: string; color: string; icon: React.ReactElement }> = {
  queued: { label: 'Waiting', color: '#8A94A0', icon: <HourglassTopRoundedIcon fontSize="small" /> },
  processing: { label: 'Processing', color: S.info, icon: <HourglassTopRoundedIcon fontSize="small" /> },
  review: { label: 'Needs review', color: S.warning, icon: <FlagOutlinedIcon fontSize="small" /> },
  published: { label: 'Published', color: S.success, icon: <CheckCircleRoundedIcon fontSize="small" /> },
  failed: { label: 'Failed', color: S.danger, icon: <ErrorOutlineRoundedIcon fontSize="small" /> },
}

/* ================================================================== shared: 50/50 split with a draggable splitter */

function SplitPane({ left, right, height, initial = 50 }: { left: ReactNode; right: ReactNode; height: string; initial?: number }) {
  const [pct, setPct] = useState(initial)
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
      <Box sx={{ flex: 1, minWidth: 0, position: 'relative' }}>{right}</Box>
    </Box>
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

export function WalksSetup() {
  const s = useWalks()
  const [screen, setScreen] = useState<{ kind: 'list' } | { kind: 'new' } | { kind: 'review'; id: string }>({ kind: 'list' })
  if (screen.kind === 'new') return <NewWalkWizard onDone={() => setScreen({ kind: 'list' })} />
  if (screen.kind === 'review') {
    const w = s.walks.find((x) => x.id === screen.id)
    if (w) return <ReviewWalk walk={w} onDone={() => setScreen({ kind: 'list' })} />
  }
  const waiting = s.files.filter((f) => !f.walkId).length
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
        {[
          { icon: <VideoFileOutlinedIcon />, n: waiting, label: 'Videos not processed', color: S.info },
          { icon: <HourglassTopRoundedIcon />, n: s.walks.filter((w) => w.status === 'queued' || w.status === 'processing').length, label: 'Being processed', color: '#8A94A0' },
          { icon: <FlagOutlinedIcon />, n: s.walks.filter((w) => w.status === 'review').length, label: 'Need review', color: S.warning },
          { icon: <CheckCircleRoundedIcon />, n: s.walks.filter((w) => w.status === 'published').length, label: 'Published', color: S.success },
        ].map((k) => (
          <Stack key={k.label} direction="row" spacing={1.5} sx={(t) => ({ flex: '1 1 200px', height: 76, alignItems: 'center', px: 2, borderRadius: `${TOKENS.radius.lg}px`, border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.7) })}>
            <Box sx={{ width: 40, height: 40, borderRadius: `${TOKENS.radius.md}px`, display: 'grid', placeItems: 'center', bgcolor: alpha(k.color, 0.15), color: k.color }}>{k.icon}</Box>
            <Box>
              <Typography variant="h5" sx={{ lineHeight: 1.1 }}>{k.n}</Typography>
              <Typography variant="caption" color="text.secondary">{k.label}</Typography>
            </Box>
          </Stack>
        ))}
      </Stack>
      <TmCard
        title={<Titled title="Walks" info="Each walk is one site visit (one or more videos). New walk: pick the drawing, pick or upload the video(s), mark the start or any known points (at least one), calibrate with two wall corners. The system then builds the path as a task. Review flagged stretches, then publish." />}
        actions={
          <>
            <IconBtn label="Reset demo data" onClick={walkActions.reset}><RestartAltRoundedIcon /></IconBtn>
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setScreen({ kind: 'new' })}>New walk</Button>
          </>
        }
        bodySx={{ p: 1 }}
      >
        {s.walks.length === 0 && <Typography color="text.secondary" sx={{ p: 2 }}>No walks yet. Press New walk.</Typography>}
        {s.walks.map((w) => {
          const st = STATUS[w.status]
          const files = s.files.filter((f) => w.files.includes(f.id))
          const drawing = s.drawings.find((d) => d.id === w.drawingId)
          const low = w.status !== 'queued' && w.status !== 'processing' ? walkPath(w).filter((p) => p.conf < 0.6).length : 0
          return (
            <Stack key={w.id} direction="row" spacing={2} sx={(t) => ({ alignItems: 'center', p: 1.25, minHeight: 72, borderRadius: `${TOKENS.radius.md}px`, '&:hover': { bgcolor: alpha(t.palette.primary.main, 0.04) } })}>
              <Box sx={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: alpha(st.color, 0.15), color: st.color, flexShrink: 0 }}>{st.icon}</Box>
              <Box sx={{ minWidth: 200, flex: '1 1 200px' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{fmtAt(w.at)}</Typography>
                <Typography variant="caption" color="text.secondary">{cameraName(files[0]?.serial ?? '')} · {files.length} video{files.length > 1 ? 's' : ''} · {drawing?.name}</Typography>
              </Box>
              <Box sx={{ flex: '2 1 260px' }}>
                {w.status === 'processing' || w.status === 'queued' ? (
                  <>
                    <Typography variant="caption" color="text.secondary">{w.status === 'queued' ? 'Waiting for the processing server' : `${stepOf(w.progress).label} · ${w.progress}%`}</Typography>
                    <LinearProgress variant={w.status === 'queued' ? 'indeterminate' : 'determinate'} value={w.progress} sx={{ height: 6, borderRadius: 3, mt: 0.5 }} />
                  </>
                ) : (
                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <StatusChip label={st.label} color={st.color} />
                    {low > 0 && <NeutralChip label={`${low} s flagged`} />}
                    {(() => { const n = w.pins.length + (w.known?.length ?? 0); return n > 0 && <NeutralChip label={`${n} known point${n > 1 ? 's' : ''}`} /> })()}
                    {w.calib && <NeutralChip label="Calibrated" />}
                    {files.some((f) => f.gps) && <Chip size="small" icon={<GpsFixedRoundedIcon />} label="GPS" />}
                  </Stack>
                )}
              </Box>
              <Stack direction="row" spacing={0.5}>
                {(w.status === 'review' || w.status === 'published') && <IconBtn label={w.status === 'review' ? 'Review and publish' : 'Open review'} onClick={() => setScreen({ kind: 'review', id: w.id })}><RateReviewOutlinedIcon /></IconBtn>}
                <IconBtn label="Delete walk" onClick={() => walkActions.remove(w.id)}><DeleteOutlineRoundedIcon /></IconBtn>
              </Stack>
            </Stack>
          )
        })}
      </TmCard>
      <VideoFolderCard />
    </Stack>
  )
}

/** Everything in the video folder (Settings): automatic uploads, manual transfers and uploads from here. */
function VideoFolderCard() {
  const s = useWalks()
  const [folder] = useVideoFolder()
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('todo')
  const ref = useRef<HTMLInputElement>(null)
  const rows = s.files.map((f) => ({ f, st: fileState(f, s.walks) })).filter(({ st }) => filter === 'all' || (filter === 'done' ? st.done : !st.done))
  const todo = s.files.filter((f) => !fileState(f, s.walks).done).length
  return (
    <TmCard
      title={<Titled title="Videos" info="Every video in the video folder, with whether it has been processed. Automatic uploads and manual transfers both land in this folder; Upload video copies a file from your computer into it. Change the folder in Settings (top right)." />}
      actions={
        <>
          <Chip icon={<FolderOpenOutlinedIcon />} label={folder} sx={{ fontFamily: 'monospace', maxWidth: 320 }} />
          <TextField select size="small" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} sx={{ width: 190 }} slotProps={{ htmlInput: { 'aria-label': 'Show videos' } }}>
            <MenuItem value="todo">Not processed ({todo})</MenuItem>
            <MenuItem value="done">Processed ({s.files.length - todo})</MenuItem>
            <MenuItem value="all">All ({s.files.length})</MenuItem>
          </TextField>
          <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => ref.current?.click()}>Upload video</Button>
          <input ref={ref} hidden type="file" accept=".insv,.mp4,.mov,video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) walkActions.addManualFile(f.name, f.size / 1e6); e.target.value = '' }} />
        </>
      }
      bodySx={{ p: 1 }}
    >
      {rows.length === 0 && <Typography color="text.secondary" sx={{ p: 2 }}>Nothing here.</Typography>}
      {rows.map(({ f, st }) => (
        <Stack key={f.id} direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', p: 1, minHeight: 56, borderBottom: 1, borderColor: 'divider' }}>
          <VideoFileOutlinedIcon color="action" />
          <Typography variant="body2" noWrap sx={{ fontFamily: 'monospace', flex: '1 1 260px', minWidth: 0 }}>{f.name}</Typography>
          <Chip size="small" icon={f.source === 'automatic' ? <CloudDoneOutlinedIcon /> : <UsbRoundedIcon />} label={f.source === 'automatic' ? 'Automatic upload' : 'Manual transfer'} />
          <NeutralChip label={f.at ? fmtAt(f.at) : 'Date-time missing'} />
          <NeutralChip label={`${cameraName(f.serial)} · ${fmtSec(f.seconds)}`} />
          <StatusChip label={st.label} color={st.done ? S.success : st.label === 'Processing' ? S.info : '#8A94A0'} />
        </Stack>
      ))}
    </TmCard>
  )
}

/* ================================================================== New walk: drawing → videos → known points → calibration → process */

type MarkMode = 'start' | 'end' | 'known'
const CAL_COLOR = '#FF6D00'

function NewWalkWizard({ onDone }: { onDone: () => void }) {
  const s = useWalks()
  const [drawingId, setDrawingId] = useState(s.drawings[0]?.id ?? '')
  const [picked, setPicked] = useState<string[]>([])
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
  const free = s.files.filter((f) => !f.walkId)
  const chosen = s.files.filter((f) => picked.includes(f.id)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
  const total = chosen.reduce((n, f) => n + f.seconds, 0) || 1
  const videoOk = chosen.length > 0 && chosen.every((f) => f.at && f.serial)
  // Where each video starts on the joined timeline (Sir, video 01: every video has its own known point).
  const bounds = chosen.reduce<{ f: (typeof chosen)[number]; from: number; to: number }[]>((acc, f) => [...acc, { f, from: acc.at(-1)?.to ?? 0, to: (acc.at(-1)?.to ?? 0) + f.seconds }], [])
  const marks = [...(start ? [start] : []), ...(end ? [end] : []), ...known]
  const missing = bounds.filter((b) => !marks.some((m) => m.t >= b.from && m.t <= b.to))
  const frame = atSecond(t)
  const place = (x: number, y: number) => {
    const p = { t: Math.round(t), x, y }
    if (mode === 'start') { setStart(p); setMode('known') } else if (mode === 'end') { setEnd(p); setMode('known') } else setKnown((k) => [...k.filter((q) => Math.abs(q.t - p.t) > 2), p].sort((a, b) => a.t - b.t))
  }
  // Calibration distance: from the drawing's scale when the drawing has one (vector drawing), else typed in.
  const hasScale = !drawing.src
  const drawnM = dA && dB ? Math.hypot(dA.x - dB.x, dA.y - dB.y) / UNITS_PER_M : 0
  const m = Number(metres)
  const calOk = !!(vA && vB && dA && dB && m > 0.2)
  const calib: Calibration | undefined = calOk && !skipCal ? { video: [vA!, vB!], drawing: [dA!, dB!], metres: m } : undefined
  const calFrame = atSecond(calT)
  const tapVideo = (d: Dir) => { const p = { t: Math.round(calT), ...d }; if (!vA || (vA && vB)) { setVA(p); setVB(null) } else setVB(p) }
  const tapDrawing = (x: number, y: number) => {
    if (!dA || (dA && dB)) { setDA({ x, y }); setDB(null); return }
    setDB({ x, y })
    if (hasScale) setMetres((Math.hypot(dA.x - x, dA.y - y) / UNITS_PER_M).toFixed(2))
  }
  const uploadDrawing = async (f: File) => {
    setUploading(true)
    try { setDrawingId(walkActions.addDrawing(f.name.replace(/\.[^.]+$/, ''), await fileToPicture(f))) } finally { setUploading(false) }
  }
  return (
    <Wizard
      title="New walk"
      onCancel={onDone}
      finishLabel="Start processing"
      onFinish={() => { walkActions.createWalk(drawing.id, chosen.map((f) => f.id), { start: start ?? undefined, end: end ?? undefined, known }, calib); onDone() }}
      steps={[
        {
          label: 'Drawing',
          icon: <PictureAsPdfOutlinedIcon />,
          info: 'Pick the drawing (plan) of the floor or area that was walked, or upload one (PDF, PNG, JPG).',
          ready: !!drawing,
          hint: 'Pick or upload a drawing',
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
              <Stack spacing={1.5} sx={{ flex: '1 1 260px', maxWidth: 360 }}>
                {s.drawings.map((d) => <OptionCard key={d.id} icon={<PictureAsPdfOutlinedIcon />} title={d.name} text={d.src ? 'Uploaded' : 'Sample'} selected={drawing?.id === d.id} onClick={() => setDrawingId(d.id)} />)}
                <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} disabled={uploading} onClick={() => drawRef.current?.click()} sx={{ height: 56 }}>{uploading ? 'Reading the file…' : 'Upload a drawing'}</Button>
                <input ref={drawRef} hidden type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadDrawing(f); e.target.value = '' }} />
              </Stack>
              <Box sx={(th) => ({ flex: '3 1 480px', height: 400, borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(th.palette.background.paper, 0.7) })}>
                {drawing && <WalkMap drawing={drawing} />}
              </Box>
            </Stack>
          ),
        },
        {
          label: 'Videos',
          icon: <VideoFileOutlinedIcon />,
          info: 'Pick the video(s) of this walk from the video folder (set in Settings, top right), or upload one: it is copied into the same folder. One walk can have several videos (card full, a stop): they are joined in time order. Date-time and camera are read from each file and can be corrected: compare and time-lapse depend on them.',
          ready: videoOk,
          hint: chosen.length ? 'Fill the missing date-time / camera' : 'Pick at least one video',
          content: (
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle2" sx={{ flex: 1 }}>Not processed yet ({free.length})</Typography>
                <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => videoRef.current?.click()}>Upload video</Button>
                <input ref={videoRef} hidden type="file" accept=".insv,.mp4,.mov,video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const id = walkActions.addManualFile(f.name, f.size / 1e6); setPicked((p) => [...p, id]) } e.target.value = '' }} />
              </Stack>
              {free.length === 0 && <Typography color="text.secondary">Every video in the folder is processed. Upload a new one.</Typography>}
              {free.map((f) => {
                const on = picked.includes(f.id)
                return (
                  <Stack key={f.id} direction="row" spacing={1.5} useFlexGap sx={(th) => ({ alignItems: 'center', flexWrap: 'wrap', p: 1, minHeight: 64, borderRadius: `${TOKENS.radius.md}px`, border: 2, borderColor: on ? th.palette.primary.main : th.palette.divider, bgcolor: on ? alpha(th.palette.primary.main, 0.05) : 'transparent' })}>
                    <Checkbox checked={on} onChange={() => setPicked((p) => (on ? p.filter((x) => x !== f.id) : [...p, f.id]))} slotProps={{ input: { 'aria-label': `Use ${f.name}` } }} />
                    <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontFamily: 'monospace' }}>{f.name}</Typography>
                      <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.5 }}>
                        <Chip size="small" icon={f.source === 'automatic' ? <CloudDoneOutlinedIcon /> : <UsbRoundedIcon />} label={f.source === 'automatic' ? 'Automatic upload' : 'Manual transfer'} />
                        <NeutralChip label={`${fmtSec(f.seconds)} · ${(f.sizeMB / 1000).toFixed(1)} GB`} />
                        {f.gps && <Chip size="small" icon={<GpsFixedRoundedIcon />} label="Has GPS" />}
                      </Stack>
                    </Box>
                    <TextField select size="small" label="Camera" value={f.serial} onChange={(e) => walkActions.updateFile(f.id, { serial: e.target.value })} sx={{ width: 190 }} error={on && !f.serial}>
                      {Object.entries(WALK_CAMERAS).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                      {f.serial && !WALK_CAMERAS[f.serial] && <MenuItem value={f.serial}>{cameraName(f.serial)}</MenuItem>}
                    </TextField>
                    <TextField type="datetime-local" size="small" label={f.at ? 'Date-time (from file)' : 'Date-time (missing)'} value={f.at ?? ''} error={!f.at} onChange={(e) => walkActions.updateFile(f.id, { at: e.target.value || null })} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 230 }} />
                  </Stack>
                )
              })}
              {chosen.length > 1 && <Alert severity="info">{chosen.length} videos will be joined in time order into one walk ({fmtSec(total)}).</Alert>}
              {chosen.some((f) => !f.at) && <Alert severity="warning" icon={<WarningAmberRoundedIcon />}>Camera clock was not set on a video. Enter its date-time: without it, compare and time-lapse can't place this walk.</Alert>}
            </Stack>
          ),
        },
        {
          label: 'Known points',
          icon: <PlaceOutlinedIcon />,
          info: "Tell the system where the walker was at one or more moments. If you know where the walk started, mark the start. If you don't, play the video until you recognise a place (a door, a corner, a numbered marker) and mark that moment instead. At least one point in every video. More points = more accurate path.",
          ready: marks.length > 0 && missing.length === 0,
          hint: marks.length ? `Add a point in ${missing.map((b) => `video ${bounds.indexOf(b) + 1}`).join(', ')}` : 'Mark at least one point',
          content: (
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Chip icon={<PlaceOutlinedIcon />} color={mode === 'start' ? 'success' : 'default'} variant={start ? 'filled' : 'outlined'} label={start ? `Start · ${fmtSec(start.t)}` : 'Start (if known)'} onClick={() => { setMode('start'); setT(start?.t ?? 0) }} onDelete={start ? () => setStart(null) : undefined} />
                <Chip icon={<FlagOutlinedIcon />} color={mode === 'end' ? 'error' : 'default'} variant={end ? 'filled' : 'outlined'} label={end ? `End · ${fmtSec(end.t)}` : 'End (if known)'} onClick={() => { setMode('end'); setT(end?.t ?? total) }} onDelete={end ? () => setEnd(null) : undefined} />
                <Chip icon={<AddLocationAltOutlinedIcon />} color={mode === 'known' ? 'info' : 'default'} label="Known point" onClick={() => setMode('known')} />
                {known.map((p) => <Chip key={p.t} size="small" icon={<PlaceOutlinedIcon />} label={fmtSec(p.t)} onClick={() => setT(p.t)} onDelete={() => setKnown((k) => k.filter((q) => q.t !== p.t))} />)}
                <Box sx={{ flex: 1 }} />
                <Typography variant="caption" color="text.secondary">Marking <strong>{mode === 'known' ? 'a known point' : mode}</strong> at {fmtSec(t)}: click the spot on the drawing.</Typography>
              </Stack>
              <SplitPane
                height={SPLIT_H}
                left={<WalkMap drawing={drawing} start={start ?? undefined} end={end ?? undefined} pins={known} onMapClick={place} />}
                right={<TmViewer src={pictureAt(frame.x, frame.y)} view={view} onViewChange={setView} height={SPLIT_H} fadeKey={pictureAt(frame.x, frame.y)} info={<><strong>Video {(bounds.findIndex((b) => t <= b.to) + 1) || 1}</strong> · {fmtSec(t)} of {fmtSec(total)}<br />Look around: find a place you can recognise on the drawing</>} />}
              />
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <IconBtn label="Go to the first second" onClick={() => setT(0)}><SkipPreviousRoundedIcon /></IconBtn>
                <Box sx={{ flex: 1 }}>
                  <Scrubber t={t} setT={setT} total={total} marks={[
                    ...bounds.slice(1).map((b, n) => ({ t: b.from, color: '#8A94A0', label: `Video ${n + 2} starts` })),
                    ...(start ? [{ t: start.t, color: S.success, label: 'Start' }] : []),
                    ...(end ? [{ t: end.t, color: S.danger, label: 'End' }] : []),
                    ...known.map((p) => ({ t: p.t, color: S.info, label: `Known point ${fmtSec(p.t)}` })),
                  ]} />
                </Box>
                <IconBtn label="Go to the last second" onClick={() => setT(total)}><SkipNextRoundedIcon /></IconBtn>
              </Stack>
              {bounds.length > 1 && missing.length > 0 && <Alert severity="info">Each video needs at least one point. Missing in: {missing.map((b) => `video ${bounds.indexOf(b) + 1} (${fmtSec(b.from)}–${fmtSec(b.to)})`).join(', ')}.</Alert>}
            </Stack>
          ),
        },
        {
          label: 'Calibration',
          icon: <StraightenRoundedIcon />,
          info: "Sir's calibration input: pick two wall corners you can see in the video (where the wall meets the floor), click them in the video as A and B, then click the same two corners on the drawing. The distance comes from the drawing and can be corrected. This sets the scale for every measurement on this walk.",
          ready: skipCal || calOk,
          hint: 'Mark A and B in the video and on the drawing, or skip',
          content: (
            <Stack spacing={1}>
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <StatusChip label={vA && vB ? 'Video: A and B marked' : vA ? 'Video: click B' : 'Video: click A'} color={vA && vB ? S.success : CAL_COLOR} />
                <StatusChip label={dA && dB ? 'Drawing: A and B marked' : dA ? 'Drawing: click B' : 'Drawing: click A'} color={dA && dB ? S.success : CAL_COLOR} />
                <TextField size="small" label="Real distance A–B" value={metres} onChange={(e) => setMetres(e.target.value)} disabled={skipCal} helperText={hasScale ? (drawnM ? `From the drawing: ${drawnM.toFixed(2)} m` : 'Filled from the drawing') : 'This drawing has no scale: type it from its dimensions'} slotProps={{ input: { endAdornment: <Typography variant="caption">m</Typography> } }} sx={{ width: 240 }} />
                <Box sx={{ flex: 1 }} />
                <Stack direction="row" sx={{ alignItems: 'center' }}>
                  <Checkbox checked={skipCal} onChange={(e) => setSkipCal(e.target.checked)} slotProps={{ input: { 'aria-label': 'Skip calibration' } }} />
                  <Typography variant="body2">Skip: no corners visible (measurements will be rough)</Typography>
                </Stack>
              </Stack>
              <SplitPane
                height={SPLIT_H}
                left={<WalkMap drawing={drawing} onMapClick={skipCal ? undefined : tapDrawing} marks={[...(dA ? [{ ...dA, label: 'A', color: CAL_COLOR }] : []), ...(dB ? [{ ...dB, label: 'B', color: CAL_COLOR }] : [])]} />}
                right={
                  <TmViewer src={pictureAt(calFrame.x, calFrame.y)} view={calView} onViewChange={setCalView} height={SPLIT_H} fadeKey={pictureAt(calFrame.x, calFrame.y)}
                    info={<><strong>{fmtSec(calT)}</strong> · click corner A, then B<br />Drag to look around</>}
                    overlay={<TapOverlay view={calView} onTap={skipCal ? undefined : tapVideo} lines marks={[...(vA && Math.abs(vA.t - calT) < 1 ? [{ dir: vA, label: 'A', color: CAL_COLOR }] : []), ...(vB && Math.abs(vB.t - calT) < 1 ? [{ dir: vB, label: 'B', color: CAL_COLOR }] : [])]} segLabels={m > 0 ? [`${m.toFixed(2)} m`] : undefined} />} />
                }
              />
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Box sx={{ flex: 1 }}><Scrubber t={calT} setT={(x) => { setCalT(x); if (vA && Math.abs(vA.t - x) > 1) { setVA(null); setVB(null) } }} total={total} marks={vA ? [{ t: vA.t, color: CAL_COLOR, label: 'Calibration frame' }] : []} /></Box>
              </Stack>
              <Alert severity="info">Pick both corners in the same moment of the video, close to the camera (within a few metres). Moving the video clears the corners.</Alert>
            </Stack>
          ),
        },
        {
          label: 'Process',
          icon: <PlayCircleOutlineRoundedIcon />,
          info: 'The system now builds the path from the original video. Your points are the first anchors; after that the path is pinned to every door, opening and numbered marker it recognises, so errors cannot build up. It runs as a task: you can close this page. Weak stretches come back flagged for review.',
          ready: true,
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
              <Box sx={(th) => ({ flex: '2 1 420px', height: 340, borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(th.palette.background.paper, 0.7) })}>
                <WalkMap drawing={drawing} start={start ?? undefined} end={end ?? undefined} pins={known} marks={calib ? [{ ...calib.drawing[0], label: 'A', color: CAL_COLOR }, { ...calib.drawing[1], label: 'B', color: CAL_COLOR }] : undefined} />
              </Box>
              <Stack spacing={1} sx={{ flex: '1 1 300px' }}>
                <NeutralChip label={drawing.name} />
                {chosen.map((f) => <NeutralChip key={f.id} label={`${f.name} · ${fmtAt(f.at)}`} />)}
                <NeutralChip label={`${marks.length} known point${marks.length > 1 ? 's' : ''}${start ? ' (incl. start)' : ' (start not known)'}`} />
                <NeutralChip label={calib ? `Calibrated: A–B = ${calib.metres.toFixed(2)} m` : 'Not calibrated: measurements rough'} />
                {chosen.some((f) => f.gps) && <Chip icon={<GpsFixedRoundedIcon />} label="GPS found: used where it helps" sx={{ alignSelf: 'flex-start' }} />}
                <Typography variant="subtitle2" sx={{ pt: 1 }}>The task will:</Typography>
                {STEPS.map((x, i) => <Typography key={x.label} variant="body2" color="text.secondary">{i + 1}. {x.label}</Typography>)}
              </Stack>
            </Stack>
          ),
        },
      ]}
    />
  )
}

/* ================================================================== Review: flagged stretches, known points, publish */

function ReviewWalk({ walk, onDone }: { walk: Walk; onDone: () => void }) {
  const s = useWalks()
  const drawing = s.drawings.find((d) => d.id === walk.drawingId) ?? s.drawings[0]
  const path = useMemo(() => walkPath(walk), [walk])
  const total = path.at(-1)?.t ?? 1
  const [t, setT] = useState(path.find((p) => p.conf < 0.6)?.t ?? 0)
  const [adding, setAdding] = useState(false)
  const [view, setView] = useState<View>({ yaw: 0, pitch: -5, fov: 75 })
  const at = path[Math.max(0, Math.min(path.length - 1, Math.round(t)))]
  const frame = atSecond(t)
  const low = path.filter((p) => p.conf < 0.6)
  const nextFlag = () => { const n = low.find((p) => p.t > t + 1) ?? low[0]; if (n) setT(n.t) }
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <IconBtn label="Back to walks" onClick={onDone}><ArrowBackRoundedIcon /></IconBtn>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Review · {fmtAt(walk.at)}</Typography>
        <StatusChip label={STATUS[walk.status].label} color={STATUS[walk.status].color} />
        {low.length > 0 ? <StatusChip label={`${low.length} s flagged`} color={S.warning} /> : <StatusChip label="Nothing flagged" color={S.success} />}
        <Titled title="" info="Amber dashed = the system is not sure where the walker was (e.g. a dark stretch). Move the video to a moment in that stretch, press Add known point and click where the walker really was. A known point corrects the path only within about 15 seconds around it. Sir: 1–2 extra known points are allowed." />
        <Box sx={{ flex: 1 }} />
        <IconBtn label="Go to the next flagged stretch" disabled={!low.length} onClick={nextFlag}><FlagOutlinedIcon /></IconBtn>
        <Button variant={adding ? 'contained' : 'outlined'} color="info" startIcon={<AddLocationAltOutlinedIcon />} onClick={() => setAdding((a) => !a)}>{adding ? 'Click the drawing…' : 'Add known point'}</Button>
        <Button variant="contained" startIcon={<PublishRoundedIcon />} disabled={walk.status === 'published'} onClick={() => { walkActions.publish(walk.id); onDone() }}>{walk.status === 'published' ? 'Published' : low.length ? 'Publish anyway' : 'Publish'}</Button>
      </Stack>
      <SplitPane
        height={SPLIT_H}
        left={<><MapLegend review flags={low.length > 0} start={!!walk.start} end={!!walk.end} pins={walk.pins.length + (walk.known?.length ?? 0) > 0} doors={!!drawing.doors?.length} outdoor={!!drawing.rooms?.some((r) => r.outdoor)} /><WalkMap drawing={drawing} path={path} at={at} yaw={view.yaw} fov={view.fov} start={walk.start} end={walk.end} pins={[...(walk.known ?? []), ...walk.pins]} onMapClick={adding ? (x, y) => { walkActions.addPin(walk.id, { t: Math.round(t), x, y }); setAdding(false) } : undefined} onPointClick={adding ? undefined : (p) => setT(p.t)} /></>}
        right={<TmViewer src={pictureAt(frame.x, frame.y)} view={view} onViewChange={setView} height={SPLIT_H} fadeKey={pictureAt(frame.x, frame.y)} info={<><strong>{fmtSec(t)}</strong> · {roomAt(at.x, at.y, drawing)?.name ?? '—'}<br />{at.conf < 0.6 ? 'Flagged: position not sure' : 'Position sure'}</>} />}
      />
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Box sx={{ flex: 1 }}><Scrubber t={t} setT={setT} total={total} path={path} marks={walk.pins.map((p) => ({ t: p.t, color: S.info, label: `Known point ${fmtSec(p.t)}` }))} /></Box>
        {walk.pins.map((p) => <Chip key={p.t} size="small" icon={<PlaceOutlinedIcon />} label={fmtSec(p.t)} onClick={() => setT(p.t)} onDelete={() => walkActions.removePin(walk.id, p.t)} />)}
      </Stack>
    </Stack>
  )
}

/* ================================================================== Monitoring: Street View walkthrough */

/** Arrows to the next / previous view points and to crossing points of the walk, at their real direction. */
function PathArrows({ path, i, yaw, onGo }: { path: PathPoint[]; i: number; yaw: number; onGo: (i: number) => void }) {
  const here = path[i]
  const [size] = useTmSetting('walk.arrowSize', 54)
  const [opacity] = useTmSetting('walk.arrowOpacity', 75)
  const targets = useMemo(() => {
    const out: { j: number; kind: string }[] = []
    if (path[i + 1]) out.push({ j: i + 1, kind: 'Forward' })
    if (path[i - 1]) out.push({ j: i - 1, kind: 'Back' })
    // Junctions: other moments of the walk within 1.5 m (TM-FR-09-07).
    path.forEach((p) => { if (Math.abs(p.t - here.t) > 4 && Math.hypot(p.x - here.x, p.y - here.y) < 1.5 * UNITS_PER_M && !out.some((o) => Math.abs(path[o.j].t - p.t) < 4)) out.push({ j: p.i, kind: 'Junction' }) })
    return out.slice(0, 5)
  }, [path, i, here])
  return (
    <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 90, height: 120, pointerEvents: 'none', zIndex: 2 }}>
      {targets.map(({ j, kind }) => {
        const p = path[j]
        const bearing = (Math.atan2(p.x - here.x, -(p.y - here.y)) * 180) / Math.PI
        const d = norm(bearing - yaw)
        const x = 50 + Math.max(-45, Math.min(45, d / 2))
        return (
          <Box key={j} component="button" aria-label={`${kind}: go to ${fmtSec(p.t)}`} title={kind} onClick={() => onGo(j)}
            sx={{ pointerEvents: 'auto', position: 'absolute', left: `${x}%`, top: kind === 'Junction' ? 50 : 20, transform: `translate(-50%, 0) perspective(200px) rotateX(55deg) rotate(${d}deg)`, width: size, height: size, border: 0, borderRadius: '50%', cursor: 'pointer', bgcolor: kind === 'Junction' ? `rgba(124,77,255,${opacity / 100})` : `rgba(255,255,255,${opacity / 100})`, color: TOKENS.light.header, display: 'grid', placeItems: 'center', fontSize: size * 0.55, fontWeight: 900, boxShadow: '0 4px 14px rgba(0,0,0,0.45)', '&:hover': { bgcolor: '#FFFFFF' } }}>
            ▲
          </Box>
        )
      })}
    </Box>
  )
}

export function WalkthroughScreen() {
  const s = useWalks()
  const published = useMemo(() => s.walks.filter((w) => w.status === 'published').sort((a, b) => a.at.localeCompare(b.at)), [s.walks])
  const walkOnDay = (d: string) => published.find((w) => w.at.startsWith(d))
  const days = useMemo(() => [...new Set(published.map((w) => w.at.slice(0, 10)))], [published])
  const [wid, setWid] = useState(published.at(-1)?.id ?? '')
  const walk = published.find((w) => w.id === wid) ?? published.at(-1)
  const path = useMemo(() => (walk ? walkPath(walk) : []), [walk])
  const [cid, setCid] = useState<string | null>(null)
  const other = cid && cid !== walk?.id ? published.find((w) => w.id === cid) : undefined
  const path2 = useMemo(() => (other ? walkPath(other) : []), [other])
  const [radius] = useTmSetting('walk.radiusM', 0.5)
  const [i, setI] = useState(0)
  const [view, setView] = useState<View>({ yaw: 0, pitch: -5, fov: 70 })
  const [view2, setView2] = useState<View>({ yaw: 0, pitch: -5, fov: 70 })
  const [locked, setLocked] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [map3d, setMap3d] = useState(false)
  const [plusAt, setPlusAt] = useState<HTMLElement | null>(null)
  const [speed] = useTmSetting('walk.autoSeconds', 0.9)
  const [camH] = useTmSetting('walk.cameraHeightM', 1.7)
  const [showSummary, setShowSummary] = useState(false)
  const [measuring, setMeasuring] = useState(false)
  const [dotEvery] = useTmSetting('walk.dotEvery', 1)
  const k = Math.min(i, Math.max(0, path.length - 1))
  useEffect(() => {
    if (!playing) return
    const h = window.setInterval(() => setI((x) => (x < path.length - 1 ? x + 1 : (setPlaying(false), x))), speed * 1000)
    return () => window.clearInterval(h)
  }, [playing, path.length, speed])
  if (!walk) return <TmCard title="Walkthrough"><Typography color="text.secondary">No published walks yet. Process and publish one in Time Machine Setup → Walks.</Typography></TmCard>
  const drawing = s.drawings.find((d) => d.id === walk.drawingId) ?? s.drawings[0]
  const p = path[k]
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
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Box sx={{ width: 12, height: 12, borderRadius: '50%', bgcolor: MAIN_COLOR }} />
        <RecordingDatePicker title="Walk" value={walk.at.slice(0, 10)} days={days} onChange={(d) => { const w = walkOnDay(d); if (w) { setWid(w.id); setI(0); setPlaying(false); if (cid === w.id) setCid(null) } }} />
        {other && (
          <>
            <Typography variant="body2" color="text.secondary">compared with</Typography>
            <Chip label={fmtAt(other.at)} onDelete={() => setCid(null)} sx={{ bgcolor: alpha(COMPARE_COLOR, 0.15), '& .MuiChip-label': { fontWeight: 600 } }} icon={<Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: COMPARE_COLOR, ml: '8px !important' }} />} />
            {!both && <NeutralChip label={`Not recorded here that day (nearest ${Number.isFinite(m!.metres) ? `${m!.metres.toFixed(1)} m` : '—'})`} />}
            {both && <IconBtn label={locked ? 'Locked: both turn together (click to unlock)' : 'Unlocked: each turns alone (click to lock)'} active={locked} onClick={() => { if (locked) setView2(view); setLocked((l) => !l) }}>{locked ? <LockRoundedIcon /> : <LockOpenRoundedIcon />}</IconBtn>}
          </>
        )}
        <NeutralChip label={`${drawing.name} · ${cameraName(files[0]?.serial ?? '')}`} />
        <Titled title="" info={`Street View on the drawing. Drag the picture to look around: the cone on the map turns with you. Arrows or a dot on the map move you. Press + to compare with another day (green dates have a walk): its path is drawn in blue and its view opens next to yours wherever it passed within ${radius} m of you. Elsewhere it stays hidden.`} />
        <Box sx={{ flex: 1 }} />
        <IconBtn label="Walk summary: how much was walked and covered" active={showSummary} onClick={() => setShowSummary((x) => !x)}><InsightsRoundedIcon /></IconBtn>
        <IconBtn label={walk.calib ? 'Measure length and area (calibrated)' : 'Measure length and area (not calibrated: rough)'} active={measuring} onClick={() => { setMeasuring((x) => !x); setPlaying(false) }}><StraightenRoundedIcon /></IconBtn>
        <IconBtn label={map3d ? 'Flat map (north up)' : '3D map (the way you look is up)'} active={map3d} onClick={() => setMap3d((x) => !x)}>{map3d ? <MapOutlinedIcon /> : <ThreeDRotationRoundedIcon />}</IconBtn>
      </Stack>
      <SplitPane
        height={VIEW_H}
        initial={36}
        left={<><WalkMap drawing={drawing} path={path} path2={other ? path2 : undefined} at={p} at2={m?.q} yaw={view.yaw} fov={view.fov} mode3d={map3d} onPointClick={map3d ? undefined : (q) => go(q.i - path[0].i)} showDots={!map3d} dotEvery={dotEvery} start={walk.start} end={walk.end} pins={[...(walk.known ?? []), ...walk.pins]} visited={showSummary ? walkSummary(path, drawing).rooms.map((r) => r.name) : undefined} />{showSummary && <WalkSummaryCard path={path} drawing={drawing} onClose={() => setShowSummary(false)} />}<MapLegend compare={!!other} flags={path.some((q) => q.conf < 0.6)} start={!!walk.start} end={!!walk.end} pins={walk.pins.length + (walk.known?.length ?? 0) > 0} doors={!!drawing.doors?.length} outdoor={!!drawing.rooms?.some((r) => r.outdoor)} /></>}
        right={
          <Box sx={{ position: 'relative', display: 'flex', gap: both ? 1 : 0, height: VIEW_H }}>
            <Box sx={{ flex: 1, minWidth: 0, position: 'relative', transition: 'flex 300ms' }}>
              <TmViewer src={pictureAt(truth.x, truth.y)} filter={dateLook(walk.at)} view={view} onViewChange={setView} height={VIEW_H} fadeKey={pictureAt(truth.x, truth.y)}
                info={<><strong>{fmtAt(walk.at)}</strong> · {roomAt(p.x, p.y, drawing)?.name ?? '—'}<br />{fmtSec(p.t)} · view {k + 1} of {path.length}</>}
                overlay={measuring ? <MeasureTool key={k} view={view} heightM={camH} scale={calibScale(walk.calib, camH)} calibrated={!!walk.calib} onClose={() => setMeasuring(false)} /> : <PathArrows path={path} i={k} yaw={view.yaw} onGo={(j) => go(j - path[0].i)} />} />
            </Box>
            <Box sx={{ flex: both ? 1 : 0, width: both ? 'auto' : 0, minWidth: 0, overflow: 'hidden', transition: 'flex 300ms', position: 'relative', outline: both ? `3px solid ${COMPARE_COLOR}` : 'none', borderRadius: `${TOKENS.radius.md}px` }}>
              {both && truth2 && (
                <TmViewer src={pictureAt(truth2.x, truth2.y)} filter={dateLook(other!.at)} view={v2} onViewChange={setV2} height={VIEW_H} fadeKey={pictureAt(truth2.x, truth2.y)}
                  info={<><strong>{fmtAt(other!.at)}</strong><br />{m!.metres.toFixed(2)} m from your spot</>} />
              )}
            </Box>
            <Tooltip title={compareDays.length ? 'Compare with another day' : 'No other day has a walk on this drawing'}>
              <span style={{ position: 'absolute', right: 20, bottom: 84, zIndex: 4 }}>
                <IconButton aria-label="Compare with another day" disabled={!compareDays.length} onClick={(e) => setPlusAt(e.currentTarget)}
                  sx={{ width: 60, height: 60, bgcolor: 'primary.main', color: '#FFFFFF', boxShadow: '0 6px 18px rgba(0,0,0,0.45)', '&:hover': { bgcolor: 'primary.dark' }, '&.Mui-disabled': { bgcolor: 'action.disabledBackground' } }}>
                  <AddRoundedIcon sx={{ fontSize: 34 }} />
                </IconButton>
              </span>
            </Tooltip>
            <CalendarPopover title="Compare with which day?" anchor={plusAt} onClose={() => setPlusAt(null)} days={compareDays} value={other?.at.slice(0, 10)} onPick={(d) => { const w = walkOnDay(d); if (w) { setCid(w.id); setView2(view) } setPlusAt(null) }} />
            <Box sx={{ ...GLASS, position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 16, borderRadius: `${TOKENS.radius.pill}px`, px: 1.5, py: 0.5, zIndex: 3 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <IconBtn label="Previous view" onClick={() => go(k - 1)}><SkipPreviousRoundedIcon sx={{ color: '#FFFFFF' }} /></IconBtn>
                <IconBtn label={playing ? 'Pause' : 'Auto-walk'} onClick={() => setPlaying((x) => !x)}>{playing ? <PauseRoundedIcon sx={{ color: '#FFFFFF' }} /> : <PlayArrowRoundedIcon sx={{ color: '#FFFFFF' }} />}</IconBtn>
                <IconBtn label="Next view" onClick={() => go(k + 1)}><SkipNextRoundedIcon sx={{ color: '#FFFFFF' }} /></IconBtn>
                <Slider aria-label="Position on the walk" value={k} min={0} max={path.length - 1} onChange={(_, v) => go(v as number)} sx={{ width: 200, color: '#FFFFFF' }} />
              </Stack>
            </Box>
          </Box>
        }
      />
    </Stack>
  )
}

/* ================================================================== Settings for walks */

const WALK_SETTINGS: { key: string; label: string; info: string; min: number; max: number; step: number; def: number; unit: string; live: boolean }[] = [
  { key: 'walk.splitMin', label: 'Splitter: smallest map width', info: 'How narrow the drawing side can be dragged (Sir: 5 or 10% of the width).', min: 0, max: 30, step: 5, def: 10, unit: '%', live: true },
  { key: 'walk.splitMax', label: 'Splitter: largest map width', info: 'How wide the drawing side can be dragged (Sir: 90, 95 or 100%).', min: 70, max: 100, step: 5, def: 90, unit: '%', live: true },
  { key: 'walk.dotEvery', label: 'Path dots: one every', info: 'A dot on the drawing for every this many seconds of video. Each dot is a 360 view you can click (Sir, video 04).', min: 1, max: 10, step: 1, def: 1, unit: 's', live: true },
  { key: 'walk.arrowSize', label: 'Arrows in the view: size', info: 'Size of the Street View arrows in the 360 view (Sir, video 05).', min: 32, max: 90, step: 2, def: 54, unit: 'px', live: true },
  { key: 'walk.arrowOpacity', label: 'Arrows in the view: opacity', info: 'How see-through the arrows are.', min: 20, max: 100, step: 5, def: 75, unit: '%', live: true },
  { key: 'walk.lapseSeconds', label: 'Time-lapse: time per date', info: 'How long each date stays on screen when a time-lapse plays (Sir, video 10). Time-lapse comes in release 1c.', min: 0.5, max: 5, step: 0.5, def: 1, unit: 's', live: true },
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
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{d.label}</Typography>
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

export function WalkSettings() {
  const [folder, setFolder] = useVideoFolder()
  const [draft, setDraft] = useState(folder)
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={2} useFlexGap sx={(t) => ({ alignItems: 'center', flexWrap: 'wrap', p: 1.5, minHeight: 72, borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.6) })}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flex: '0 0 340px' }}>
          <FolderOpenOutlinedIcon fontSize="small" />
          <Typography variant="body2" sx={{ fontWeight: 600 }}>Video folder</Typography>
          <InfoTip label="About: Video folder">The folder on the processing server where every walk video lands: automatic uploads from the camera, manual transfers from the memory card, and videos uploaded here. The Walks page lists what is in it and what is processed.</InfoTip>
        </Stack>
        <TextField size="small" value={draft} onChange={(e) => setDraft(e.target.value)} sx={{ flex: '1 1 260px' }} slotProps={{ input: { sx: { fontFamily: 'monospace' } } }} />
        <Button variant="contained" disabled={!draft.trim() || draft === folder} onClick={() => setFolder(draft.trim())}>Save</Button>
      </Stack>
      {WALK_SETTINGS.map((d) => <SettingRow key={d.key} d={d} />)}
    </Stack>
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
        <Typography variant="subtitle2" sx={{ fontWeight: 700, flex: 1 }}>Walk summary</Typography>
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
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.1 }}>{v}</Typography>
            <Typography variant="caption" color="text.secondary">{l}</Typography>
          </Box>
        ))}
      </Box>
      {w.missed.length > 0 && (
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', mb: 1, alignItems: 'center' }}>
          <Typography variant="caption" color="text.secondary">Not entered:</Typography>
          {w.missed.map((m) => <Chip key={m} size="small" label={m} sx={{ bgcolor: alpha(S.danger, 0.12) }} />)}
        </Stack>
      )}
      <Typography variant="caption" color="text.secondary">Time in each area</Typography>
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
