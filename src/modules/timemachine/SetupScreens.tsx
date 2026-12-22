import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Box, Button, Chip, MenuItem, Slider, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography, alpha } from '@mui/material'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import AddLocationAltOutlinedIcon from '@mui/icons-material/AddLocationAltOutlined'
import OpenWithRoundedIcon from '@mui/icons-material/OpenWithRounded'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import FiberManualRecordRoundedIcon from '@mui/icons-material/FiberManualRecordRounded'
import AllInclusiveRoundedIcon from '@mui/icons-material/AllInclusiveRounded'
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded'
import TouchAppOutlinedIcon from '@mui/icons-material/TouchAppOutlined'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import BookmarkAddOutlinedIcon from '@mui/icons-material/BookmarkAddOutlined'
import BookmarksOutlinedIcon from '@mui/icons-material/BookmarksOutlined'
import DriveFileRenameOutlineRoundedIcon from '@mui/icons-material/DriveFileRenameOutlineRounded'
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded'
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded'
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import WifiTetheringRoundedIcon from '@mui/icons-material/WifiTetheringRounded'
import ThreeSixtyRoundedIcon from '@mui/icons-material/ThreeSixtyRounded'
import AutoAwesomeMotionOutlinedIcon from '@mui/icons-material/AutoAwesomeMotionOutlined'
import RouteRoundedIcon from '@mui/icons-material/RouteRounded'
import SortRoundedIcon from '@mui/icons-material/SortRounded'
import DoneAllRoundedIcon from '@mui/icons-material/DoneAllRounded'
import ClearAllRoundedIcon from '@mui/icons-material/ClearAllRounded'
import RotateRightRoundedIcon from '@mui/icons-material/RotateRightRounded'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import StopRoundedIcon from '@mui/icons-material/StopRounded'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import MovieFilterOutlinedIcon from '@mui/icons-material/MovieFilterOutlined'
import type { View } from '../earth/panoramaMath'
import { NeutralChip, StatusChip } from '../../components/ui/figma'
import { TOKENS } from '../../theme/graphite'
import { TmCard, TmViewer } from './tmUi'
import { GLASS, PremiseMap } from './tmPremise'
import { RecordingDatePicker } from './tmCalendar'
import { IconBtn, OptionCard, Thumb, Titled, Wizard } from './tmWizard'
import {
  TM_DRAWINGS,
  REC_LABEL,
  TM_CAMERAS,
  autoRoute,
  clipAt,
  recSummary,
  recordedDays,
  tmActions,
  useTmStore,
  type RecordingType,
  type State,
  type TmFixedCamera,
  type TmPreset,
  type TourMode,
} from './tmStore'

const S = TOKENS.status
const cam = (id: string) => TM_CAMERAS.find((c) => c.id === id) ?? TM_CAMERAS[0]
const REC_ICON: Record<RecordingType, React.ReactElement> = { continuous: <AllInclusiveRoundedIcon />, scheduled: <ScheduleRoundedIcon />, manual: <TouchAppOutlinedIcon /> }
const mapBox = (h: number | string = 420) => (t: { palette: { divider: string; background: { paper: string } } }) => ({ height: h, aspectRatio: '5 / 3', maxWidth: '100%', borderRadius: `${TOKENS.radius.md}px`, border: `1px solid ${t.palette.divider}`, bgcolor: alpha(t.palette.background.paper, 0.6), color: 'text.primary', overflow: 'hidden' })
const BIG_VIEW = 'max(380px, calc(100vh - 470px))'

/** Saved views of a camera, from all its patrols. Used by tours (options B and C). */
export function presetsFor(s: State, cameraId: string): TmPreset[] {
  return s.patrols.filter((p) => p.cameraId === cameraId).flatMap((p) => p.presets)
}

/* ================================================================== Site & cameras (drawing + cameras + recording, one screen) */

const SITE_H = 'max(480px, calc(100vh - 250px))'

/** Turns an uploaded file into a picture we can draw cameras on: images are scaled down, PDFs show page 1. */
export async function fileToPicture(file: File, long = 2000): Promise<string> {
  const toCanvas = (w: number, h: number) => {
    const k = Math.min(1, long / Math.max(w, h))
    const c = document.createElement('canvas')
    c.width = Math.round(w * k)
    c.height = Math.round(h * k)
    return { c, k }
  }
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist')
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
    const page = await doc.getPage(1)
    const base = page.getViewport({ scale: 1 })
    const { c, k } = toCanvas(base.width * 2, base.height * 2)
    const viewport = page.getViewport({ scale: 2 * k })
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, c.width, c.height)
    await page.render({ canvasContext: ctx, viewport, canvas: c }).promise
    return c.toDataURL('image/jpeg', 0.8)
  }
  const url = URL.createObjectURL(file)
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
  const { c } = toCanvas(img.naturalWidth, img.naturalHeight)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(img, 0, 0, c.width, c.height)
  URL.revokeObjectURL(url)
  return c.toDataURL('image/jpeg', 0.8)
}

function StepPill({ n, label, icon, state }: { n: number; label: string; icon: React.ReactElement; state: 'done' | 'now' | 'next' }) {
  return (
    <Stack direction="row" spacing={0.75} sx={(t) => ({ alignItems: 'center', px: 1.25, py: 0.5, borderRadius: `${TOKENS.radius.pill}px`, bgcolor: state === 'now' ? t.palette.primary.main : state === 'done' ? alpha(S.success, 0.14) : alpha(t.palette.text.primary, 0.06), color: state === 'now' ? '#FFFFFF' : state === 'done' ? S.success : 'text.secondary', '& svg': { fontSize: 18 } })}>
      {state === 'done' ? <CheckCircleRoundedIcon /> : icon}
      <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium, color: 'inherit' }}>{n}. {label}</Typography>
    </Stack>
  )
}

export function SiteSetup() {
  const s = useTmStore()
  const [did, setDid] = useState(TM_DRAWINGS[0]?.id ?? '')
  const [sel, setSel] = useState<string | null>(null)
  const [mode, setMode] = useState<'idle' | 'add' | 'move'>('idle')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [tested, setTested] = useState<Record<string, 'testing' | 'ok'>>({})
  const fileRef = useRef<HTMLInputElement>(null)
  const drawing = TM_DRAWINGS.find((d) => d.id === did) ?? TM_DRAWINGS[0]
  const cams = TM_CAMERAS.filter((c) => (c.drawing ?? 'D1') === drawing?.id)
  const c = sel ? TM_CAMERAS.find((x) => x.id === sel) : undefined
  const running = Object.values(s.recording).some(Boolean)
  const stepState = (n: number): 'done' | 'now' | 'next' => {
    const now = !drawing ? 1 : cams.length === 0 ? 2 : 3
    return n < now ? 'done' : n === now ? 'now' : 'next'
  }
  const upload = async (file: File) => {
    setUploading(true)
    setError('')
    try {
      const src = await fileToPicture(file)
      const id = tmActions.addDrawing(file.name.replace(/\.[^.]+$/, ''), src)
      setDid(id)
      setSel(null)
    } catch {
      setError('Could not read this file. Use a PDF, PNG or JPG.')
    } finally {
      setUploading(false)
    }
  }
  const mapClick = (x: number, y: number) => {
    if (mode === 'add' && drawing) {
      const id = tmActions.addCamera({ name: 'New camera', drawing: drawing.id, rtsp: '', mediamtx: '', x, y, northOffset: 0, rec: { type: 'scheduled', everyMin: 15 } })
      setSel(id)
      setMode('idle')
    } else if (mode === 'move' && c) {
      tmActions.updateCamera(c.id, { x, y }, `Camera ${c.id} moved (changes all its past recordings too)`)
      setMode('idle')
    }
  }
  const test = (id: string) => {
    setTested((t) => ({ ...t, [id]: 'testing' }))
    window.setTimeout(() => setTested((t) => ({ ...t, [id]: 'ok' })), 1200)
  }
  const setRec = (patch: Partial<NonNullable<TmFixedCamera['rec']>>) => c && tmActions.updateCamera(c.id, { rec: { ...(c.rec ?? { type: 'scheduled' }), ...patch } }, `Recording of ${c.id} changed`)
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <StepPill n={1} label="Upload drawing" icon={<UploadFileRoundedIcon />} state={stepState(1)} />
        <StepPill n={2} label="Place cameras" icon={<AddLocationAltOutlinedIcon />} state={stepState(2)} />
        <StepPill n={3} label="Set recording" icon={<FiberManualRecordRoundedIcon />} state={stepState(3)} />
        <Titled title="" info="1. Upload the drawing of the building or premise (PDF, PNG or JPG). 2. Press Add camera and click on the drawing where the camera is. 3. Click a camera to set its stream, direction and how it records." />
      </Stack>
      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
        <TmCard
          sx={{ flex: '3 1 620px', height: SITE_H }}
          bodySx={{ flex: 1, minHeight: 0, p: 1 }}
          title={
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              {TM_DRAWINGS.map((d) => <Chip key={d.id} icon={<PictureAsPdfOutlinedIcon />} label={d.name} color={d.id === drawing?.id ? 'primary' : 'default'} onClick={() => { setDid(d.id); setSel(null); setMode('idle') }} />)}
              <IconBtn label={uploading ? 'Reading the file…' : 'Upload a drawing (PDF, PNG, JPG)'} disabled={uploading} onClick={() => fileRef.current?.click()}><UploadFileRoundedIcon /></IconBtn>
              <input ref={fileRef} hidden type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = '' }} />
            </Stack>
          }
          actions={
            <>
              {mode !== 'idle' && <Chip color="info" icon={<TouchAppOutlinedIcon />} label={mode === 'add' ? 'Click the drawing to place the camera' : `Click the new spot for ${c?.id}`} onDelete={() => setMode('idle')} />}
              <Button variant={mode === 'add' ? 'outlined' : 'contained'} startIcon={<AddLocationAltOutlinedIcon />} disabled={!drawing} onClick={() => setMode(mode === 'add' ? 'idle' : 'add')}>Add camera</Button>
            </>
          }
        >
          {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
          <Box sx={(t) => ({ flex: 1, minHeight: 0, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.background.paper, 0.6), color: 'text.primary', outline: mode !== 'idle' ? `2px dashed ${S.info}` : 'none' })}>
            <PremiseMap
              drawingId={drawing?.id}
              selected={sel ? [sel] : undefined}
              onPick={(id) => { setSel(id); setMode('idle') }}
              onMapClick={mode !== 'idle' ? mapClick : undefined}
              draft={c && c.drawing === drawing?.id ? { x: c.x, y: c.y, north: c.northOffset, label: c.id } : undefined}
            />
          </Box>
        </TmCard>
        <TmCard
          sx={{ flex: '2 1 380px', height: SITE_H }}
          bodySx={{ flex: 1, minHeight: 0, overflow: 'auto' }}
          title={c ? (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <IconBtn label="Back to the camera list" onClick={() => { setSel(null); setMode('idle') }}><ArrowBackRoundedIcon /></IconBtn>
              <span>{c.id} · {c.name}</span>
            </Stack>
          ) : <Titled title={`Cameras on this drawing (${cams.length})`} info="Click a camera here or on the drawing to set it up. A camera's ID never changes." />}
          actions={!c && (
            <>
              <IconBtn label={running ? 'Stop demo recorder' : 'Start demo recorder (1 s = 15 min)'} onClick={() => TM_CAMERAS.filter((x) => x.rec?.type === 'scheduled').forEach((x) => tmActions.setRecording(x.id, !running))}>{running ? <StopRoundedIcon sx={{ color: S.danger }} /> : <PlayArrowRoundedIcon />}</IconBtn>
              <IconBtn label="Reset demo data" onClick={() => { tmActions.reset(); setDid('D1'); setSel(null) }}><RestartAltRoundedIcon /></IconBtn>
            </>
          )}
        >
          {!c && cams.length === 0 && (
            <Stack sx={{ alignItems: 'center', justifyContent: 'center', flex: 1, color: 'text.secondary', gap: 1 }}>
              <AddLocationAltOutlinedIcon sx={{ fontSize: 48 }} />
              <Typography variant="body2">Press Add camera, then click on the drawing</Typography>
            </Stack>
          )}
          {!c && cams.map((x) => (
            <Stack key={x.id} direction="row" spacing={1} onClick={() => setSel(x.id)} sx={(t) => ({ alignItems: 'center', p: 1, minHeight: 56, cursor: 'pointer', borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.6), '&:hover': { borderColor: 'primary.main' } })}>
              <Box sx={{ width: 34, height: 34, borderRadius: '50%', bgcolor: S.warning, color: '#FFFFFF', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: TOKENS.weight.medium, flexShrink: 0 }}>{x.id}</Box>
              <Typography variant="body2" noWrap sx={{ flex: 1, fontWeight: TOKENS.weight.medium }}>{x.name}</Typography>
              <Chip size="small" icon={REC_ICON[x.rec?.type ?? 'scheduled']} label={recSummary(x)} />
              <EditOutlinedIcon fontSize="small" color="action" />
            </Stack>
          ))}
          {c && (
            <Stack spacing={2.5}>
              <TextField label="Camera name" size="small" value={c.name} onChange={(e) => tmActions.updateCamera(c.id, { name: e.target.value })} />
              <Titled title="Stream" info="RTSP address of the camera, and the MediaMTX server that receives and records it. Press Test to check the connection.">
                <TextField label="Camera RTSP address" size="small" placeholder="rtsp://192.168.1.100:554/cam1" value={c.rtsp ?? ''} onChange={(e) => { tmActions.updateCamera(c.id, { rtsp: e.target.value }); setTested((t) => ({ ...t, [c.id]: undefined as never })) }} />
                <TextField label="MediaMTX server address" size="small" placeholder="rtsp://server:8554/cam1" value={c.mediamtx ?? ''} onChange={(e) => tmActions.updateCamera(c.id, { mediamtx: e.target.value })} />
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <IconBtn label="Test connection" disabled={!c.rtsp || !c.mediamtx || tested[c.id] === 'testing'} onClick={() => test(c.id)}><WifiTetheringRoundedIcon /></IconBtn>
                  {tested[c.id] === 'ok' ? <StatusChip label="Streaming" color={S.success} /> : tested[c.id] === 'testing' ? <NeutralChip label="Testing…" /> : <Typography variant="caption" color="textSecondary">Not tested</Typography>}
                </Stack>
              </Titled>
              <Titled title="Position" info="Where the camera is on the drawing, and which way its front points (blue arrow). Set once at installation.">
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <IconBtn label="Move it on the drawing" active={mode === 'move'} onClick={() => setMode(mode === 'move' ? 'idle' : 'move')}><OpenWithRoundedIcon /></IconBtn>
                  <RotateRightRoundedIcon color="action" />
                  <Slider aria-label="Camera front direction" value={c.northOffset} min={0} max={359} onChange={(_, v) => tmActions.updateCamera(c.id, { northOffset: v as number })} sx={{ flex: 1 }} />
                  <Typography variant="caption" sx={{ width: 36 }}>{c.northOffset}°</Typography>
                </Stack>
                {mode === 'move' && <Alert severity="warning">Moving a camera changes its position for all past recordings too (Sir: 949b).</Alert>}
              </Titled>
              <Titled title="Recording" info="Continuous: records all the time, any moment can be watched. Scheduled: at set times. Manual: only when someone presses Record.">
                <ToggleButtonGroup exclusive fullWidth size="small" value={c.rec?.type ?? 'scheduled'} onChange={(_, v) => v && setRec({ type: v })}>
                  {(['continuous', 'scheduled', 'manual'] as RecordingType[]).map((k) => (
                    <ToggleButton key={k} value={k} sx={{ gap: 0.75, textTransform: 'none' }}>{REC_ICON[k]}{REC_LABEL[k]}</ToggleButton>
                  ))}
                </ToggleButtonGroup>
                {c.rec?.type === 'scheduled' && (
                  <Stack spacing={1}>
                    <Stack direction="row" spacing={1}>
                      <Chip icon={<ScheduleRoundedIcon />} label="Every…" color={!c.rec.times?.length ? 'primary' : 'default'} onClick={() => setRec({ times: undefined, everyMin: c.rec?.everyMin ?? 15 })} />
                      <Chip icon={<CalendarMonthOutlinedIcon />} label="At set times" color={c.rec.times?.length ? 'primary' : 'default'} onClick={() => setRec({ times: c.rec?.times?.length ? c.rec.times : ['09:00', '17:00'] })} />
                    </Stack>
                    {!c.rec.times?.length ? (
                      <TextField select size="small" label="Every" value={c.rec.everyMin ?? 15} onChange={(e) => setRec({ everyMin: Number(e.target.value) })} sx={{ width: 160 }}>
                        {[5, 10, 15, 30, 60].map((m) => <MenuItem key={m} value={m}>{m} minutes</MenuItem>)}
                      </TextField>
                    ) : (
                      <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                        {Array.from({ length: 15 }, (_, i) => `${String(6 + i).padStart(2, '0')}:00`).map((h) => {
                          const on = c.rec?.times?.includes(h)
                          return <Chip key={h} size="small" label={h} color={on ? 'primary' : 'default'} onClick={() => { const cur = c.rec?.times ?? []; const n = on ? cur.filter((x) => x !== h) : [...cur, h].sort(); if (n.length) setRec({ times: n }) }} />
                        })}
                      </Stack>
                    )}
                  </Stack>
                )}
                {c.rec?.type === 'manual' && <Button variant="outlined" color="error" startIcon={<FiberManualRecordRoundedIcon />} onClick={() => tmActions.captureNow(c.id)} sx={{ alignSelf: 'flex-start' }}>Record now</Button>}
                {c.rec?.type === 'continuous' && <Typography variant="caption" color="textSecondary">Needs the most storage. How long recordings are kept: to be decided.</Typography>}
              </Titled>
            </Stack>
          )}
        </TmCard>
      </Stack>
    </Stack>
  )
}

/* ================================================================== Patrol: one camera, saved views */

export function PatrolSetup() {
  const s = useTmStore()
  const [edit, setEdit] = useState<string | null>(null)
  if (edit) return <PatrolWizard id={edit === 'new' ? undefined : edit} onDone={() => setEdit(null)} />
  return (
    <TmCard
      title={<Titled title={`Patrols (${s.patrols.length})`} info="A patrol is one camera stepping through saved views (e.g. Gate, Crane, Store). Because the camera never moves, a saved view shows the same spot on every date. Note: Sir's videos use 'patrol' for several cameras; to confirm." />}
      actions={<Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setEdit('new')}>New patrol</Button>}
    >
      {s.patrols.length === 0 && <Typography color="textSecondary">No patrols yet. Press New patrol.</Typography>}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gridAutoRows: '1fr', gap: 1.5 }}>
        {s.patrols.map((p) => (
          <Box key={p.id} sx={(t) => ({ border: 1, borderColor: 'divider', borderRadius: `${TOKENS.radius.lg}px`, p: 1.25, bgcolor: alpha(t.palette.background.paper, 0.6), height: 230, overflow: 'hidden', display: 'flex', flexDirection: 'column' })}>
            <Thumb src={cam(p.cameraId).src} h={100} />
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 1 }}>
              <Typography variant="subtitle2" noWrap sx={{ flex: 1, fontWeight: TOKENS.weight.medium }}>{p.name}</Typography>
              <IconBtn label="Edit patrol" onClick={() => setEdit(p.id)}><EditOutlinedIcon fontSize="small" /></IconBtn>
              <IconBtn label="Delete patrol" onClick={() => tmActions.deletePatrol(p.id)}><DeleteOutlineRoundedIcon fontSize="small" /></IconBtn>
            </Stack>
            <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.5 }}>
              <NeutralChip label={`${p.cameraId} · ${cam(p.cameraId).name}`} />
              {p.presets.map((v, i) => <Chip key={v.id} size="small" icon={<BookmarksOutlinedIcon />} label={`${i + 1}. ${v.name}`} />)}
            </Stack>
          </Box>
        ))}
      </Box>
    </TmCard>
  )
}

function PatrolWizard({ id, onDone }: { id?: string; onDone: () => void }) {
  const s = useTmStore()
  const old = s.patrols.find((p) => p.id === id)
  const [cameraId, setCameraId] = useState(old?.cameraId ?? '')
  const days = useMemo(() => (cameraId ? recordedDays(s, cameraId) : []), [s, cameraId])
  const [day, setDay] = useState('')
  const [time, setTime] = useState('09:00')
  const [presets, setPresets] = useState<TmPreset[]>(old?.presets ?? [])
  const [name, setName] = useState(old?.name ?? '')
  const [view, setView] = useState<View>({ yaw: 0, pitch: -5, fov: 60 })
  useEffect(() => {
    if (cameraId && (!day || !days.includes(day))) setDay(days.at(-1) ?? '')
  }, [cameraId, days, day])
  const found = cameraId && day ? clipAt(s, cameraId, `${day}T${time}`) : {}
  const c = cameraId ? cam(cameraId) : undefined
  const addView = () => setPresets((p) => [...p, { id: `v${Date.now()}`, name: `View ${p.length + 1}`, yaw: Math.round(((view.yaw % 360) + 360) % 360), pitch: Math.round(view.pitch), fov: Math.round(view.fov), dwell: 4 }])
  const move = (i: number, d: number) => setPresets((p) => { const n = [...p]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n })
  const viewer = c && found.clip && (
    <TmViewer
      src={c.src}
      filter={found.clip.look}
      view={view}
      onViewChange={setView}
      height={BIG_VIEW}
      info={<><strong>{c.id} · {c.name}</strong><br />{found.clip.at.replace('T', ' · ')}</>}
      overlay={
        <Stack direction="row" spacing={1} sx={{ position: 'absolute', left: '50%', bottom: 16, transform: 'translateX(-50%)', zIndex: 2, alignItems: 'center' }}>
          {presets.map((v, i) => (
            <Chip key={v.id} label={`${i + 1}. ${v.name}`} onClick={() => setView({ yaw: v.yaw, pitch: v.pitch, fov: v.fov })} sx={{ ...GLASS, color: '#FFFFFF' }} />
          ))}
        </Stack>
      }
    />
  )
  return (
    <Wizard
      title={old ? `Edit patrol: ${old.name}` : 'New patrol (one camera)'}
      onCancel={onDone}
      onFinish={() => { tmActions.savePatrol({ id: old?.id, name: name.trim(), cameraId, presets }); onDone() }}
      finishLabel="Save patrol"
      steps={[
        {
          label: 'Camera',
          icon: <VideocamOutlinedIcon />,
          info: 'Pick the camera this patrol uses. Click it on the map or in the list.',
          ready: !!cameraId,
          hint: 'Pick a camera',
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Box sx={mapBox(400)}><PremiseMap active={cameraId || undefined} onPick={setCameraId} /></Box>
              <Box sx={{ flex: '1 1 300px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 1 }}>
                {TM_CAMERAS.map((x) => (
                  <Box key={x.id} component="button" type="button" onClick={() => setCameraId(x.id)} sx={(t) => ({ p: 0.75, font: 'inherit', textAlign: 'left', cursor: 'pointer', color: 'text.primary', borderRadius: `${TOKENS.radius.md}px`, border: `2px solid ${cameraId === x.id ? t.palette.primary.main : t.palette.divider}`, bgcolor: 'transparent' })}>
                    <Thumb src={x.src} h={60} />
                    <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontWeight: TOKENS.weight.medium }}>{x.id} · {x.name}</Typography>
                  </Box>
                ))}
              </Box>
            </Stack>
          ),
        },
        {
          label: 'Recording',
          icon: <CalendarMonthOutlinedIcon />,
          info: 'Pick a recording to set the views on. Any date works: the camera never moves, so the views fit every date. If there is no recording at your time, use the nearest one or record one now.',
          ready: !!found.clip,
          hint: 'Pick a time that has a recording',
          content: (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                {day && <RecordingDatePicker value={day} onChange={setDay} days={days} />}
                <TextField type="time" size="small" label="Time" value={time} onChange={(e) => setTime(e.target.value)} slotProps={{ htmlInput: { step: 300 } }} sx={{ width: 140 }} />
                {c && <Chip icon={REC_ICON[c.rec?.type ?? 'scheduled']} label={`${c.id} records: ${recSummary(c)}`} />}
                {found.clip && <StatusChip label={`Recording found · ${found.clip.at.slice(11)}`} color={S.success} />}
              </Stack>
              {!found.clip && day && (
                <Alert
                  severity="warning"
                  action={
                    <Stack direction="row" spacing={1}>
                      {found.nearest && <Button size="small" variant="outlined" onClick={() => setTime(found.nearest!.at.slice(11, 16))}>Use nearest · {found.nearest.at.slice(11, 16)}</Button>}
                      <Button size="small" variant="contained" color="error" startIcon={<FiberManualRecordRoundedIcon />} onClick={() => tmActions.recordAt(cameraId, `${day}T${time}`)}>Record now</Button>
                    </Stack>
                  }
                >
                  No recording at {time}.
                </Alert>
              )}
              {viewer}
            </Stack>
          ),
        },
        {
          label: 'Views',
          icon: <BookmarkAddOutlinedIcon />,
          info: 'Turn and zoom the 360 picture to a spot you want to check, then press Save this view. Repeat for each spot. Set how long the patrol stays on each view, and the order.',
          ready: presets.length > 0,
          hint: 'Save at least one view',
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Box sx={{ flex: '3 1 560px', position: 'relative' }}>
                {viewer}
                <Button variant="contained" startIcon={<BookmarkAddOutlinedIcon />} onClick={addView} sx={{ position: 'absolute', top: 64, right: 16, zIndex: 3 }}>Save this view</Button>
              </Box>
              <Stack spacing={1} sx={{ flex: '1 1 260px', maxWidth: 340 }}>
                <Titled title={`Saved views (${presets.length})`} info="Click a view's number to look at it again. Stay = seconds on that view during the patrol." />
                {presets.map((v, i) => (
                  <Stack key={v.id} direction="row" spacing={0.5} sx={(t) => ({ alignItems: 'center', p: 0.75, borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.6) })}>
                    <IconBtn label="Look at this view" onClick={() => setView({ yaw: v.yaw, pitch: v.pitch, fov: v.fov })}><Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium }}>{i + 1}</Typography></IconBtn>
                    <TextField size="small" variant="standard" value={v.name} onChange={(e) => setPresets((p) => p.map((x) => (x.id === v.id ? { ...x, name: e.target.value } : x)))} sx={{ flex: 1 }} slotProps={{ htmlInput: { 'aria-label': 'View name' } }} />
                    <TextField select size="small" variant="standard" value={v.dwell} onChange={(e) => setPresets((p) => p.map((x) => (x.id === v.id ? { ...x, dwell: Number(e.target.value) } : x)))} sx={{ width: 64 }} slotProps={{ htmlInput: { 'aria-label': 'Stay seconds' } }}>
                      {[2, 4, 6, 10].map((n) => <MenuItem key={n} value={n}>{n} s</MenuItem>)}
                    </TextField>
                    <IconBtn label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUpwardRoundedIcon fontSize="small" /></IconBtn>
                    <IconBtn label="Move down" disabled={i === presets.length - 1} onClick={() => move(i, 1)}><ArrowDownwardRoundedIcon fontSize="small" /></IconBtn>
                    <IconBtn label="Remove view" onClick={() => setPresets((p) => p.filter((x) => x.id !== v.id))}><DeleteOutlineRoundedIcon fontSize="small" /></IconBtn>
                  </Stack>
                ))}
              </Stack>
            </Stack>
          ),
        },
        {
          label: 'Name',
          icon: <DriveFileRenameOutlineRoundedIcon />,
          info: 'Give the patrol a name people will recognise, then save.',
          ready: name.trim().length > 1,
          hint: 'Type a name',
          content: (
            <Stack spacing={2} sx={{ maxWidth: 640 }}>
              <TextField label="Patrol name" placeholder="e.g. Morning safety check" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
              <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {c && <NeutralChip label={`${c.id} · ${c.name}`} />}
                {presets.map((v, i) => <Chip key={v.id} size="small" icon={<BookmarksOutlinedIcon />} label={`${i + 1}. ${v.name} · ${v.dwell} s`} />)}
              </Stack>
            </Stack>
          ),
        },
      ]}
    />
  )
}

/* ================================================================== Tour: several cameras */

const MODE_TEXT: Record<TourMode, { title: string; text: string; icon: React.ReactElement }> = {
  turn: { title: 'A · Full turn', text: 'One full 360° turn at each camera', icon: <ThreeSixtyRoundedIcon /> },
  turnViews: { title: 'B · Full turn + saved views', text: 'A full turn, then that camera’s saved views', icon: <AutoAwesomeMotionOutlinedIcon /> },
  views: { title: 'C · Saved views only', text: 'Only that camera’s saved views', icon: <BookmarksOutlinedIcon /> },
}
export const TOUR_MODES = MODE_TEXT

export function TourSetup() {
  const s = useTmStore()
  const [edit, setEdit] = useState<string | null>(null)
  if (edit) return <TourWizard id={edit === 'new' ? undefined : edit} onDone={() => setEdit(null)} />
  return (
    <TmCard
      title={<Titled title={`Tours (${s.tours.length})`} info="A tour moves from camera to camera along a route. Note: Sir's videos call this a 'patrol'; to confirm." />}
      actions={<Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setEdit('new')}>New tour</Button>}
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gridAutoRows: '1fr', gap: 1.5 }}>
        {s.tours.map((t) => (
          <Box key={t.id} sx={(th) => ({ border: 1, borderColor: 'divider', borderRadius: `${TOKENS.radius.lg}px`, p: 1.25, bgcolor: alpha(th.palette.background.paper, 0.6), height: 280, overflow: 'hidden', display: 'flex', flexDirection: 'column' })}>
            <Box sx={(th) => ({ height: 150, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(th.palette.background.paper, 0.6), color: 'text.primary' })}><PremiseMap route={t.route} labels={false} /></Box>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 1 }}>
              <Typography variant="subtitle2" noWrap sx={{ flex: 1, fontWeight: TOKENS.weight.medium }}>{t.name}</Typography>
              <IconBtn label="Edit tour" onClick={() => setEdit(t.id)}><EditOutlinedIcon fontSize="small" /></IconBtn>
              <IconBtn label="Delete tour" onClick={() => tmActions.deleteTour(t.id)}><DeleteOutlineRoundedIcon fontSize="small" /></IconBtn>
            </Stack>
            <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.5 }}>
              <Chip size="small" icon={MODE_TEXT[t.mode].icon} label={MODE_TEXT[t.mode].title} />
              <NeutralChip label={`${t.route.join(' → ')} → ${t.route[0]}`} />
            </Stack>
          </Box>
        ))}
      </Box>
    </TmCard>
  )
}

function TourWizard({ id, onDone }: { id?: string; onDone: () => void }) {
  const s = useTmStore()
  const old = s.tours.find((t) => t.id === id)
  const [picked, setPicked] = useState<string[]>(old?.route ?? [])
  const [route, setRoute] = useState<string[]>(old?.route ?? [])
  const [clicking, setClicking] = useState<string[] | null>(null)
  const [mode, setMode] = useState<TourMode>(old?.mode ?? 'turn')
  const [turnSeconds, setTurnSeconds] = useState(old?.turnSeconds ?? 8)
  const [name, setName] = useState(old?.name ?? '')
  const idOrder = (ids: string[]) => autoRoute().filter((x) => ids.includes(x))
  useEffect(() => {
    // Keep the route in step with the picked cameras (new ones go to the end, removed ones drop out).
    setRoute((r) => [...r.filter((x) => picked.includes(x)), ...idOrder(picked).filter((x) => !r.includes(x))])
  }, [picked])
  const toggle = (x: string) => setPicked((p) => (p.includes(x) ? p.filter((y) => y !== x) : [...p, x]))
  const clickRoute = (x: string) => {
    if (!clicking || clicking.includes(x) || !picked.includes(x)) return
    const n = [...clicking, x]
    if (n.length === picked.length) { setRoute(n); setClicking(null) } else setClicking(n)
  }
  const withViews = route.filter((x) => presetsFor(s, x).length > 0)
  const move = (i: number, d: number) => setRoute((p) => { const n = [...p]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n })
  return (
    <Wizard
      title={old ? `Edit tour: ${old.name}` : 'New tour (several cameras)'}
      onCancel={onDone}
      onFinish={() => { tmActions.saveTour({ id: old?.id, name: name.trim(), route, mode, turnSeconds }); onDone() }}
      finishLabel="Save tour"
      steps={[
        {
          label: 'Cameras',
          icon: <VideocamOutlinedIcon />,
          info: 'Click the cameras on the map that the tour should visit. They are already placed on the drawing.',
          ready: picked.length >= 2,
          hint: 'Pick at least 2 cameras',
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Box sx={mapBox(BIG_VIEW)}><PremiseMap selected={picked} onPick={toggle} /></Box>
              <Stack spacing={1} sx={{ flex: '1 1 220px' }}>
                <Stack direction="row" spacing={1}>
                  <IconBtn label="Select all cameras" onClick={() => setPicked(TM_CAMERAS.map((c) => c.id))}><DoneAllRoundedIcon /></IconBtn>
                  <IconBtn label="Clear selection" onClick={() => setPicked([])}><ClearAllRoundedIcon /></IconBtn>
                </Stack>
                <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {picked.map((x) => <Chip key={x} label={`${x} · ${cam(x).name}`} onDelete={() => toggle(x)} />)}
                </Stack>
              </Stack>
            </Stack>
          ),
        },
        {
          label: 'Route',
          icon: <RouteRoundedIcon />,
          info: 'The order of the cameras. Default is camera ID order (C1 → C2 → …), as in Sir’s videos, and the tour comes back to the first camera. Or click the cameras on the map in your own order.',
          ready: route.length >= 2 && !clicking,
          hint: clicking ? `Click ${picked.length - clicking.length} more camera(s)` : undefined,
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Box sx={mapBox(BIG_VIEW)}><PremiseMap selected={picked} route={clicking ?? route} closed={!clicking} onPick={clickRoute} only={picked} /></Box>
              <Stack spacing={1} sx={{ flex: '1 1 240px', maxWidth: 320 }}>
                <Stack direction="row" spacing={1}>
                  <IconBtn label="Camera ID order (default)" onClick={() => { setClicking(null); setRoute(idOrder(picked)) }}><SortRoundedIcon /></IconBtn>
                  <IconBtn label="Set order by clicking the map" active={!!clicking} onClick={() => setClicking(clicking ? null : [])}><TouchAppOutlinedIcon /></IconBtn>
                </Stack>
                {clicking && <Alert severity="info" icon={<TouchAppOutlinedIcon />}>Click the cameras on the map in order ({clicking.length} of {picked.length})</Alert>}
                {!clicking && route.map((x, i) => (
                  <Stack key={x} direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <Box sx={{ width: 26, height: 26, borderRadius: '50%', bgcolor: S.info, color: '#FFFFFF', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: TOKENS.weight.medium }}>{i + 1}</Box>
                    <Typography variant="body2" sx={{ flex: 1 }}>{x} · {cam(x).name}</Typography>
                    <IconBtn label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUpwardRoundedIcon fontSize="small" /></IconBtn>
                    <IconBtn label="Move down" disabled={i === route.length - 1} onClick={() => move(i, 1)}><ArrowDownwardRoundedIcon fontSize="small" /></IconBtn>
                  </Stack>
                ))}
                {!clicking && route.length > 1 && <Typography variant="caption" color="textSecondary">then back to {route[0]}</Typography>}
              </Stack>
            </Stack>
          ),
        },
        {
          label: 'At each camera',
          icon: <ThreeSixtyRoundedIcon />,
          info: 'What the tour does at every camera before moving to the next one. Saved views come from the patrols set up for that camera. A camera without saved views always does a full turn.',
          ready: true,
          content: (
            <Stack spacing={2}>
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {(Object.keys(MODE_TEXT) as TourMode[]).map((m) => <OptionCard key={m} icon={MODE_TEXT[m].icon} title={MODE_TEXT[m].title} text={MODE_TEXT[m].text} selected={mode === m} onClick={() => setMode(m)} />)}
              </Stack>
              <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <ThreeSixtyRoundedIcon color="action" />
                <Typography variant="body2" sx={{ minWidth: 150 }}>One full turn: {turnSeconds} s</Typography>
                <Slider aria-label="Seconds for one full turn" value={turnSeconds} min={4} max={20} step={1} marks onChange={(_, v) => setTurnSeconds(v as number)} sx={{ maxWidth: 360 }} />
              </Stack>
              {mode !== 'turn' && (
                <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  {route.map((x) => {
                    const n = presetsFor(s, x).length
                    return <Chip key={x} size="small" icon={n ? <CheckCircleRoundedIcon /> : <ThreeSixtyRoundedIcon />} color={n ? 'success' : 'default'} label={n ? `${x}: ${n} saved views` : `${x}: full turn`} />
                  })}
                  {withViews.length === 0 && <Typography variant="caption" color="textSecondary">No camera on this route has saved views yet. Add them under Patrols.</Typography>}
                </Stack>
              )}
            </Stack>
          ),
        },
        {
          label: 'Name',
          icon: <DriveFileRenameOutlineRoundedIcon />,
          info: 'Give the tour a name, then save.',
          ready: name.trim().length > 1,
          hint: 'Type a name',
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Stack spacing={2} sx={{ flex: '1 1 300px', maxWidth: 460 }}>
                <TextField label="Tour name" placeholder="e.g. Evening site round" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
                <Chip icon={MODE_TEXT[mode].icon} label={`${MODE_TEXT[mode].title} · ${turnSeconds} s per turn`} sx={{ alignSelf: 'flex-start' }} />
              </Stack>
              <Box sx={mapBox(280)}><PremiseMap route={route} only={route} /></Box>
            </Stack>
          ),
        },
      ]}
    />
  )
}

/* ================================================================== Highlights */

export function HighlightsSetup() {
  const s = useTmStore()
  const h = s.highlight
  const dayMinutes = 14 * 60
  return (
    <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
      <TmCard sx={{ flex: '1 1 380px' }} title={<Titled title="One day → highlight" info="How long the highlight of one day (06:00–20:00) should be. The recordings of that day are played back to back, sped up to fit." />}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Box sx={(t) => ({ px: 2, py: 1, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.primary.main, 0.08), textAlign: 'center' })}>
            <Typography variant="h5">14 h</Typography>
            <Typography variant="caption" color="textSecondary">one day</Typography>
          </Box>
          <MovieFilterOutlinedIcon color="action" />
          <Box sx={(t) => ({ px: 2, py: 1, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.primary.main, 0.16), textAlign: 'center' })}>
            <Typography variant="h5">{h.daySeconds} s</Typography>
            <Typography variant="caption" color="textSecondary">highlight</Typography>
          </Box>
        </Stack>
        <Slider aria-label="Highlight length for one day" value={h.daySeconds} min={10} max={180} step={5} onChange={(_, v) => tmActions.setHighlight({ ...h, daySeconds: v as number })} />
        <Typography variant="caption" color="textSecondary">About {Math.round((dayMinutes * 60) / h.daySeconds)}× faster than real time</Typography>
      </TmCard>
      <TmCard sx={{ flex: '1 1 380px' }} title={<Titled title="Date range → highlight" info="For a range of days (e.g. a month), the highlight shows one picture per day. Set how long each day stays on screen." />}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Box sx={(t) => ({ px: 2, py: 1, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.primary.main, 0.08), textAlign: 'center' })}>
            <Typography variant="h5">30 days</Typography>
            <Typography variant="caption" color="textSecondary">example</Typography>
          </Box>
          <MovieFilterOutlinedIcon color="action" />
          <Box sx={(t) => ({ px: 2, py: 1, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.primary.main, 0.16), textAlign: 'center' })}>
            <Typography variant="h5">{Math.round(30 * h.rangeSecondsPerDay)} s</Typography>
            <Typography variant="caption" color="textSecondary">highlight</Typography>
          </Box>
        </Stack>
        <Slider aria-label="Seconds per day" value={h.rangeSecondsPerDay} min={0.5} max={5} step={0.5} marks onChange={(_, v) => tmActions.setHighlight({ ...h, rangeSecondsPerDay: v as number })} />
        <Typography variant="caption" color="textSecondary">{h.rangeSecondsPerDay} s per day</Typography>
      </TmCard>
    </Stack>
  )
}

export { REC_ICON, REC_LABEL }
