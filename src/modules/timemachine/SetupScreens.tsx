import { useEffect, useMemo, useState } from 'react'
import { Alert, Box, Button, Chip, MenuItem, Slider, Stack, TextField, Typography, alpha } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import LinkRoundedIcon from '@mui/icons-material/LinkRounded'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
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
import { TOKENS } from '../../theme/theme'
import { TmCard, TmViewer } from './tmUi'
import { GLASS, PremiseMap } from './tmPremise'
import { RecordingDatePicker } from './tmCalendar'
import { IconBtn, OptionCard, Thumb, Titled, Wizard } from './tmWizard'
import {
  DRAWINGS,
  REC_LABEL,
  SPARE_PICTURES,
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

/* ================================================================== Cameras */

export function CamerasSetup() {
  const s = useTmStore()
  const [edit, setEdit] = useState<string | null>(null)
  const running = Object.values(s.recording).some(Boolean)
  if (edit) return <CameraWizard id={edit === 'new' ? undefined : edit} onDone={() => setEdit(null)} />
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard
          sx={{ flex: '3 1 560px' }}
          title={<Titled title={`Cameras (${TM_CAMERAS.length})`} info="Every fixed 360 camera on the site. Add one with the 4 steps: drawing, stream, place it, choose how it records. A camera's ID never changes." />}
          actions={<Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setEdit('new')}>Add camera</Button>}
        >
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 1.5 }}>
            {TM_CAMERAS.map((c) => (
              <Box key={c.id} sx={(t) => ({ border: 1, borderColor: 'divider', borderRadius: `${TOKENS.radius.lg}px`, p: 1, bgcolor: alpha(t.palette.background.paper, 0.6) })}>
                <Thumb src={c.src} h={90} />
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{c.id}</Typography>
                  <Typography variant="body2" noWrap sx={{ flex: 1 }}>{c.name}</Typography>
                  <IconBtn label={`Edit ${c.id}`} onClick={() => setEdit(c.id)}><EditOutlinedIcon fontSize="small" /></IconBtn>
                </Stack>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 0.5 }}>
                  <Chip size="small" icon={REC_ICON[c.rec?.type ?? 'scheduled']} label={recSummary(c)} />
                  {c.rec?.type === 'manual' && <IconBtn label={`Record ${c.id} now`} onClick={() => tmActions.captureNow(c.id)}><FiberManualRecordRoundedIcon fontSize="small" sx={{ color: S.danger }} /></IconBtn>}
                </Stack>
              </Box>
            ))}
          </Box>
        </TmCard>
        <TmCard sx={{ flex: '2 1 380px' }} title={<Titled title="Premise map" info="Where each camera is. Click a camera to edit it." />}>
          <Box sx={mapBox('auto')}><PremiseMap onPick={setEdit} /></Box>
        </TmCard>
      </Stack>
      <TmCard
        title={<Titled title="Demo recorder" info="Simulates the recorder service: every second it saves one scheduled recording (= 15 minutes on site) for the scheduled cameras." />}
        actions={
          <>
            <IconBtn label={running ? 'Stop demo recorder' : 'Start demo recorder'} onClick={() => TM_CAMERAS.filter((c) => c.rec?.type === 'scheduled').forEach((c) => tmActions.setRecording(c.id, !running))}>
              {running ? <StopRoundedIcon sx={{ color: S.danger }} /> : <PlayArrowRoundedIcon />}
            </IconBtn>
            <IconBtn label="Reset demo data" onClick={tmActions.reset}><RestartAltRoundedIcon /></IconBtn>
          </>
        }
      >
        <Box sx={{ maxHeight: 120, overflow: 'auto', fontFamily: 'monospace', fontSize: 12, lineHeight: 1.7, color: 'text.secondary' }}>
          {s.log.slice(0, 12).map((l, i) => <div key={i}>{l}</div>)}
        </Box>
      </TmCard>
    </Stack>
  )
}

function CameraWizard({ id, onDone }: { id?: string; onDone: () => void }) {
  const old: TmFixedCamera | undefined = id ? cam(id) : undefined
  const [drawing, setDrawing] = useState(old?.drawing ?? '')
  const [rtsp, setRtsp] = useState(old?.rtsp ?? '')
  const [mediamtx, setMediamtx] = useState(old?.mediamtx ?? '')
  const [test, setTest] = useState<'idle' | 'testing' | 'ok'>(old ? 'ok' : 'idle')
  const [pos, setPos] = useState<{ x: number; y: number } | null>(old ? { x: old.x, y: old.y } : null)
  const [north, setNorth] = useState(old?.northOffset ?? 0)
  const [name, setName] = useState(old?.name ?? '')
  const [type, setType] = useState<RecordingType>(old?.rec?.type ?? 'scheduled')
  const [mode, setMode] = useState<'every' | 'times'>(old?.rec?.times?.length ? 'times' : 'every')
  const [every, setEvery] = useState(old?.rec?.everyMin ?? 15)
  const [times, setTimes] = useState<string[]>(old?.rec?.times ?? ['09:00', '17:00'])
  const nextId = `C${Math.max(0, ...TM_CAMERAS.map((c) => Number(c.id.slice(1)))) + 1}`
  const label = old?.id ?? nextId
  const picture = old?.src ?? SPARE_PICTURES[0]
  const [view, setView] = useState<View>({ yaw: 0, pitch: -5, fov: 70 })
  useEffect(() => {
    if (test !== 'testing') return
    const h = window.setTimeout(() => setTest('ok'), 1200)
    return () => window.clearTimeout(h)
  }, [test])
  const moved = old && pos && (pos.x !== old.x || pos.y !== old.y || north !== old.northOffset)
  const finish = () => {
    const rec = { type, ...(type === 'scheduled' ? (mode === 'every' ? { everyMin: every } : { times: [...times].sort() }) : {}) }
    const data = { name: name.trim(), drawing, rtsp, mediamtx, x: pos!.x, y: pos!.y, northOffset: north, rec }
    if (old) tmActions.updateCamera(old.id, data)
    else tmActions.addCamera(data)
    onDone()
  }
  return (
    <Wizard
      title={old ? `Edit camera ${old.id}` : 'Add a camera'}
      onCancel={onDone}
      onFinish={finish}
      finishLabel={old ? 'Save changes' : 'Add camera'}
      steps={[
        {
          label: 'Drawing',
          icon: <PictureAsPdfOutlinedIcon />,
          info: 'Pick the drawing (plan) this camera belongs to. The camera will be placed on it in step 3.',
          ready: !!drawing,
          hint: 'Pick a drawing',
          content: (
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {DRAWINGS.map((d) => <OptionCard key={d} icon={<PictureAsPdfOutlinedIcon />} title={d.split(' · ')[1]} text={d.split(' · ')[0]} selected={drawing === d} onClick={() => setDrawing(d)} />)}
            </Stack>
          ),
        },
        {
          label: 'Stream',
          icon: <LinkRoundedIcon />,
          info: 'Connect the camera. The RTSP address comes from the camera; the MediaMTX address is the server that receives and records the stream. Press Test to check it works.',
          ready: test === 'ok' && !!rtsp && !!mediamtx,
          hint: 'Fill both addresses and press Test',
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Stack spacing={2} sx={{ flex: '1 1 320px', maxWidth: 460 }}>
                <TextField label="Camera RTSP address" placeholder="rtsp://192.168.1.100:554/cam1/stream" value={rtsp} onChange={(e) => { setRtsp(e.target.value); setTest('idle') }} fullWidth />
                <TextField label="MediaMTX server address" placeholder="rtsp://server:8554/cam1" value={mediamtx} onChange={(e) => { setMediamtx(e.target.value); setTest('idle') }} fullWidth />
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Button variant="outlined" startIcon={<WifiTetheringRoundedIcon />} disabled={!rtsp || !mediamtx || test === 'testing'} onClick={() => setTest('testing')}>{test === 'testing' ? 'Testing…' : 'Test connection'}</Button>
                  {test === 'ok' && <StatusChip label="Streaming" color={S.success} />}
                </Stack>
              </Stack>
              <Box sx={{ flex: '2 1 420px' }}>
                {test === 'ok' ? (
                  <TmViewer src={picture} view={view} onViewChange={setView} height={340} info={<><strong>{label}</strong> · live check</>} />
                ) : (
                  <Box sx={(t) => ({ height: 340, borderRadius: `${TOKENS.radius.md}px`, display: 'grid', placeItems: 'center', bgcolor: alpha(t.palette.text.primary, 0.06), color: 'text.secondary' })}>
                    <Stack sx={{ alignItems: 'center' }}><VideocamOutlinedIcon sx={{ fontSize: 48 }} /><Typography variant="caption">Picture appears after the test</Typography></Stack>
                  </Box>
                )}
              </Box>
            </Stack>
          ),
        },
        {
          label: 'Place',
          icon: <PlaceOutlinedIcon />,
          info: 'Click on the map where the camera is mounted, give it a name, and turn the arrow to where the camera front points. This is set once: every screen uses it to know where cameras are and which way you look.',
          ready: !!pos && name.trim().length > 1,
          hint: 'Click the map and type a name',
          content: (
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Box sx={mapBox(BIG_VIEW)}>
                <PremiseMap only={TM_CAMERAS.filter((c) => c.id !== old?.id).map((c) => c.id)} draft={pos ? { ...pos, north, label } : undefined} onMapClick={(x, y) => setPos({ x, y })} />
              </Box>
              <Stack spacing={2} sx={{ flex: '1 1 260px', maxWidth: 340 }}>
                <TextField label={`Name of ${label}`} placeholder="e.g. Tower crane" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
                <Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <RotateRightRoundedIcon color="action" />
                    <Typography variant="body2">Camera front: {north}°</Typography>
                  </Stack>
                  <Slider aria-label="Camera front direction" value={north} min={0} max={359} onChange={(_, v) => setNorth(v as number)} />
                </Box>
                {!pos && <Alert severity="info" icon={<TouchAppOutlinedIcon />}>Click on the map to place {label}</Alert>}
                {moved && <Alert severity="warning">Moving a camera changes its position for all past recordings too (Sir: 949b).</Alert>}
              </Stack>
            </Stack>
          ),
        },
        {
          label: 'Recording',
          icon: <FiberManualRecordRoundedIcon />,
          info: 'How this camera records. Continuous: always, any moment can be watched later (most storage). Scheduled: at set times only. Manual: only when someone presses Record.',
          ready: type !== 'scheduled' || mode === 'every' || times.length > 0,
          hint: 'Pick at least one time',
          content: (
            <Stack spacing={2}>
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <OptionCard icon={<AllInclusiveRoundedIcon />} title="Continuous" text="Records all the time" selected={type === 'continuous'} onClick={() => setType('continuous')} />
                <OptionCard icon={<ScheduleRoundedIcon />} title="Scheduled" text="Records at set times" selected={type === 'scheduled'} onClick={() => setType('scheduled')} badge="Recommended" />
                <OptionCard icon={<TouchAppOutlinedIcon />} title="Manual" text="Records when you press Record" selected={type === 'manual'} onClick={() => setType('manual')} />
              </Stack>
              {type === 'scheduled' && (
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip icon={<ScheduleRoundedIcon />} label="Every…" color={mode === 'every' ? 'primary' : 'default'} onClick={() => setMode('every')} />
                  <Chip icon={<CalendarMonthOutlinedIcon />} label="At set times" color={mode === 'times' ? 'primary' : 'default'} onClick={() => setMode('times')} />
                  {mode === 'every' ? (
                    <TextField select size="small" label="Every" value={every} onChange={(e) => setEvery(Number(e.target.value))} sx={{ width: 140 }}>
                      {[5, 10, 15, 30, 60].map((m) => <MenuItem key={m} value={m}>{m} minutes</MenuItem>)}
                    </TextField>
                  ) : (
                    <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                      {Array.from({ length: 15 }, (_, i) => `${String(6 + i).padStart(2, '0')}:00`).map((h) => (
                        <Chip key={h} label={h} size="small" color={times.includes(h) ? 'primary' : 'default'} onClick={() => setTimes((t) => (t.includes(h) ? t.filter((x) => x !== h) : [...t, h]))} />
                      ))}
                    </Stack>
                  )}
                </Stack>
              )}
            </Stack>
          ),
        },
      ]}
    />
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
      {s.patrols.length === 0 && <Typography color="text.secondary">No patrols yet. Press New patrol.</Typography>}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 1.5 }}>
        {s.patrols.map((p) => (
          <Box key={p.id} sx={(t) => ({ border: 1, borderColor: 'divider', borderRadius: `${TOKENS.radius.lg}px`, p: 1.25, bgcolor: alpha(t.palette.background.paper, 0.6) })}>
            <Thumb src={cam(p.cameraId).src} h={100} />
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 1 }}>
              <Typography variant="subtitle2" noWrap sx={{ flex: 1, fontWeight: 600 }}>{p.name}</Typography>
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
                    <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontWeight: 600 }}>{x.id} · {x.name}</Typography>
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
                    <IconBtn label="Look at this view" onClick={() => setView({ yaw: v.yaw, pitch: v.pitch, fov: v.fov })}><Typography variant="caption" sx={{ fontWeight: 700 }}>{i + 1}</Typography></IconBtn>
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
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 1.5 }}>
        {s.tours.map((t) => (
          <Box key={t.id} sx={(th) => ({ border: 1, borderColor: 'divider', borderRadius: `${TOKENS.radius.lg}px`, p: 1.25, bgcolor: alpha(th.palette.background.paper, 0.6) })}>
            <Box sx={mapBox(150)}><PremiseMap route={t.route} labels={false} /></Box>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 1 }}>
              <Typography variant="subtitle2" noWrap sx={{ flex: 1, fontWeight: 600 }}>{t.name}</Typography>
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
                    <Box sx={{ width: 26, height: 26, borderRadius: '50%', bgcolor: S.info, color: '#FFFFFF', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700 }}>{i + 1}</Box>
                    <Typography variant="body2" sx={{ flex: 1 }}>{x} · {cam(x).name}</Typography>
                    <IconBtn label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUpwardRoundedIcon fontSize="small" /></IconBtn>
                    <IconBtn label="Move down" disabled={i === route.length - 1} onClick={() => move(i, 1)}><ArrowDownwardRoundedIcon fontSize="small" /></IconBtn>
                  </Stack>
                ))}
                {!clicking && route.length > 1 && <Typography variant="caption" color="text.secondary">then back to {route[0]}</Typography>}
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
                  {withViews.length === 0 && <Typography variant="caption" color="text.secondary">No camera on this route has saved views yet. Add them under Patrols.</Typography>}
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
            <Typography variant="caption" color="text.secondary">one day</Typography>
          </Box>
          <MovieFilterOutlinedIcon color="action" />
          <Box sx={(t) => ({ px: 2, py: 1, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.primary.main, 0.16), textAlign: 'center' })}>
            <Typography variant="h5">{h.daySeconds} s</Typography>
            <Typography variant="caption" color="text.secondary">highlight</Typography>
          </Box>
        </Stack>
        <Slider aria-label="Highlight length for one day" value={h.daySeconds} min={10} max={180} step={5} onChange={(_, v) => tmActions.setHighlight({ ...h, daySeconds: v as number })} />
        <Typography variant="caption" color="text.secondary">About {Math.round((dayMinutes * 60) / h.daySeconds)}× faster than real time</Typography>
      </TmCard>
      <TmCard sx={{ flex: '1 1 380px' }} title={<Titled title="Date range → highlight" info="For a range of days (e.g. a month), the highlight shows one picture per day. Set how long each day stays on screen." />}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Box sx={(t) => ({ px: 2, py: 1, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.primary.main, 0.08), textAlign: 'center' })}>
            <Typography variant="h5">30 days</Typography>
            <Typography variant="caption" color="text.secondary">example</Typography>
          </Box>
          <MovieFilterOutlinedIcon color="action" />
          <Box sx={(t) => ({ px: 2, py: 1, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.primary.main, 0.16), textAlign: 'center' })}>
            <Typography variant="h5">{Math.round(30 * h.rangeSecondsPerDay)} s</Typography>
            <Typography variant="caption" color="text.secondary">highlight</Typography>
          </Box>
        </Stack>
        <Slider aria-label="Seconds per day" value={h.rangeSecondsPerDay} min={0.5} max={5} step={0.5} marks onChange={(_, v) => tmActions.setHighlight({ ...h, rangeSecondsPerDay: v as number })} />
        <Typography variant="caption" color="text.secondary">{h.rangeSecondsPerDay} s per day</Typography>
      </TmCard>
    </Stack>
  )
}

export { REC_ICON, REC_LABEL }
