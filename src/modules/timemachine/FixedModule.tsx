import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Button, MenuItem, Slider, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, alpha } from '@mui/material'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import PauseRoundedIcon from '@mui/icons-material/PauseRounded'
import StopRoundedIcon from '@mui/icons-material/StopRounded'
import FiberManualRecordRoundedIcon from '@mui/icons-material/FiberManualRecordRounded'
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded'
import SkipPreviousRoundedIcon from '@mui/icons-material/SkipPreviousRounded'
import LockRoundedIcon from '@mui/icons-material/LockRounded'
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded'
import type { View } from '../earth/panoramaMath'
import PanoramaViewer from '../earth/PanoramaViewer'
import { NeutralChip, StatusChip } from '../../components/ui/figma'
import { TOKENS } from '../../theme/theme'
import { FOV_RANGE, Note, PITCH_RANGE, Seg, TmCard, TmViewer, ToolIcon, useTmSetting } from './tmUi'
import { INTERVAL_MINUTES, TM_CAMERAS, capturesOf, dailyOf, tmActions, useTmStore, type TmCapture } from './tmStore'
import { BottomStrip, CameraMarkers, GLASS, MiniMap, PremiseMap, VIEW_H, usePremiseNav } from './tmPremise'

const S = TOKENS.status
const cam = (id: string) => TM_CAMERAS.find((c) => c.id === id) ?? TM_CAMERAS[0]
const t = (iso: string) => iso.replace('T', ' · ')
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })

/* ================================================================== How it works */

export function HowItWorksTab() {
  const s = useTmStore()
  const steps = [
    ['1 · Fixed 360 camera', 'Mounted for good (Cupola). Placed once on the premise map with its north offset, so the app knows where every camera is and which way you look.'],
    ['2 · Recorder service', `Every ${INTERVAL_MINUTES} min (setting) it saves a 30 s clip from each camera, plus an extra one when a ticket is created.`],
    ['3 · Storage', 'The clip file goes to storage: tm/<camera>/<yyyymmddhhmm>.mp4. Old clips are thinned out by the retention rule.'],
    ['4 · Database row', 'One row per clip in tm_captures: camera, time, file, length, source. This is all the screens need.'],
    ['5 · Time Machine screens', 'Site view, Time lapse, Compare and Patrol read rows by camera + time. You move across the premise map from camera to camera; the time stays.'],
  ]
  const last = [...s.captures].slice(-6).reverse()
  return (
    <Stack spacing={2.5}>
      <TmCard title="How the Time Machine works (fixed cameras)" actions={<NeutralChip label="Mobile-camera inspection: separate design (CEO, 8 Dec)" />}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(5, minmax(0,1fr))' }, gap: 1.5, alignItems: 'stretch' }}>
          {steps.map(([h, b], i) => (
            <Stack key={h} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Box sx={(th) => ({ flex: 1, height: '100%', p: 1.5, borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(th.palette.background.paper, 0.7) })}>
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{h}</Typography>
                <Typography variant="body2" color="text.secondary">{b}</Typography>
              </Box>
              {i < steps.length - 1 && <ArrowForwardRoundedIcon sx={{ color: 'text.secondary', display: { xs: 'none', md: 'block' } }} />}
            </Stack>
          ))}
        </Box>
        <Note>Why fixed cameras: the camera never moves, so the same spot lines up on every date. That removes the tripod "true north" problem (992h) and makes compare and time lapse exact.</Note>
      </TmCard>

      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Live: newest rows in tm_captures" sx={{ flex: '3 1 560px' }} bodySx={{ p: 0 }} actions={<StatusChip label={`${s.captures.length} rows`} color={S.info} dot={false} />}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow>{['id', 'camera_id', 'captured_at', 'seconds', 'source', 'file'].map((h) => <TableCell key={h} sx={{ fontFamily: 'monospace' }}>{h}</TableCell>)}</TableRow></TableHead>
              <TableBody>
                {last.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>{c.id}</TableCell>
                    <TableCell>{c.cameraId}</TableCell>
                    <TableCell>{t(c.at)}</TableCell>
                    <TableCell>{c.seconds}</TableCell>
                    <TableCell>{c.source}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 12, color: 'text.secondary' }}>{c.file.split(' → ')[0]}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Box sx={{ p: 2 }}><Note>Go to Cameras & Recording and press Start: a new row appears here every second (one demo second = {INTERVAL_MINUTES} minutes).</Note></Box>
        </TmCard>
        <TmCard title="Proposed data model" sx={{ flex: '2 1 360px' }}>
          <Box component="pre" sx={{ m: 0, fontSize: 12, lineHeight: 1.6, whiteSpace: 'pre-wrap', color: 'text.secondary' }}>
{`tm_cameras   id, name, site, stream_url,
             north_offset, x, y, heading

tm_captures  id, camera_id, captured_at,
             seconds, file_path, source
             (schedule | ticket | manual)

tm_settings  interval_min, clip_seconds,
             working_hours, retention`}
          </Box>
          <Note>Questions for the TD: does the Cupola control centre already record continuously (then the recorder only indexes its files), and what is the stream / snapshot URL?</Note>
        </TmCard>
      </Stack>
    </Stack>
  )
}

/* ================================================================== Cameras & recording */

export function CamerasTab() {
  const s = useTmStore()
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Fixed cameras" sx={{ flex: '3 1 620px' }} bodySx={{ p: 0 }} actions={<Button size="small" variant="outlined" startIcon={<RestartAltRoundedIcon />} onClick={tmActions.reset}>Reset demo data</Button>}>
          <Table size="small">
            <TableHead><TableRow>{['Camera', 'Stream', 'North offset', 'Captures', 'Last capture', 'Recorder', ''].map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {TM_CAMERAS.map((c) => {
                const rows = capturesOf(s, c.id)
                const on = !!s.recording[c.id]
                return (
                  <TableRow key={c.id} hover>
                    <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{c.id} · {c.name}</Typography><Typography variant="caption" color="text.secondary">{c.site}</Typography></TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>rtsp://{c.ip}/360</TableCell>
                    <TableCell>{c.northOffset}° <Typography component="span" variant="caption" color="text.secondary">(set once)</Typography></TableCell>
                    <TableCell>{rows.length}</TableCell>
                    <TableCell>{t(rows.at(-1)?.at ?? '—')}</TableCell>
                    <TableCell>{on ? <StatusChip label={`Recording every ${INTERVAL_MINUTES} min`} color={S.danger} /> : <NeutralChip label="Stopped" />}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1}>
                        <Button size="small" variant={on ? 'outlined' : 'contained'} startIcon={on ? <StopRoundedIcon /> : <FiberManualRecordRoundedIcon />} onClick={() => tmActions.setRecording(c.id, !on)}>{on ? 'Stop' : 'Start'}</Button>
                        <ToolIcon label="Capture now" onClick={() => tmActions.captureNow(c.id)}><PhotoCameraOutlinedIcon fontSize="small" /></ToolIcon>
                      </Stack>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          <Box sx={{ p: 2 }}><Note>Recorder clock: {t(s.clock)}. In the demo one second = {INTERVAL_MINUTES} minutes, so a working day fills in under a minute.</Note></Box>
        </TmCard>
        <TmCard title="Premise map (configuration)" sx={{ flex: '2 1 460px' }}>
          <Box sx={(th) => ({ aspectRatio: '5 / 3', borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(th.palette.background.paper, 0.6), color: 'text.primary' })}>
            <PremiseMap />
          </Box>
          <Note>Each camera is placed once on the premise map with its north offset. From that, every screen knows where the other cameras are and which way you are looking.</Note>
        </TmCard>
      </Stack>
      <TmCard title="Recorder log">
        <Box sx={{ maxHeight: 220, overflow: 'auto', fontFamily: 'monospace', fontSize: 12, lineHeight: 1.7 }}>
          {s.log.map((l, i) => <div key={i}>{l}</div>)}
        </Box>
      </TmCard>
    </Stack>
  )
}

/* ================================================================== shared bits for viewing screens */

const W = { color: '#FFFFFF' }
const dim = { color: 'rgba(255,255,255,0.72)' }
const glassBtn = { color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.5)' }
const minutes = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16))

function Missing({ text }: { text: string }) {
  return (
    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', bgcolor: TOKENS.light.header, color: '#FFFFFF', zIndex: 0 }}>
      <Typography variant="subtitle2">{text}</Typography>
    </Box>
  )
}

/* ================================================================== Site view (one moment, move across the premise) */

export function TimelineTab() {
  const s = useTmStore()
  const nav = usePremiseNav('C2')
  const days = useMemo(() => [...new Set(s.captures.map((c) => c.at.slice(0, 10)))].sort(), [s])
  const [date, setDate] = useState('2026-12-08')
  const [at, setAt] = useState('09:00')
  const clips = capturesOf(s, nav.camId).filter((c) => c.at.startsWith(date))
  // The clip nearest the chosen time, for whichever camera you are at (time stays when you move).
  const current = clips.reduce<TmCapture | undefined>((best, c) => (!best || Math.abs(minutes(c.at) - minutes(`${date}T${at}`)) < Math.abs(minutes(best.at) - minutes(`${date}T${at}`)) ? c : best), undefined)
  const START = 6 * 60
  const END = 20 * 60
  const step = (d: number) => {
    const i = clips.findIndex((c) => c.id === current?.id)
    const n = clips[i + d]
    if (n) setAt(n.at.slice(11, 16))
  }
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Day" value={date} onChange={(e) => setDate(e.target.value)} sx={{ width: 170 }}>
          {days.slice().reverse().map((d) => <MenuItem key={d} value={d}>{day(d)}</MenuItem>)}
        </TextField>
        <StatusChip label={`${nav.camId} · ${nav.cam.name} · ${clips.length} clips this day`} color={S.success} dot={false} />
        <Typography variant="caption" color="text.secondary">Move around the premise with the camera markers in the view or on the map. The time stays the same when you move.</Typography>
        <Box sx={{ flex: 1 }} />
        <Button size="small" variant="contained" disabled={!current} onClick={() => tmActions.captureNow(nav.camId, 'ticket')}>Create ticket from this frame</Button>
      </Stack>
      <Box sx={{ position: 'relative' }}>
        {current ? (
          <TmViewer src={nav.cam.src} filter={current.look} view={nav.view} onViewChange={nav.setView} height={VIEW_H} fadeKey={nav.camId} info={<><strong>{nav.camId} · {nav.cam.name}</strong><br />{t(current.at)} · {current.source}</>}
            overlay={<><CameraMarkers from={nav.cam} view={nav.view} onPick={(id) => nav.hop(id)} /><MiniMap active={nav.camId} view={nav.view} onPick={(id) => nav.hop(id)} /></>} />
        ) : (
          <Box sx={{ position: 'relative', height: VIEW_H, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden' }}>
            <Missing text={`${nav.camId} has no clips on ${day(date)} (camera offline)`} />
            <MiniMap active={nav.camId} view={nav.view} onPick={(id) => nav.hop(id)} />
          </Box>
        )}
        <BottomStrip>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <ToolIcon label="Previous clip" onClick={() => step(-1)}><SkipPreviousRoundedIcon sx={W} /></ToolIcon>
            <Typography variant="subtitle2" sx={{ ...W, minWidth: 48 }}>{current?.at.slice(11, 16) ?? at}</Typography>
            <ToolIcon label="Next clip" onClick={() => step(1)}><SkipNextRoundedIcon sx={W} /></ToolIcon>
            <Box sx={{ flex: 1, position: 'relative', height: 30, borderRadius: 1, bgcolor: 'rgba(255,255,255,0.12)' }}>
              {clips.map((c) => (
                <Box key={c.id} component="button" aria-label={`Clip ${t(c.at)}`} onClick={() => setAt(c.at.slice(11, 16))}
                  sx={{ position: 'absolute', left: `${((minutes(c.at) - START) / (END - START)) * 100}%`, top: 3, width: 6, height: 24, ml: '-3px', p: 0, border: 0, borderRadius: 1, cursor: 'pointer', bgcolor: c.source === 'ticket' ? S.info : S.warning, outline: current?.id === c.id ? '3px solid #FFFFFF' : 'none' }} />
              ))}
            </Box>
            <Typography variant="caption" sx={dim}>06:00–20:00</Typography>
          </Stack>
        </BottomStrip>
      </Box>
    </Stack>
  )
}

/* ================================================================== Time lapse */

export function FixedTimeLapseTab() {
  const s = useTmStore()
  const [perDate] = useTmSetting('secondsPerDate', 1)
  const nav = usePremiseNav('C2')
  const list = useMemo(() => dailyOf(s, nav.camId), [s, nav.camId])
  const [date, setDate] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const idx = Math.max(0, date ? list.findIndex((c) => c.at.startsWith(date)) : 0)
  const cap = date ? list.find((c) => c.at.startsWith(date)) : list[0]
  const go = (i: number) => setDate(list[(i + list.length) % list.length].at.slice(0, 10))
  useEffect(() => {
    if (!playing) return
    const h = window.setTimeout(() => go(idx + 1), perDate * 1000)
    return () => window.clearTimeout(h)
  })
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <StatusChip label={`${nav.camId} · ${nav.cam.name} · one frame per day · ${list.length} days`} color={S.info} dot={false} />
        <Typography variant="caption" color="text.secondary">Turn or zoom while it plays: every day keeps that view (567). Move to another camera and the date stays.</Typography>
      </Stack>
      <Box sx={{ position: 'relative' }}>
        {cap ? (
          <TmViewer src={nav.cam.src} filter={cap.look} view={nav.view} onViewChange={nav.setView} height={VIEW_H} fadeKey={nav.camId} info={<><strong>{nav.camId} · {nav.cam.name}</strong><br />{t(cap.at)}</>}
            overlay={<><CameraMarkers from={nav.cam} view={nav.view} onPick={(id) => nav.hop(id)} /><MiniMap active={nav.camId} view={nav.view} onPick={(id) => nav.hop(id)} bottom={96} /></>} />
        ) : (
          <Box sx={{ position: 'relative', height: VIEW_H, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden' }}>
            <Missing text={`${nav.camId} has no frame on ${date && day(date)} (camera offline)`} />
            <MiniMap active={nav.camId} view={nav.view} onPick={(id) => nav.hop(id)} bottom={96} />
          </Box>
        )}
        <Box sx={{ ...GLASS, position: 'absolute', left: 16, right: 16, bottom: 16, borderRadius: `${TOKENS.radius.md}px`, px: 2, py: 0.75, zIndex: 2 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <ToolIcon label="Previous day" onClick={() => go(idx - 1)}><SkipPreviousRoundedIcon sx={W} /></ToolIcon>
            <Button variant="contained" size="small" startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />} onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</Button>
            <ToolIcon label="Next day" onClick={() => go(idx + 1)}><SkipNextRoundedIcon sx={W} /></ToolIcon>
            <Typography variant="subtitle2" sx={{ ...W, minWidth: 110 }}>{date ? day(date) : list[0] && day(list[0].at)}</Typography>
            <Slider aria-label="Day" value={idx} min={0} max={Math.max(0, list.length - 1)} marks onChange={(_, v) => { setPlaying(false); go(v as number) }} sx={{ color: '#FFFFFF', flex: 1 }} />
            <Typography variant="caption" sx={dim}>{perDate} s / day</Typography>
          </Stack>
        </Box>
      </Box>
    </Stack>
  )
}

/* ================================================================== Compare */

export function FixedCompareTab() {
  const s = useTmStore()
  const [fov] = useTmSetting('fov', 55)
  const [camId, setCamId] = useState('C2')
  const list = useMemo(() => dailyOf(s, camId), [s, camId])
  const [leftId, setLeftId] = useState<string | null>(null)
  const [rightId, setRightId] = useState<string | null>(null)
  const left = list.find((c) => c.id === leftId) ?? list[0]
  const right = list.find((c) => c.id === rightId) ?? list.at(-1)!
  const [mode, setMode] = useState<'side' | 'slider'>('side')
  const [locked, setLocked] = useState(true)
  const [lv, setLv] = useState<View>({ yaw: 30, pitch: -8, fov })
  const [rv, setRv] = useState<View>({ yaw: 30, pitch: -8, fov })
  const [split, setSplit] = useState(50)
  const rView = locked ? lv : rv
  const setR = (v: View) => (locked ? setLv(v) : setRv(v))
  const pick = (value: string, set: (v: string) => void, label: string) => (
    <TextField select size="small" label={label} value={value} onChange={(e) => set(e.target.value)} sx={{ minWidth: 170 }}>
      {list.map((c) => <MenuItem key={c.id} value={c.id}>{day(c.at)}</MenuItem>)}
    </TextField>
  )
  const pane = (c: TmCapture, v: View, set: (v: View) => void, side: string) => (
    <TmViewer src={cam(camId).src} filter={c.look} view={v} onViewChange={set} height={VIEW_H} info={<><strong>{camId} · {side}</strong><br />{t(c.at)}</>} />
  )
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Camera" value={camId} onChange={(e) => { setCamId(e.target.value); setLeftId(null); setRightId(null) }} sx={{ minWidth: 200 }}>
          {TM_CAMERAS.map((c) => <MenuItem key={c.id} value={c.id}>{c.id} · {c.name}</MenuItem>)}
        </TextField>
        {pick(left.id, setLeftId, 'Before')}
        {pick(right.id, setRightId, 'After')}
        <StatusChip label="Same fixed camera: already aligned" color={S.success} />
        <Box sx={{ flex: 1 }} />
        <Seg label="Compare mode" value={mode} onChange={setMode} options={[{ value: 'side', label: 'Side by side' }, { value: 'slider', label: 'Slider' }]} />
        <Button variant={locked ? 'contained' : 'outlined'} startIcon={locked ? <LockRoundedIcon /> : <LockOpenRoundedIcon />} onClick={() => { if (locked) setRv(lv); setLocked((l) => !l) }}>{locked ? 'Locked' : 'Unlocked'}</Button>
      </Stack>
      {mode === 'side' ? (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Box sx={{ flex: '1 1 420px' }}>{pane(left, lv, setLv, 'before')}</Box>
          <Box sx={{ flex: '1 1 420px' }}>{pane(right, rView, setR, 'after')}</Box>
        </Stack>
      ) : (
        <Box sx={{ position: 'relative', height: VIEW_H, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden' }}>
          <Box sx={{ position: 'absolute', inset: 0 }}><PanoramaViewer src={cam(camId).src} view={lv} fovRange={FOV_RANGE} pitchRange={PITCH_RANGE} onViewChange={setLv} cssFilter={left.look} /></Box>
          <Box sx={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${split}%)`, pointerEvents: 'none' }}><PanoramaViewer src={cam(camId).src} view={lv} fovRange={FOV_RANGE} pitchRange={PITCH_RANGE} onViewChange={setLv} cssFilter={right.look} /></Box>
          <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${split}%`, width: 3, bgcolor: '#FFFFFF' }} />
          <Box sx={{ ...GLASS, position: 'absolute', top: 12, left: 12, px: 1.25, py: 0.5, borderRadius: 1, fontSize: 12 }}>Before · {t(left.at)}</Box>
          <Box sx={{ ...GLASS, position: 'absolute', top: 12, right: 12, px: 1.25, py: 0.5, borderRadius: 1, fontSize: 12 }}>After · {t(right.at)}</Box>
          <Box sx={{ position: 'absolute', left: 16, right: 16, bottom: 10 }}><Slider aria-label="Split" value={split} onChange={(_, v) => setSplit(v as number)} sx={{ color: '#FFFFFF' }} /></Box>
        </Box>
      )}
    </Stack>
  )
}

/* ================================================================== Patrol (across the premise) */

export function FixedPatrolTab() {
  const s = useTmStore()
  const [turnS] = useTmSetting('turnSeconds', 8)
  const route = TM_CAMERAS.map((c) => c.id)
  const nav = usePremiseNav(route[0])
  const days = useMemo(() => dailyOf(s, 'C1'), [s])
  const [dayId, setDayId] = useState<string | null>(null)
  const when = (days.find((d) => d.id === dayId) ?? days.at(-1)!).at
  const [playing, setPlaying] = useState(false)
  const turned = useRef(0)
  const pos = route.indexOf(nav.camId)
  const next = route[(pos + 1) % route.length]
  const prev = route[(pos - 1 + route.length) % route.length]
  const cap = dailyOf(s, nav.camId).find((c) => c.at.slice(0, 10) === when.slice(0, 10))
  const hop = (id: string) => nav.hop(id, () => (turned.current = 0))
  useEffect(() => {
    if (!playing) return
    const stepDeg = 360 / (turnS * 10)
    const h = window.setTimeout(() => {
      if (!cap || turned.current >= 360) hop(next)
      else {
        turned.current += stepDeg
        nav.setView((v) => ({ ...v, yaw: v.yaw + stepDeg }))
      }
    }, cap ? 100 : 800)
    return () => window.clearTimeout(h)
  })
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Patrol at" value={dayId ?? days.at(-1)!.id} onChange={(e) => setDayId(e.target.value)} sx={{ width: 200 }}>
          {days.slice().reverse().map((d) => <MenuItem key={d.id} value={d.id}>{day(d.at)} · 09:00</MenuItem>)}
        </TextField>
        <NeutralChip label={`Route: ${route.join(' → ')} → ${route[0]}`} />
        <Typography variant="caption" color="text.secondary">At each camera: one full turn in {turnS} s, then it travels to the next camera on the premise (559, 949j). Offline cameras are skipped.</Typography>
      </Stack>
      <Box sx={{ position: 'relative' }}>
        {cap ? (
          <TmViewer src={nav.cam.src} filter={cap.look} view={nav.view} onViewChange={nav.setView} height={VIEW_H} fadeKey={nav.camId} corner={`Stop ${pos + 1} of ${route.length}`} info={<><strong>{nav.camId} · {nav.cam.name}</strong><br />{t(cap.at)}</>}
            overlay={<><CameraMarkers from={nav.cam} view={nav.view} onPick={hop} /><MiniMap active={nav.camId} view={nav.view} route={route} onPick={hop} bottom={84} /></>} />
        ) : (
          <Box sx={{ position: 'relative', height: VIEW_H, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden' }}>
            <Missing text={`${nav.camId} has no clip on ${day(when)}: skipping`} />
            <MiniMap active={nav.camId} view={nav.view} route={route} onPick={hop} bottom={84} />
          </Box>
        )}
        <Box sx={{ ...GLASS, position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 16, borderRadius: `${TOKENS.radius.pill}px`, px: 1.5, py: 0.5, zIndex: 2 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <ToolIcon label={`Previous camera · ${prev}`} onClick={() => hop(prev)}><SkipPreviousRoundedIcon sx={W} /></ToolIcon>
            <Button variant="contained" size="small" startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />} onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause patrol' : 'Play patrol'}</Button>
            <ToolIcon label={`Next camera · ${next}`} onClick={() => hop(next)}><SkipNextRoundedIcon sx={W} /></ToolIcon>
            <Button size="small" variant="outlined" sx={glassBtn} onClick={() => tmActions.captureNow(nav.camId, 'ticket')}>Create ticket here</Button>
          </Stack>
        </Box>
      </Box>
    </Stack>
  )
}
