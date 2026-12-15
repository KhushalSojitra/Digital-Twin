import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Alert, Box, Button, Checkbox, Chip, LinearProgress, MenuItem, Slider, Stack, TextField, Typography, alpha } from '@mui/material'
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
import NearMeOutlinedIcon from '@mui/icons-material/NearMeOutlined'
import { GLASS } from './tmPremise'
import { IconBtn, OptionCard, Titled, Wizard } from './tmWizard'
import { fileToPicture } from './SetupScreens'
import { WalkMap } from './WalkMap'
import {
  STEPS,
  UNITS_PER_M,
  WALK_CAMERAS,
  atSecond,
  dateLook,
  matchAt,
  cameraName,
  fmtAt,
  fmtSec,
  pictureAt,
  roomAt,
  stepOf,
  walkActions,
  walkPath,
  useWalks,
  type KnownPoint,
  type PathPoint,
  type Walk,
  type WalkStatus,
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
  const host = useRef<HTMLDivElement>(null)
  const drag = (e: React.PointerEvent) => {
    e.preventDefault()
    const move = (ev: PointerEvent) => {
      const r = host.current?.getBoundingClientRect()
      if (r) setPct(Math.min(90, Math.max(10, ((ev.clientX - r.left) / r.width) * 100)))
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
          { icon: <VideoFileOutlinedIcon />, n: waiting, label: 'Videos waiting for a start point', color: S.info },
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
        title={<Titled title="Walks" info="Each walk is one site visit (one or more videos). Steps: pick the drawing, pick or upload the video, mark where the walk started. The system then builds the path as a task. Review flagged stretches, then publish." />}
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
                    {w.pins.length > 0 && <NeutralChip label={`${w.pins.length} known point${w.pins.length > 1 ? 's' : ''}`} />}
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
    </Stack>
  )
}

/* ================================================================== New walk: drawing → video → start point → confirm */

function NewWalkWizard({ onDone }: { onDone: () => void }) {
  const s = useWalks()
  const [drawingId, setDrawingId] = useState(s.drawings[0]?.id ?? '')
  const [picked, setPicked] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [t, setT] = useState(0)
  const [marking, setMarking] = useState<'start' | 'end'>('start')
  const [start, setStart] = useState<KnownPoint | null>(null)
  const [end, setEnd] = useState<KnownPoint | null>(null)
  const [view, setView] = useState<View>({ yaw: 0, pitch: -5, fov: 75 })
  const drawRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLInputElement>(null)
  const drawing = s.drawings.find((d) => d.id === drawingId) ?? s.drawings[0]
  const free = s.files.filter((f) => !f.walkId)
  const chosen = s.files.filter((f) => picked.includes(f.id)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
  const total = chosen.reduce((n, f) => n + f.seconds, 0) || 1
  const videoOk = chosen.length > 0 && chosen.every((f) => f.at && f.serial)
  const frame = atSecond(t)
  const place = (x: number, y: number) => {
    if (marking === 'start') { setStart({ t, x, y }); setMarking('end') } else setEnd({ t, x, y })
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
      onFinish={() => { walkActions.createWalk(drawing.id, chosen.map((f) => f.id), start!, end ?? undefined); onDone() }}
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
          label: 'Video',
          icon: <VideoFileOutlinedIcon />,
          info: 'Pick the video(s) of this walk. Videos arrive by automatic upload or manual transfer. One walk can have several videos (memory card full, a stop): pick them all, they are joined in time order. The original camera video is used for processing. Date-time and camera are needed: compare and time-lapse depend on them.',
          ready: videoOk,
          hint: chosen.length ? 'Fill the missing date-time / camera' : 'Pick at least one video',
          content: (
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle2" sx={{ flex: 1 }}>Received videos ({free.length})</Typography>
                <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => videoRef.current?.click()}>Upload from computer</Button>
                <input ref={videoRef} hidden type="file" accept=".insv,.mp4,.mov,video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const id = walkActions.addManualFile(f.name, f.size / 1e6); setPicked((p) => [...p, id]) } e.target.value = '' }} />
              </Stack>
              {free.length === 0 && <Typography color="text.secondary">No new videos. Upload one from your computer.</Typography>}
              {free.map((f) => {
                const on = picked.includes(f.id)
                return (
                  <Stack key={f.id} direction="row" spacing={1.5} sx={(th) => ({ alignItems: 'center', p: 1, minHeight: 64, borderRadius: `${TOKENS.radius.md}px`, border: 2, borderColor: on ? th.palette.primary.main : th.palette.divider, bgcolor: on ? alpha(th.palette.primary.main, 0.05) : 'transparent' })}>
                    <Checkbox checked={on} onChange={() => setPicked((p) => (on ? p.filter((x) => x !== f.id) : [...p, f.id]))} slotProps={{ input: { 'aria-label': `Use ${f.name}` } }} />
                    <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontFamily: 'monospace' }}>{f.name}</Typography>
                      <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.5 }}>
                        <Chip size="small" icon={f.source === 'automatic' ? <CloudDoneOutlinedIcon /> : <UsbRoundedIcon />} label={f.source === 'automatic' ? 'Automatic upload' : 'Manual transfer'} />
                        <NeutralChip label={`${fmtSec(f.seconds)} · ${(f.sizeMB / 1000).toFixed(1)} GB`} />
                        {f.gps && <Chip size="small" icon={<GpsFixedRoundedIcon />} label="Has GPS" />}
                      </Stack>
                    </Box>
                    {f.serial ? <NeutralChip label={cameraName(f.serial)} /> : (
                      <TextField select size="small" label="Camera" value="" onChange={(e) => walkActions.updateFile(f.id, { serial: e.target.value })} sx={{ width: 180 }} error={on}>
                        {Object.entries(WALK_CAMERAS).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                      </TextField>
                    )}
                    {f.at ? <NeutralChip label={fmtAt(f.at)} /> : (
                      <TextField type="datetime-local" size="small" label="Date-time (missing)" error onChange={(e) => e.target.value && walkActions.updateFile(f.id, { at: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ width: 220 }} />
                    )}
                  </Stack>
                )
              })}
              {chosen.length > 1 && <Alert severity="info">{chosen.length} videos will be joined in time order into one walk ({fmtSec(total)}).</Alert>}
              {chosen.some((f) => !f.at) && <Alert severity="warning" icon={<WarningAmberRoundedIcon />}>Camera clock was not set on a video. Enter its date-time: without it, compare and time-lapse can't place this walk.</Alert>}
            </Stack>
          ),
        },
        {
          label: 'Start point',
          icon: <PlaceOutlinedIcon />,
          info: "Watch the video and find where the walker stood. Move the video to the start moment, then click that spot on the drawing. If you know where it ended, mark the end too (optional). This is Sir's process: start (and end) marked after the walk by someone watching the video.",
          ready: !!start,
          hint: 'Click the start spot on the drawing',
          content: (
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Chip icon={<PlaceOutlinedIcon />} color={marking === 'start' ? 'success' : 'default'} label={start ? `Start · ${fmtSec(start.t)}` : 'Mark start'} onClick={() => { setMarking('start'); if (start) setT(start.t) }} onDelete={start ? () => { setStart(null); setMarking('start') } : undefined} />
                <Chip icon={<FlagOutlinedIcon />} color={marking === 'end' ? 'error' : 'default'} label={end ? `End · ${fmtSec(end.t)}` : 'Mark end (optional)'} onClick={() => { setMarking('end'); setT(end?.t ?? total) }} onDelete={end ? () => setEnd(null) : undefined} />
                <Typography variant="caption" color="text.secondary">Now marking: <strong>{marking === 'start' ? 'start' : 'end'}</strong> at {fmtSec(t)}. Click the spot on the drawing.</Typography>
              </Stack>
              <SplitPane
                height={SPLIT_H}
                left={<WalkMap drawing={drawing} start={start ?? undefined} end={end ?? undefined} onMapClick={place} pending={{ x: (marking === 'start' ? start : end)?.x ?? -100, y: (marking === 'start' ? start : end)?.y ?? -100, color: marking === 'start' ? S.success : S.danger }} />}
                right={<TmViewer src={pictureAt(frame.x, frame.y)} view={view} onViewChange={setView} height={SPLIT_H} fadeKey={pictureAt(frame.x, frame.y)} info={<><strong>Video</strong> · {fmtSec(t)} of {fmtSec(total)}<br />{chosen[0] ? fmtAt(chosen[0].at) : ''}</>} />}
              />
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <IconBtn label="Go to the first second" onClick={() => setT(0)}><SkipPreviousRoundedIcon /></IconBtn>
                <Box sx={{ flex: 1 }}><Scrubber t={t} setT={setT} total={total} marks={[...(start ? [{ t: start.t, color: S.success, label: 'Start' }] : []), ...(end ? [{ t: end.t, color: S.danger, label: 'End' }] : [])]} /></Box>
                <IconBtn label="Go to the last second" onClick={() => setT(total)}><SkipNextRoundedIcon /></IconBtn>
              </Stack>
            </Stack>
          ),
        },
        {
          label: 'Process',
          icon: <PlayCircleOutlineRoundedIcon />,
          info: 'The system now builds the path. It runs as a task: you can close this page. When it is done, the walk shows "Needs review" or "Published" in the list.',
          ready: true,
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
              <Box sx={(th) => ({ flex: '2 1 420px', height: 340, borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(th.palette.background.paper, 0.7) })}>
                <WalkMap drawing={drawing} start={start ?? undefined} end={end ?? undefined} />
              </Box>
              <Stack spacing={1} sx={{ flex: '1 1 300px' }}>
                <NeutralChip label={drawing.name} />
                {chosen.map((f) => <NeutralChip key={f.id} label={`${f.name} · ${fmtAt(f.at)}`} />)}
                <NeutralChip label={`Start at ${fmtSec(start?.t ?? 0)}${end ? ` · end at ${fmtSec(end.t)}` : ' · no end point'}`} />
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
        left={<WalkMap drawing={drawing} path={path} at={at} yaw={view.yaw} fov={view.fov} start={walk.start} end={walk.end} pins={walk.pins} onMapClick={adding ? (x, y) => { walkActions.addPin(walk.id, { t: Math.round(t), x, y }); setAdding(false) } : undefined} onPointClick={adding ? undefined : (p) => setT(p.t)} />}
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
            sx={{ pointerEvents: 'auto', position: 'absolute', left: `${x}%`, top: kind === 'Junction' ? 50 : 20, transform: `translate(-50%, 0) perspective(200px) rotateX(55deg) rotate(${d}deg)`, width: 54, height: 54, border: 0, borderRadius: '50%', cursor: 'pointer', bgcolor: kind === 'Junction' ? 'rgba(124,77,255,0.7)' : 'rgba(255,255,255,0.75)', color: TOKENS.light.header, display: 'grid', placeItems: 'center', fontSize: 30, fontWeight: 900, boxShadow: '0 4px 14px rgba(0,0,0,0.45)', '&:hover': { bgcolor: '#FFFFFF' } }}>
            ▲
          </Box>
        )
      })}
    </Box>
  )
}

export function WalkthroughScreen() {
  const s = useWalks()
  const published = s.walks.filter((w) => w.status === 'published')
  const [wid, setWid] = useState(published[0]?.id ?? '')
  const walk = published.find((w) => w.id === wid) ?? published[0]
  const path = useMemo(() => (walk ? walkPath(walk) : []), [walk])
  const [i, setI] = useState(0)
  const [view, setView] = useState<View>({ yaw: 0, pitch: -5, fov: 70 })
  const [playing, setPlaying] = useState(false)
  const [map3d, setMap3d] = useState(false)
  const [speed] = useTmSetting('walk.autoSeconds', 0.9)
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
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Walk" value={walk.id} onChange={(e) => { setWid(e.target.value); setI(0); setPlaying(false) }} sx={{ minWidth: 260 }}>
          {published.map((w) => <MenuItem key={w.id} value={w.id}>{fmtAt(w.at)}</MenuItem>)}
        </TextField>
        <NeutralChip label={`${drawing.name} · ${cameraName(files[0]?.serial ?? '')}`} />
        <Titled title="" info="Street View on the drawing. Drag the picture to look around: the red cone on the map turns with you. Click the arrows (or a dot on the map) to move: the cross moves on the map. Play walks along by itself and keeps the direction you chose. 3D map tilts the map and turns it so the way you look is up, like a navigation map." />
        <Box sx={{ flex: 1 }} />
        <IconBtn label={map3d ? 'Flat map (north up)' : '3D map (the way you look is up)'} active={map3d} onClick={() => setMap3d((m) => !m)}>{map3d ? <MapOutlinedIcon /> : <ThreeDRotationRoundedIcon />}</IconBtn>
      </Stack>
      <SplitPane
        height={VIEW_H}
        initial={40}
        left={<WalkMap drawing={drawing} path={path} at={p} yaw={view.yaw} fov={view.fov} mode3d={map3d} onPointClick={map3d ? undefined : (q) => go(q.i)} showDots={!map3d} />}
        right={
          <Box sx={{ position: 'relative' }}>
            <TmViewer src={pictureAt(truth.x, truth.y)} filter={dateLook(walk.at)} view={view} onViewChange={setView} height={VIEW_H} fadeKey={pictureAt(truth.x, truth.y)}
              info={<><strong>{roomAt(p.x, p.y, drawing)?.name ?? '—'}</strong> · {drawing.name}<br />{fmtAt(walk.at)} · {fmtSec(p.t)}</>}
              overlay={<PathArrows path={path} i={k} yaw={view.yaw} onGo={go} />}
              corner={`View ${k + 1} of ${path.length}`} />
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

/* ================================================================== Compare two walks at the same spot */

export function WalkCompareScreen() {
  const s = useWalks()
  const published = s.walks.filter((w) => w.status === 'published').sort((a, b) => a.at.localeCompare(b.at))
  const [radius] = useTmSetting('walk.radiusM', 0.5)
  const [aId, setAId] = useState(published.at(-1)?.id ?? '')
  const [bId, setBId] = useState(published[0]?.id ?? '')
  const a = published.find((w) => w.id === aId) ?? published.at(-1)
  const b = published.find((w) => w.id === bId && w.id !== a?.id) ?? published.find((w) => w.id !== a?.id)
  const pa = useMemo(() => (a ? walkPath(a) : []), [a])
  const pb = useMemo(() => (b ? walkPath(b) : []), [b])
  const cover = useMemo(() => pa.map((p) => !!matchAt(p, pb, radius).q), [pa, pb, radius])
  const [i, setI] = useState(() => Math.max(0, cover.indexOf(true)))
  const [locked, setLocked] = useState(true)
  const [va, setVa] = useState<View>({ yaw: 0, pitch: -5, fov: 70 })
  const [vb, setVb] = useState<View>({ yaw: 0, pitch: -5, fov: 70 })
  if (!a || !b) return <TmCard title="Compare"><Typography color="text.secondary">Compare needs at least two published walks on the same drawing.</Typography></TmCard>
  const drawing = s.drawings.find((d) => d.id === a.drawingId) ?? s.drawings[0]
  const k = Math.min(i, pa.length - 1)
  const p = pa[k]
  const m = matchAt(p, pb, radius)
  const covered = cover.filter(Boolean).length
  const ta = atSecond(p.t)
  const tb = m.q ? atSecond(m.q.t) : undefined
  const viewB = locked ? va : vb
  const setB = (v: View) => (locked ? setVa(v) : setVb(v))
  const go = (j: number) => setI(Math.max(0, Math.min(pa.length - 1, j)))
  const nextCovered = (d: number) => { for (let j = k + d; j >= 0 && j < pa.length; j += d) if (cover[j] && !cover[j - d]) return go(j); const any = cover.indexOf(true); if (any >= 0) go(any) }
  const H = 'max(380px, calc(100vh - 300px))'
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Walk" value={a.id} onChange={(e) => setAId(e.target.value)} sx={{ minWidth: 200 }}>
          {published.map((w) => <MenuItem key={w.id} value={w.id}>{fmtAt(w.at)}</MenuItem>)}
        </TextField>
        <Typography variant="body2" color="text.secondary">compare with</Typography>
        <TextField select size="small" label="Other walk" value={b.id} onChange={(e) => setBId(e.target.value)} sx={{ minWidth: 200 }}>
          {published.filter((w) => w.id !== a.id).map((w) => <MenuItem key={w.id} value={w.id}>{fmtAt(w.at)}</MenuItem>)}
        </TextField>
        <StatusChip label={`Overlap: ${Math.round((covered / pa.length) * 100)}% of this walk`} color={covered ? S.success : S.warning} />
        <NeutralChip label={`Same spot = within ${radius} m`} />
        <Titled title="" info={`Compare works only where both walks passed the same spot (Sir's tolerance rule): green on the map. Grey = the other walk did not come within ${radius} m there, so there is nothing to compare. The radius is a setting.`} />
        <Box sx={{ flex: 1 }} />
        <IconBtn label="Previous overlapping stretch" onClick={() => nextCovered(-1)}><SkipPreviousRoundedIcon /></IconBtn>
        <IconBtn label="Next overlapping stretch" onClick={() => nextCovered(1)}><SkipNextRoundedIcon /></IconBtn>
        <IconBtn label={locked ? 'Locked: both turn together (click to unlock)' : 'Unlocked: each turns alone (click to lock)'} active={locked} onClick={() => { if (locked) setVb(va); setLocked((l) => !l) }}>{locked ? <LockRoundedIcon /> : <LockOpenRoundedIcon />}</IconBtn>
      </Stack>
      <SplitPane
        height={H}
        initial={28}
        left={<WalkMap drawing={drawing} path={pa} cover={cover} at={p} yaw={va.yaw} fov={va.fov} onPointClick={(q) => go(q.i - pa[0].i)} />}
        right={
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, height: '100%' }}>
            <TmViewer src={pictureAt(ta.x, ta.y)} filter={dateLook(a.at)} view={va} onViewChange={setVa} height={H} fadeKey={pictureAt(ta.x, ta.y)} info={<><strong>{fmtAt(a.at)}</strong><br />{roomAt(p.x, p.y, drawing)?.name ?? '—'}</>} />
            {m.q && tb ? (
              <TmViewer src={pictureAt(tb.x, tb.y)} filter={dateLook(b.at)} view={viewB} onViewChange={setB} height={H} fadeKey={pictureAt(tb.x, tb.y)} info={<><strong>{fmtAt(b.at)}</strong><br />{m.metres.toFixed(2)} m from this spot</>} />
            ) : (
              <Stack sx={(t) => ({ height: H, borderRadius: `${TOKENS.radius.md}px`, alignItems: 'center', justifyContent: 'center', gap: 1.5, p: 3, textAlign: 'center', bgcolor: TOKENS.light.header, color: '#FFFFFF', border: `1px solid ${t.palette.divider}` })}>
                <Typography variant="subtitle1">Not recorded here on {fmtAt(b.at)}</Typography>
                <Typography variant="body2" sx={{ opacity: 0.75 }}>That walk's nearest view is {Number.isFinite(m.metres) ? `${m.metres.toFixed(1)} m` : 'far'} away, outside the {radius} m radius.</Typography>
                <Button variant="contained" startIcon={<NearMeOutlinedIcon />} onClick={() => nextCovered(1)} disabled={!covered}>Go to the nearest overlapping spot</Button>
              </Stack>
            )}
          </Box>
        }
      />
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 1 }}>
        <IconBtn label="Previous view" onClick={() => go(k - 1)}><SkipPreviousRoundedIcon /></IconBtn>
        <Box sx={{ flex: 1, position: 'relative' }}>
          <Box sx={{ position: 'absolute', left: 8, right: 8, top: 10, height: 8, display: 'flex', pointerEvents: 'none' }}>
            {cover.map((c, j) => <Box key={j} sx={{ flex: 1, bgcolor: c ? alpha(S.success, 0.7) : 'transparent' }} />)}
          </Box>
          <Slider aria-label="Position on the walk" value={k} min={0} max={pa.length - 1} onChange={(_, v) => go(v as number)} />
        </Box>
        <IconBtn label="Next view" onClick={() => go(k + 1)}><SkipNextRoundedIcon /></IconBtn>
      </Stack>
    </Stack>
  )
}

/* ================================================================== Settings for walks */

const WALK_SETTINGS: { key: string; label: string; info: string; min: number; max: number; step: number; def: number; unit: string; live: boolean }[] = [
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

export function WalkSettings() {
  return (
    <TmCard title={<Titled title="Walk settings" info="Saved for you; nothing is hard-coded. 'Processing' settings take effect for walks processed after the change." />}>
      <Stack spacing={1}>{WALK_SETTINGS.map((d) => <SettingRow key={d.key} d={d} />)}</Stack>
    </TmCard>
  )
}
