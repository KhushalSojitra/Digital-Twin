import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Chip, MenuItem, Slider, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import PauseRoundedIcon from '@mui/icons-material/PauseRounded'
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded'
import SkipPreviousRoundedIcon from '@mui/icons-material/SkipPreviousRounded'
import LockRoundedIcon from '@mui/icons-material/LockRounded'
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded'
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined'
import PanToolOutlinedIcon from '@mui/icons-material/PanToolOutlined'
import TodayOutlinedIcon from '@mui/icons-material/TodayOutlined'
import DateRangeOutlinedIcon from '@mui/icons-material/DateRangeOutlined'
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded'
import type { View } from '../earth/panoramaMath'
import { NeutralChip, StatusChip } from '../../components/ui/figma'
import { TOKENS } from '../../theme/theme'
import { TmCard, TmViewer, useTmSetting } from './tmUi'
import { BottomStrip, CameraMarkers, GLASS, MiniMap, VIEW_H, camById, usePremiseNav } from './tmPremise'
import { RecordingDatePicker } from './tmCalendar'
import { IconBtn, Titled } from './tmWizard'
import { TOUR_MODES, presetsFor } from './SetupScreens'
import { TM_CAMERAS, clipAt, clipsOn, recordedDays, tmActions, useTmStore, type TmCapture, type TmPreset } from './tmStore'

const S = TOKENS.status
const W = { color: '#FFFFFF' }
const dim = { color: 'rgba(255,255,255,0.75)' }
const t = (iso: string) => iso.replace('T', ' · ')
const minutes = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16))
const allDays = (s: ReturnType<typeof useTmStore>) => [...new Set(TM_CAMERAS.flatMap((c) => recordedDays(s, c.id)))].sort()

function CameraSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <TextField select size="small" label="Camera" value={value} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 210 }}>
      {TM_CAMERAS.map((c) => <MenuItem key={c.id} value={c.id}>{c.id} · {c.name}</MenuItem>)}
    </TextField>
  )
}

function Missing({ text }: { text: string }) {
  return <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', bgcolor: TOKENS.light.header, color: '#FFFFFF' }}><Typography variant="subtitle2">{text}</Typography></Box>
}

/** Auto (plays by itself) or Manual (you press next / previous). */
function AutoManual({ auto, setAuto }: { auto: boolean; setAuto: (a: boolean) => void }) {
  return (
    <Stack direction="row" spacing={0.5}>
      <IconBtn label="Auto: plays by itself" active={auto} onClick={() => setAuto(true)}><SmartToyOutlinedIcon /></IconBtn>
      <IconBtn label="Manual: you press next / previous" active={!auto} onClick={() => setAuto(false)}><PanToolOutlinedIcon /></IconBtn>
    </Stack>
  )
}

/* ================================================================== 360 view of a recording */

export function SiteViewScreen() {
  const s = useTmStore()
  const nav = usePremiseNav('C2')
  const days = useMemo(() => recordedDays(s, nav.camId), [s, nav.camId])
  const [date, setDate] = useState('2026-12-08')
  const [at, setAt] = useState('09:00')
  const day = days.includes(date) ? date : days.at(-1) ?? date
  const clips = clipsOn(s, nav.camId, day)
  const { clip, nearest } = clipAt(s, nav.camId, `${day}T${at}`)
  const cur = clip ?? nearest
  const START = 6 * 60
  const END = 20 * 60
  const continuous = nav.cam.rec?.type === 'continuous'
  const step = (d: number) => {
    const i = clips.findIndex((c) => c.at === cur?.at)
    const n = clips[i + d]
    if (n) setAt(n.at.slice(11, 16))
  }
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <RecordingDatePicker value={day} onChange={setDate} days={days} />
        <StatusChip label={`${nav.camId} · ${nav.cam.name}`} color={S.success} dot={false} />
        <Titled title="" info="Look anywhere in the 360 picture: drag to turn, scroll to zoom. Click a camera marker or a camera on the small map to move there; the time stays the same." />
      </Stack>
      <Box sx={{ position: 'relative' }}>
        {cur ? (
          <TmViewer src={nav.cam.src} filter={cur.look} view={nav.view} onViewChange={nav.setView} height={VIEW_H} fadeKey={nav.camId}
            info={<><strong>{nav.camId} · {nav.cam.name}</strong><br />{t(cur.at)}{!clip && ' (nearest)'}</>}
            overlay={<><CameraMarkers from={nav.cam} view={nav.view} onPick={(id) => nav.hop(id)} /><MiniMap active={nav.camId} view={nav.view} onPick={(id) => nav.hop(id)} /></>} />
        ) : (
          <Box sx={{ position: 'relative', height: VIEW_H, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden' }}>
            <Missing text={`${nav.camId}: no recording on this day`} />
            <MiniMap active={nav.camId} view={nav.view} onPick={(id) => nav.hop(id)} />
          </Box>
        )}
        <BottomStrip>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <IconBtn label="Previous recording" onClick={() => step(-1)}><SkipPreviousRoundedIcon sx={W} /></IconBtn>
            <Typography variant="subtitle2" sx={{ ...W, minWidth: 48 }}>{cur?.at.slice(11, 16) ?? at}</Typography>
            <IconBtn label="Next recording" onClick={() => step(1)}><SkipNextRoundedIcon sx={W} /></IconBtn>
            <Box
              role="slider"
              aria-label="Time of day"
              aria-valuenow={minutes(`${day}T${at}`)}
              onClick={(e) => {
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
                const m = Math.round(START + ((e.clientX - r.left) / r.width) * (END - START))
                setAt(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
              }}
              sx={{ flex: 1, position: 'relative', height: 30, borderRadius: 1, bgcolor: 'rgba(255,255,255,0.12)', cursor: 'pointer' }}
            >
              {continuous && clips.length > 0 && <Box sx={{ position: 'absolute', top: 10, height: 10, left: 0, width: `${((minutes(clips.at(-1)!.at) - START) / (END - START)) * 100}%`, bgcolor: S.success, borderRadius: 1 }} />}
              {!continuous && clips.map((c) => (
                <Box key={c.id} sx={{ position: 'absolute', left: `${((minutes(c.at) - START) / (END - START)) * 100}%`, top: 3, width: 6, height: 24, ml: '-3px', borderRadius: 1, bgcolor: c.source === 'manual' ? S.info : S.warning }} />
              ))}
              <Box sx={{ position: 'absolute', left: `${((minutes(cur?.at ?? `${day}T${at}`) - START) / (END - START)) * 100}%`, top: -2, bottom: -2, width: 3, ml: '-1px', bgcolor: '#FFFFFF' }} />
            </Box>
            <Typography variant="caption" sx={dim}>{continuous ? 'continuous' : `${clips.length} recordings`}</Typography>
          </Stack>
        </BottomStrip>
      </Box>
    </Stack>
  )
}

/* ================================================================== Compare up to 4 days */

export function CompareScreen() {
  const s = useTmStore()
  const [fov] = useTmSetting('fov', 55)
  const [camId, setCamId] = useState('C2')
  const days = useMemo(() => recordedDays(s, camId), [s, camId])
  const [count, setCount] = useState(2)
  const [picked, setPicked] = useState<string[]>([])
  const [locked, setLocked] = useState(true)
  const [views, setViews] = useState<View[]>(() => Array.from({ length: 4 }, () => ({ yaw: 30, pitch: -8, fov })))
  const defaults = [days[0], days.at(-1), days[Math.floor(days.length / 3)], days[Math.floor((2 * days.length) / 3)]]
  const dates = Array.from({ length: count }, (_, i) => (picked[i] && days.includes(picked[i]) ? picked[i] : defaults[i]) ?? days.at(-1)!)
  const setView = (i: number, v: View) => setViews((vs) => (locked ? vs.map(() => v) : vs.map((x, j) => (j === i ? v : x))))
  const h = count <= 2 ? VIEW_H : `calc((${VIEW_H}) / 2 - 4px)`
  const c = camById(camId)
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <CameraSelect value={camId} onChange={(v) => { setCamId(v); setPicked([]) }} />
        <Stack direction="row" spacing={0.5}>
          {[2, 3, 4].map((n) => <IconBtn key={n} label={`Compare ${n} days`} active={count === n} onClick={() => setCount(n)}><Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'inherit' }}>{n}</Typography></IconBtn>)}
        </Stack>
        <IconBtn label={locked ? 'Locked: all turn together (click to unlock)' : 'Unlocked: each moves alone (click to lock)'} active={locked} onClick={() => setLocked((l) => !l)}>{locked ? <LockRoundedIcon /> : <LockOpenRoundedIcon />}</IconBtn>
        <Titled title="" info="Same camera on up to 4 dates. Locked: drag any picture and all turn and zoom together. The camera never moves, so the pictures already line up." />
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: count === 1 ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
        {dates.map((d, i) => {
          const clip = clipAt(s, camId, `${d}T09:00`)
          const cap = clip.clip ?? clip.nearest
          return (
            <Box key={i} sx={{ position: 'relative', gridColumn: count === 3 && i === 2 ? '1 / -1' : undefined }}>
              {cap ? (
                <TmViewer src={c.src} filter={cap.look} view={views[i]} onViewChange={(v) => setView(i, v)} height={h} info={<><strong>{camId}</strong> · {t(cap.at)}</>} />
              ) : (
                <Box sx={{ position: 'relative', height: h, borderRadius: 1, overflow: 'hidden' }}><Missing text="No recording" /></Box>
              )}
              <Box sx={{ position: 'absolute', left: 12, bottom: 12, zIndex: 3, ...GLASS, borderRadius: `${TOKENS.radius.md}px`, p: 0.5, '& .MuiButton-root': { color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.4)' }, '& .MuiIconButton-root': { color: '#FFFFFF' } }}>
                <RecordingDatePicker value={d} days={days} onChange={(nd) => setPicked((p) => { const n = [...dates]; n[i] = nd; return n.concat(p.slice(n.length)) })} />
              </Box>
            </Box>
          )
        })}
      </Box>
    </Stack>
  )
}

/* ================================================================== Highlights */

export function HighlightsScreen() {
  const s = useTmStore()
  const [camId, setCamId] = useState('C2')
  const [kind, setKind] = useState<'day' | 'range'>('range')
  const days = useMemo(() => recordedDays(s, camId), [s, camId])
  const [day, setDay] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const d = days.includes(day) ? day : days.at(-1) ?? ''
  const f = days.includes(from) ? from : days[0] ?? ''
  const tt = days.includes(to) ? to : days.at(-1) ?? ''
  const frames: TmCapture[] = useMemo(() => {
    if (kind === 'day') return d ? clipsOn(s, camId, d) : []
    return days.filter((x) => x >= f && x <= tt).map((x) => clipAt(s, camId, `${x}T09:00`)).map((r) => r.clip ?? r.nearest).filter(Boolean) as TmCapture[]
  }, [s, camId, kind, d, f, tt, days])
  const per = kind === 'day' ? (s.highlight.daySeconds * 1000) / Math.max(1, frames.length) : s.highlight.rangeSecondsPerDay * 1000
  const total = Math.round((frames.length * per) / 1000)
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState<View>({ yaw: 30, pitch: -6, fov: 60 })
  const k = Math.min(i, Math.max(0, frames.length - 1))
  useEffect(() => {
    if (!playing) return
    const h = window.setTimeout(() => (k < frames.length - 1 ? setI(k + 1) : setPlaying(false)), per)
    return () => window.clearTimeout(h)
  })
  const cur = frames[k]
  const c = camById(camId)
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <CameraSelect value={camId} onChange={(v) => { setCamId(v); setI(0); setPlaying(false) }} />
        <IconBtn label="Highlight of one day" active={kind === 'day'} onClick={() => { setKind('day'); setI(0) }}><TodayOutlinedIcon /></IconBtn>
        <IconBtn label="Highlight of a date range" active={kind === 'range'} onClick={() => { setKind('range'); setI(0) }}><DateRangeOutlinedIcon /></IconBtn>
        {kind === 'day' ? (d && <RecordingDatePicker value={d} days={days} onChange={(x) => { setDay(x); setI(0) }} />) : (
          <>
            {f && <RecordingDatePicker title="From" value={f} days={days} onChange={(x) => { setFrom(x); setI(0) }} />}
            {tt && <RecordingDatePicker title="To" value={tt} days={days.filter((x) => x >= f)} onChange={(x) => { setTo(x); setI(0) }} />}
          </>
        )}
        <NeutralChip label={`${frames.length} ${kind === 'day' ? 'recordings' : 'days'} → ${total} s`} />
        <Titled title="" info="A short video of a longer period. One day: all that day's recordings played back to back. Date range: one picture per day. The length is set in Setup → Highlights. You can turn and zoom while it plays." />
      </Stack>
      <Box sx={{ position: 'relative' }}>
        {cur ? (
          <TmViewer src={c.src} filter={cur.look} view={view} onViewChange={setView} height={VIEW_H} info={<><strong>{camId} · {c.name}</strong><br />{t(cur.at)}</>} corner={`${k + 1} / ${frames.length}`} />
        ) : (
          <Box sx={{ position: 'relative', height: VIEW_H, borderRadius: 1, overflow: 'hidden' }}><Missing text="No recordings in this period" /></Box>
        )}
        <Box sx={{ ...GLASS, position: 'absolute', left: 16, right: 16, bottom: 16, borderRadius: `${TOKENS.radius.md}px`, px: 2, py: 0.5, zIndex: 2 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <IconBtn label="From the start" onClick={() => { setI(0); setPlaying(true) }}><ReplayRoundedIcon sx={W} /></IconBtn>
            <IconBtn label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying((p) => !p)}>{playing ? <PauseRoundedIcon sx={W} /> : <PlayArrowRoundedIcon sx={W} />}</IconBtn>
            <Typography variant="subtitle2" sx={{ ...W, minWidth: 130 }}>{cur ? t(cur.at) : ''}</Typography>
            <Slider aria-label="Position" value={k} min={0} max={Math.max(0, frames.length - 1)} onChange={(_, v) => { setPlaying(false); setI(v as number) }} sx={{ color: '#FFFFFF', flex: 1 }} />
            <Typography variant="caption" sx={dim}>{total} s</Typography>
          </Stack>
        </Box>
      </Box>
    </Stack>
  )
}

/* ================================================================== Patrol & tour player */

interface Step { cam: string; turn?: boolean; view?: TmPreset }

/**
 * Plays a list of steps: move to a camera (zoom-and-fade), make a full turn, or show a saved view for its time.
 * A steady 100 ms clock drives it, so waiting on a view keeps ticking even when nothing re-renders.
 */
function useSequence(steps: Step[], nav: ReturnType<typeof usePremiseNav>, playing: boolean, turnSeconds: number) {
  const [i, setI] = useState(0)
  const turned = useRef(0)
  const waited = useRef(0)
  const idx = Math.min(i, Math.max(0, steps.length - 1))
  const go = (n: number) => {
    turned.current = 0
    waited.current = 0
    setI(steps.length ? ((n % steps.length) + steps.length) % steps.length : 0)
  }
  const tick = useRef<() => void>(() => undefined)
  tick.current = () => {
    const st = steps[idx]
    if (!st) return
    if (st.cam !== nav.camId) {
      nav.hop(st.cam)
      return
    }
    if (st.turn && turned.current < 360) {
      const d = 360 / (turnSeconds * 10)
      turned.current += d
      nav.setView((v) => ({ ...v, yaw: v.yaw + d, fov: Math.max(v.fov, 70) }))
      return
    }
    if (st.view) {
      if (waited.current === 0) nav.setView({ yaw: st.view.yaw, pitch: st.view.pitch, fov: st.view.fov })
      waited.current += 100
      if (waited.current < st.view.dwell * 1000 + 900) return
    }
    go(idx + 1)
  }
  useEffect(() => {
    if (!playing) return
    const h = window.setInterval(() => tick.current(), 100)
    return () => window.clearInterval(h)
  }, [playing])
  // Manual mode or a click on a step: show it at once.
  const jump = (n: number) => {
    if (!steps.length) return
    const k = ((n % steps.length) + steps.length) % steps.length
    go(k)
    const st = steps[k]
    if (st.cam !== nav.camId) nav.hop(st.cam)
    else if (st.view) {
      nav.setView({ yaw: st.view.yaw, pitch: st.view.pitch, fov: st.view.fov })
      waited.current = 100
    }
  }
  return { i: idx, jump }
}

function WhenPicker({ days, day, setDay, time, setTime }: { days: string[]; day: string; setDay: (d: string) => void; time: string; setTime: (t: string) => void }) {
  return (
    <>
      {day && <RecordingDatePicker value={day} days={days} onChange={setDay} />}
      <TextField type="time" size="small" label="Time" value={time} onChange={(e) => setTime(e.target.value)} slotProps={{ htmlInput: { step: 300 } }} sx={{ width: 130 }} />
    </>
  )
}

export function PatrolPlayScreen() {
  const s = useTmStore()
  const [pid, setPid] = useState(s.patrols[0]?.id ?? '')
  const p = s.patrols.find((x) => x.id === pid) ?? s.patrols[0]
  const nav = usePremiseNav(p?.cameraId ?? 'C1')
  const days = useMemo(() => (p ? recordedDays(s, p.cameraId) : []), [s, p])
  const [dayRaw, setDay] = useState('')
  const day = days.includes(dayRaw) ? dayRaw : days.at(-1) ?? ''
  const [time, setTime] = useState('09:00')
  const [auto, setAuto] = useState(true)
  const [playing, setPlaying] = useState(false)
  useEffect(() => { if (p && nav.camId !== p.cameraId) nav.setCamId(p.cameraId) }, [p, nav])
  const steps: Step[] = useMemo(() => (p ? p.presets.map((v) => ({ cam: p.cameraId, view: v })) : []), [p])
  const seq = useSequence(steps, nav, auto && playing, 8)
  if (!p) return <TmCard title="Patrol"><Typography color="text.secondary">No patrols yet. Create one in Time Machine Setup → Patrols.</Typography></TmCard>
  const { clip, nearest } = clipAt(s, p.cameraId, `${day}T${time}`)
  const cur = clip ?? nearest
  const start = () => {
    if (!playing) tmActions.logRun({ kind: 'patrol', name: p.name, at: `${day}T${time}`, auto, covered: cur ? 1 : 0, total: 1, missing: cur ? [] : [p.cameraId] })
    setPlaying((x) => !x)
  }
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Patrol" value={p.id} onChange={(e) => { setPid(e.target.value); setPlaying(false) }} sx={{ minWidth: 240 }}>
          {s.patrols.map((x) => <MenuItem key={x.id} value={x.id}>{x.name} · {x.cameraId}</MenuItem>)}
        </TextField>
        <WhenPicker days={days} day={day} setDay={setDay} time={time} setTime={setTime} />
        <AutoManual auto={auto} setAuto={(a) => { setAuto(a); setPlaying(false) }} />
        <Titled title="" info="A patrol shows one camera's saved views in order. Auto: each view stays for its set time. Manual: use next / previous. You can drag and zoom at any time." />
      </Stack>
      <Box sx={{ position: 'relative' }}>
        {cur ? (
          <TmViewer src={camById(p.cameraId).src} filter={cur.look} view={nav.view} onViewChange={nav.setView} height={VIEW_H} corner={`View ${seq.i + 1} of ${steps.length}`}
            info={<><strong>{p.cameraId} · {camById(p.cameraId).name}</strong><br />{t(cur.at)}{!clip && ' (nearest recording)'}</>}
            overlay={<MiniMap active={p.cameraId} view={nav.view} onPick={() => undefined} bottom={84} />} />
        ) : (
          <Box sx={{ position: 'relative', height: VIEW_H, borderRadius: 1, overflow: 'hidden' }}><Missing text={`${p.cameraId}: no recording on this day`} /></Box>
        )}
        <Box sx={{ ...GLASS, position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 16, borderRadius: `${TOKENS.radius.pill}px`, px: 1.5, py: 0.5, zIndex: 2, maxWidth: 'calc(100% - 340px)' }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', overflowX: 'auto' }}>
            <IconBtn label="Previous view" onClick={() => seq.jump(seq.i - 1)}><SkipPreviousRoundedIcon sx={W} /></IconBtn>
            {auto && <IconBtn label={playing ? 'Pause' : 'Play'} onClick={start}>{playing ? <PauseRoundedIcon sx={W} /> : <PlayArrowRoundedIcon sx={W} />}</IconBtn>}
            <IconBtn label="Next view" onClick={() => seq.jump(seq.i + 1)}><SkipNextRoundedIcon sx={W} /></IconBtn>
            {steps.map((st, n) => <Chip key={n} size="small" label={`${n + 1}. ${st.view!.name}`} onClick={() => seq.jump(n)} sx={{ color: '#FFFFFF', bgcolor: n === seq.i ? S.info : 'rgba(255,255,255,0.15)' }} />)}
          </Stack>
        </Box>
      </Box>
    </Stack>
  )
}

export function TourPlayScreen() {
  const s = useTmStore()
  const [tid, setTid] = useState(s.tours[0]?.id ?? '')
  const tour = s.tours.find((x) => x.id === tid) ?? s.tours[0]
  const days = useMemo(() => allDays(s), [s])
  const [dayRaw, setDay] = useState('')
  const day = days.includes(dayRaw) ? dayRaw : days.at(-1) ?? ''
  const [time, setTime] = useState('09:00')
  const [auto, setAuto] = useState(true)
  const [playing, setPlaying] = useState(false)
  const at = `${day}T${time}`
  const covered = useMemo(() => (tour ? tour.route.filter((c) => { const r = clipAt(s, c, at); return r.clip || r.nearest }) : []), [s, tour, at])
  const missing = tour ? tour.route.filter((c) => !covered.includes(c)) : []
  const nav = usePremiseNav(covered[0] ?? tour?.route[0] ?? 'C1')
  const steps: Step[] = useMemo(() => {
    if (!tour) return []
    return covered.flatMap((c) => {
      const views = presetsFor(s, c)
      const turn = tour.mode === 'turn' || tour.mode === 'turnViews' || views.length === 0
      const out: Step[] = turn ? [{ cam: c, turn: true }] : []
      if (tour.mode !== 'turn') out.push(...views.map((v) => ({ cam: c, view: v })))
      return out
    })
  }, [tour, covered, s])
  const seq = useSequence(steps, nav, auto && playing, tour?.turnSeconds ?? 8)
  if (!tour) return <TmCard title="Tour"><Typography color="text.secondary">No tours yet. Create one in Time Machine Setup → Tours.</Typography></TmCard>
  const r = clipAt(s, nav.camId, at)
  const cur = r.clip ?? r.nearest
  const st = steps[seq.i]
  const stopNo = covered.indexOf(nav.camId) + 1
  const nextCam = (d: number) => {
    const n = covered[(covered.indexOf(nav.camId) + d + covered.length) % covered.length]
    const k = steps.findIndex((x) => x.cam === n)
    if (k >= 0) seq.jump(k)
  }
  const start = () => {
    if (!playing) tmActions.logRun({ kind: 'tour', name: tour.name, at, auto, covered: covered.length, total: tour.route.length, missing })
    setPlaying((x) => !x)
  }
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Tour" value={tour.id} onChange={(e) => { setTid(e.target.value); setPlaying(false) }} sx={{ minWidth: 220 }}>
          {s.tours.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}
        </TextField>
        <WhenPicker days={days} day={day} setDay={setDay} time={time} setTime={setTime} />
        <AutoManual auto={auto} setAuto={(a) => { setAuto(a); setPlaying(false) }} />
        <Chip size="small" icon={TOUR_MODES[tour.mode].icon} label={TOUR_MODES[tour.mode].title} />
        {missing.length > 0 && <StatusChip label={`No recording: ${missing.join(', ')} (skipped)`} color={S.warning} />}
        <Titled title="" info="A tour moves from camera to camera along its route, all at the chosen date and time. Auto: it turns and moves by itself. Manual: use next / previous camera. Cameras with no recording at that time are skipped and marked." />
      </Stack>
      <Box sx={{ position: 'relative' }}>
        {cur ? (
          <TmViewer src={nav.cam.src} filter={cur.look} view={nav.view} onViewChange={nav.setView} height={VIEW_H} fadeKey={nav.camId}
            corner={`Camera ${stopNo} of ${covered.length}${st?.view ? ` · ${st.view.name}` : st?.turn ? ' · full turn' : ''}`}
            info={<><strong>{nav.camId} · {nav.cam.name}</strong><br />{t(cur.at)}{!r.clip && ' (nearest recording)'}</>}
            overlay={<><CameraMarkers from={nav.cam} view={nav.view} onPick={(id) => { const k = steps.findIndex((x) => x.cam === id); if (k >= 0) seq.jump(k) }} /><MiniMap active={nav.camId} view={nav.view} route={tour.route} onPick={(id) => { const k = steps.findIndex((x) => x.cam === id); if (k >= 0) seq.jump(k) }} bottom={84} /></>} />
        ) : (
          <Box sx={{ position: 'relative', height: VIEW_H, borderRadius: 1, overflow: 'hidden' }}><Missing text="No camera on this tour has a recording at this time" /></Box>
        )}
        <Box sx={{ ...GLASS, position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 16, borderRadius: `${TOKENS.radius.pill}px`, px: 1.5, py: 0.5, zIndex: 2 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <IconBtn label="Previous camera" onClick={() => nextCam(-1)}><SkipPreviousRoundedIcon sx={W} /></IconBtn>
            {auto && <IconBtn label={playing ? 'Pause' : 'Play'} onClick={start}>{playing ? <PauseRoundedIcon sx={W} /> : <PlayArrowRoundedIcon sx={W} />}</IconBtn>}
            {!auto && st?.view !== undefined && <IconBtn label="Next saved view" onClick={() => seq.jump(seq.i + 1)}><SkipNextRoundedIcon sx={W} /></IconBtn>}
            <IconBtn label="Next camera" onClick={() => nextCam(1)}><SkipNextRoundedIcon sx={W} /></IconBtn>
            <IconBtn label="Restart tour" onClick={() => seq.jump(0)}><ReplayRoundedIcon sx={W} /></IconBtn>
            <Typography variant="caption" sx={dim}>{tour.route.join(' → ')} → {tour.route[0]}</Typography>
          </Stack>
        </Box>
      </Box>
    </Stack>
  )
}

/* ================================================================== History of runs */

export function HistoryScreen() {
  const s = useTmStore()
  return (
    <TmCard title={<Titled title={`Inspection history (${s.runs.length})`} info="Every patrol or tour that was played: which recording time it showed and which cameras had no recording. This is the inspection record." />} bodySx={{ p: 0 }}>
      {s.runs.length === 0 ? (
        <Box sx={{ p: 3 }}><Typography color="text.secondary">Nothing played yet. Play a patrol or a tour and it appears here.</Typography></Box>
      ) : (
        <Table size="small">
          <TableHead><TableRow>{['Played', 'Type', 'Name', 'Recording shown', 'Mode', 'Cameras', 'No recording'].map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {s.runs.map((r) => (
              <TableRow key={r.id} hover>
                <TableCell>{t(r.ranAt)}</TableCell>
                <TableCell>{r.kind === 'patrol' ? 'Patrol' : 'Tour'}</TableCell>
                <TableCell>{r.name}</TableCell>
                <TableCell>{t(r.at)}</TableCell>
                <TableCell>{r.auto ? 'Auto' : 'Manual'}</TableCell>
                <TableCell>{r.covered} / {r.total}</TableCell>
                <TableCell>{r.missing.length ? <StatusChip label={r.missing.join(', ')} color={S.warning} /> : '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </TmCard>
  )
}

