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
import { ControlBar, FOV_RANGE, Note, PITCH_RANGE, Seg, TmCard, TmViewer, ToolIcon, useTmSetting } from './tmUi'
import { INTERVAL_MINUTES, TM_CAMERAS, capturesOf, dailyOf, tmActions, useTmStore, type TmCapture, type TmFixedCamera } from './tmStore'

const S = TOKENS.status
const cam = (id: string) => TM_CAMERAS.find((c) => c.id === id) ?? TM_CAMERAS[0]
const t = (iso: string) => iso.replace('T', ' · ')
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })

function CameraPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Seg label="Camera" value={value} onChange={onChange} options={TM_CAMERAS.map((c) => ({ value: c.id, label: `${c.id} · ${c.name}` }))} />
}

/** Site plan with the fixed cameras (click to pick). */
function SitePlan({ selected, onPick, height = 200 }: { selected?: string; onPick?: (id: string) => void; height?: number }) {
  return (
    <Box sx={(th) => ({ height, borderRadius: `${TOKENS.radius.md}px`, border: 1, borderColor: 'divider', bgcolor: alpha(th.palette.background.paper, 0.6), overflow: 'hidden' })}>
      <svg viewBox="0 0 1000 600" width="100%" height="100%" role="img" aria-label="Site plan with fixed cameras" style={{ display: 'block', fontFamily: TOKENS.font.body }}>
        <rect x={60} y={60} width={880} height={480} fill="none" stroke="currentColor" opacity={0.4} strokeWidth={4} />
        <path d="M500 60v300M60 360h440M640 220h300" stroke="currentColor" opacity={0.4} strokeWidth={4} fill="none" />
        {TM_CAMERAS.map((c) => (
          <g key={c.id} transform={`translate(${c.x} ${c.y})`} style={{ cursor: onPick ? 'pointer' : 'default' }} onClick={() => onPick?.(c.id)}>
            <path d="M0 0 L120 -55 L120 55 Z" fill={S.warning} opacity={0.2} transform={`rotate(${c.heading})`} />
            <rect x={-34} y={-20} width={68} height={40} rx={8} fill={S.warning} stroke={selected === c.id ? S.danger : 'none'} strokeWidth={5} />
            <text y={8} textAnchor="middle" fill="#FFFFFF" fontSize={22} fontWeight={700}>{c.id}</text>
          </g>
        ))}
      </svg>
    </Box>
  )
}

/* ================================================================== How it works */

export function HowItWorksTab() {
  const s = useTmStore()
  const steps = [
    ['1 · Fixed 360 camera', 'Mounted for good (Cupola). Streams over RTSP. North offset is set once at installation, so every picture faces the same way.'],
    ['2 · Recorder service', `Every ${INTERVAL_MINUTES} min (setting) it saves a 30 s clip from each camera, plus an extra one when a ticket is created.`],
    ['3 · Storage', 'The clip file goes to storage: tm/<camera>/<yyyymmddhhmm>.mp4. Old clips are thinned out by the retention rule.'],
    ['4 · Database row', 'One row per clip in tm_captures: camera, time, file, length, source. This is all the screens need.'],
    ['5 · Time Machine screens', 'Timeline, Time lapse, Compare and Patrol only read rows by camera + time and show the matching clip in the shared 360 viewer.'],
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
        <TmCard title="Fixed cameras" sx={{ flex: '3 1 600px' }} bodySx={{ p: 0 }} actions={<Button size="small" variant="outlined" startIcon={<RestartAltRoundedIcon />} onClick={tmActions.reset}>Reset demo data</Button>}>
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
        <TmCard title="Site" sx={{ flex: '1 1 300px', maxWidth: 380 }}>
          <SitePlan />
          <Note>Each camera covers its area all day. No one has to walk or carry a camera.</Note>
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

/* ================================================================== Timeline (one day) */

export function TimelineTab() {
  const s = useTmStore()
  const [fov] = useTmSetting('fov', 55)
  const [camId, setCamId] = useState('C1')
  const days = useMemo(() => [...new Set(capturesOf(s, camId).map((c) => c.at.slice(0, 10)))], [s, camId])
  const [date, setDate] = useState('2026-12-08')
  const clips = capturesOf(s, camId).filter((c) => c.at.startsWith(date))
  const [sel, setSel] = useState<string | null>(null)
  const current = clips.find((c) => c.id === sel) ?? clips.at(-1)
  const [view, setView] = useState<View>({ yaw: 30, pitch: -8, fov })
  const minutes = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16))
  const START = 6 * 60
  const END = 20 * 60
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <CameraPicker value={camId} onChange={(v) => { setCamId(v); setSel(null) }} />
        <TextField select size="small" label="Day" value={date} onChange={(e) => { setDate(e.target.value); setSel(null) }} sx={{ width: 180 }}>
          {days.slice().reverse().map((d) => <MenuItem key={d} value={d}>{day(d)}</MenuItem>)}
        </TextField>
        <StatusChip label={`${clips.length} clips on this day`} color={S.success} dot={false} />
      </Stack>
      <TmCard title={current ? `${camId} · ${t(current.at)}` : `${camId} · no clips`} actions={<Button size="small" variant="contained" disabled={!current} onClick={() => tmActions.captureNow(camId, 'ticket')}>Create ticket from this frame</Button>}>
        {current ? (
          <TmViewer src={cam(camId).src} filter={current.look} view={view} onViewChange={setView} height={430} fadeKey={current.id} info={<><strong>{camId} · {cam(camId).name}</strong><br />{t(current.at)} · clip {current.seconds} s · {current.source}</>} corner={`row ${current.id}`} />
        ) : (
          <Box sx={{ py: 8, textAlign: 'center' }}><Typography variant="subtitle2">No clips for this camera on this day</Typography><Note>The camera was offline or the recorder was stopped.</Note></Box>
        )}
        <Box>
          <Box sx={(th) => ({ position: 'relative', height: 34, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(th.palette.primary.main, 0.08) })}>
            {clips.map((c) => (
              <Box
                key={c.id}
                component="button"
                aria-label={`Clip ${t(c.at)}`}
                onClick={() => setSel(c.id)}
                sx={{ position: 'absolute', left: `${((minutes(c.at) - START) / (END - START)) * 100}%`, top: 4, width: 6, height: 26, ml: '-3px', p: 0, border: 0, borderRadius: 1, cursor: 'pointer', bgcolor: c.source === 'ticket' ? S.info : S.warning, outline: current?.id === c.id ? `3px solid ${S.danger}` : 'none' }}
              />
            ))}
          </Box>
          <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 0.5 }}>
            {[6, 8, 10, 12, 14, 16, 18, 20].map((h) => <Typography key={h} variant="caption" color="text.secondary">{String(h).padStart(2, '0')}:00</Typography>)}
          </Stack>
        </Box>
        <ControlBar>
          <ToolIcon label="Previous clip" onClick={() => { const i = clips.findIndex((c) => c.id === current?.id); if (i > 0) setSel(clips[i - 1].id) }}><SkipPreviousRoundedIcon /></ToolIcon>
          <ToolIcon label="Next clip" onClick={() => { const i = clips.findIndex((c) => c.id === current?.id); if (i < clips.length - 1) setSel(clips[i + 1].id) }}><SkipNextRoundedIcon /></ToolIcon>
          <Typography variant="caption" color="text.secondary">Orange = scheduled clip · blue = ticket event · the view stays where you put it when you change clip.</Typography>
        </ControlBar>
      </TmCard>
    </Stack>
  )
}

/* ================================================================== Time lapse */

export function FixedTimeLapseTab() {
  const s = useTmStore()
  const [fov] = useTmSetting('fov', 55)
  const [perDate] = useTmSetting('secondsPerDate', 1)
  const [camId, setCamId] = useState('C1')
  const list = useMemo(() => dailyOf(s, camId), [s, camId])
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState<View>({ yaw: 30, pitch: -8, fov })
  const i = Math.min(idx, list.length - 1)
  const cap = list[i]
  useEffect(() => {
    if (!playing) return
    const h = window.setTimeout(() => setIdx(i < list.length - 1 ? i + 1 : 0), perDate * 1000)
    return () => window.clearTimeout(h)
  })
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <CameraPicker value={camId} onChange={(v) => { setCamId(v); setIdx(0) }} />
        <StatusChip label={`View locked for all ${list.length} days · ${Math.round(view.yaw)}° / ${Math.round(view.pitch)}° / ${Math.round(view.fov)}°`} color={S.info} />
      </Stack>
      <TmCard title={`Time lapse · ${camId} · one frame per day`}>
        <TmViewer src={cam(camId).src} filter={cap?.look} view={view} onViewChange={setView} height={440} fadeKey={cap?.id} info={<><strong>{camId} · {cam(camId).name}</strong><br />{cap ? t(cap.at) : ''}</>} corner={`${i + 1} of ${list.length} days`} />
        <Box sx={{ px: 1 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
            <Typography variant="caption" color="text.secondary">Start · {day(list[0].at)}</Typography>
            <Typography variant="caption" sx={{ fontWeight: 600 }}>{cap && day(cap.at)}</Typography>
            <Typography variant="caption" color="text.secondary">End · {day(list.at(-1)!.at)}</Typography>
          </Stack>
          <Slider aria-label="Day" value={i} min={0} max={list.length - 1} marks onChange={(_, v) => { setPlaying(false); setIdx(v as number) }} valueLabelDisplay="auto" valueLabelFormat={(v) => day(list[v].at)} />
        </Box>
        <ControlBar>
          <ToolIcon label="Previous day" onClick={() => setIdx(Math.max(0, i - 1))}><SkipPreviousRoundedIcon /></ToolIcon>
          <Button variant="contained" size="small" startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />} onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</Button>
          <ToolIcon label="Next day" onClick={() => setIdx(Math.min(list.length - 1, i + 1))}><SkipNextRoundedIcon /></ToolIcon>
          <Typography variant="caption" color="text.secondary">{perDate} s per day (Settings). Turn or zoom the view while it plays: every day keeps that view (567). Missing days (C2, 4–5 Dec) are simply skipped.</Typography>
        </ControlBar>
      </TmCard>
    </Stack>
  )
}

/* ================================================================== Compare */

export function FixedCompareTab() {
  const s = useTmStore()
  const [fov] = useTmSetting('fov', 55)
  const [camId, setCamId] = useState('C1')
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
    <TextField select size="small" label={label} value={value} onChange={(e) => set(e.target.value)} sx={{ minWidth: 190 }}>
      {list.map((c) => <MenuItem key={c.id} value={c.id}>{day(c.at)}</MenuItem>)}
    </TextField>
  )
  const pane = (c: TmCapture, v: View, set: (v: View) => void, side: string) => (
    <TmViewer src={cam(camId).src} filter={c.look} view={v} onViewChange={set} height={420} info={<><strong>{camId} · {side}</strong><br />{t(c.at)}</>} />
  )
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <CameraPicker value={camId} onChange={(v) => { setCamId(v); setLeftId(null); setRightId(null) }} />
        <StatusChip label="Same camera both sides: already aligned, no manual matching" color={S.success} />
        <Box sx={{ flex: 1 }} />
        <Seg label="Compare mode" value={mode} onChange={setMode} options={[{ value: 'side', label: 'Side by side' }, { value: 'slider', label: 'Slider' }]} />
        <Button variant={locked ? 'contained' : 'outlined'} startIcon={locked ? <LockRoundedIcon /> : <LockOpenRoundedIcon />} onClick={() => { if (locked) setRv(lv); setLocked((l) => !l) }}>{locked ? 'Locked' : 'Unlocked'}</Button>
      </Stack>
      <TmCard title={`${camId} · ${cam(camId).name}`} actions={<>{pick(left.id, setLeftId, 'Before')}{pick(right.id, setRightId, 'After')}</>}>
        {mode === 'side' ? (
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Box sx={{ flex: '1 1 420px' }}>{pane(left, lv, setLv, 'before')}</Box>
            <Box sx={{ flex: '1 1 420px' }}>{pane(right, rView, setR, 'after')}</Box>
          </Stack>
        ) : (
          <Box sx={{ position: 'relative', height: 460, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden' }}>
            <Box sx={{ position: 'absolute', inset: 0 }}><PanoramaViewer src={cam(camId).src} view={lv} fovRange={FOV_RANGE} pitchRange={PITCH_RANGE} onViewChange={setLv} cssFilter={left.look} /></Box>
            <Box sx={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${split}%)`, pointerEvents: 'none' }}><PanoramaViewer src={cam(camId).src} view={lv} fovRange={FOV_RANGE} pitchRange={PITCH_RANGE} onViewChange={setLv} cssFilter={right.look} /></Box>
            <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${split}%`, width: 3, bgcolor: '#FFFFFF' }} />
            <Box sx={{ position: 'absolute', left: 16, right: 16, bottom: 10 }}><Slider aria-label="Split" value={split} onChange={(_, v) => setSplit(v as number)} sx={{ color: '#FFFFFF' }} /></Box>
          </Box>
        )}
        <Note>Locked: drag either side and both turn together (561B). Unlocked: each side moves on its own. With fixed cameras no north correction is needed.</Note>
      </TmCard>
    </Stack>
  )
}

/* ================================================================== Patrol (camera hop) */

export function FixedPatrolTab() {
  const s = useTmStore()
  const [fov] = useTmSetting('fov', 55)
  const [turnS] = useTmSetting('turnSeconds', 8)
  const [moveMs] = useTmSetting('transitionMs', 1200)
  const days = useMemo(() => dailyOf(s, 'C1'), [s])
  const [dayId, setDayId] = useState<string | null>(null)
  const when = (days.find((d) => d.id === dayId) ?? days.at(-1)!).at
  const [at, setAt] = useState(0)
  const [view, setView] = useState<View>({ yaw: 0, pitch: -6, fov })
  const [playing, setPlaying] = useState(false)
  const turned = useRef(0)
  const busy = useRef(false)
  const stop: TmFixedCamera = TM_CAMERAS[at]
  const cap = dailyOf(s, stop.id).find((c) => c.at.slice(0, 10) === when.slice(0, 10))
  const go = (n: number) => {
    if (busy.current) return
    busy.current = true
    setView((v) => ({ ...v, fov: Math.max(FOV_RANGE[0], fov * 0.72) }))
    window.setTimeout(() => {
      setAt(((n % TM_CAMERAS.length) + TM_CAMERAS.length) % TM_CAMERAS.length)
      setView((v) => ({ ...v, fov }))
      turned.current = 0
      busy.current = false
    }, moveMs * 0.6)
  }
  useEffect(() => {
    if (!playing) return
    const step = 360 / (turnS * 10)
    const h = window.setTimeout(() => {
      if (turned.current >= 360) go(at + 1)
      else {
        turned.current += step
        setView((v) => ({ ...v, yaw: v.yaw + step }))
      }
    }, 100)
    return () => window.clearTimeout(h)
  })
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Patrol at" value={dayId ?? days.at(-1)!.id} onChange={(e) => setDayId(e.target.value)} sx={{ width: 200 }}>
          {days.slice().reverse().map((d) => <MenuItem key={d.id} value={d.id}>{day(d.at)} · 09:00</MenuItem>)}
        </TextField>
        <NeutralChip label={`Route: ${TM_CAMERAS.map((c) => c.id).join(' → ')} → ${TM_CAMERAS[0].id}`} />
      </Stack>
      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title={`Patrol · ${stop.id} (${at + 1} of ${TM_CAMERAS.length})`} sx={{ flex: '3 1 600px' }}>
          {cap ? (
            <TmViewer
              src={stop.src}
              filter={cap.look}
              view={view}
              onViewChange={setView}
              height={440}
              fadeKey={`${stop.id}-${when}`}
              arrows={[{ key: 'n', label: `Next camera · ${TM_CAMERAS[(at + 1) % TM_CAMERAS.length].id}`, left: 50, top: 76, rotate: 0, onClick: () => go(at + 1) }]}
              info={<><strong>{stop.id} · {stop.name}</strong><br />{t(cap.at)}</>}
            />
          ) : (
            <Box sx={{ py: 8, textAlign: 'center' }}><Typography variant="subtitle2">{stop.id} has no clip on {day(when)}</Typography><Button sx={{ mt: 1 }} onClick={() => go(at + 1)}>Skip to next camera</Button></Box>
          )}
          <ControlBar>
            <ToolIcon label="Previous camera" onClick={() => go(at - 1)}><SkipPreviousRoundedIcon /></ToolIcon>
            <Button variant="contained" size="small" startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />} onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</Button>
            <ToolIcon label="Next camera" onClick={() => go(at + 1)}><SkipNextRoundedIcon /></ToolIcon>
            <Typography variant="caption" color="text.secondary">Each camera: one full turn in {turnS} s, then zoom-and-fade to the next camera at the same moment in time (559, 949j).</Typography>
          </ControlBar>
        </TmCard>
        <TmCard title="Route" sx={{ flex: '1 1 300px', maxWidth: 380 }}>
          <SitePlan selected={stop.id} onPick={(id) => go(TM_CAMERAS.findIndex((c) => c.id === id))} />
          <Note>Click a camera to jump there.</Note>
        </TmCard>
      </Stack>
    </Stack>
  )
}
