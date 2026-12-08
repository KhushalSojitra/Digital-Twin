import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Button, FormControlLabel, Menu, MenuItem, Slider, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import PauseRoundedIcon from '@mui/icons-material/PauseRounded'
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded'
import SkipPreviousRoundedIcon from '@mui/icons-material/SkipPreviousRounded'
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded'
import LockRoundedIcon from '@mui/icons-material/LockRounded'
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded'
import EventBusyRoundedIcon from '@mui/icons-material/EventBusyRounded'
import PanoramaViewer from '../earth/PanoramaViewer'
import type { View } from '../earth/panoramaMath'
import { NeutralChip, StatusChip } from '../../components/ui/figma'
import { TOKENS } from '../../theme/theme'
import { CAPTURES, DEMO_PANO, DEMO_WALK_PANO, FIXED_CAMERAS, LOCATIONS, PATROLS, WALKS, capturesAt, fmt, fmtDate } from './tmData'
import { ControlBar, DrawingPlan, FOV_RANGE, Note, PITCH_RANGE, Seg, TmCard, TmViewer, ToolIcon, useTmSetting, type ViewerArrow } from './tmUi'
import type { TmTab } from './SetupTabs'

const S = TOKENS.status

/** Street View move: zoom toward the target, then land with a fade at normal zoom, keeping the look direction (949j). */
function useStreetMove(view: View, setView: (v: View) => void, ms: number) {
  const busy = useRef(false)
  return (land: () => void) => {
    if (busy.current) return
    busy.current = true
    const base = view.fov
    setView({ ...view, fov: Math.max(FOV_RANGE[0], base * 0.72) })
    window.setTimeout(() => {
      land()
      setView({ ...view, fov: base })
      busy.current = false
    }, Math.max(200, ms * 0.6))
  }
}

/* ------------------------------------------------------------------ Walk-through */

export function WalkTab({ onOpen }: { onOpen: (tab: TmTab) => void }) {
  const [fov] = useTmSetting('fov', 55)
  const [moveMs] = useTmSetting('transitionMs', 1200)
  const [walkId, setWalkId] = useState(WALKS[1].id)
  const walk = WALKS.find((w) => w.id === walkId) ?? WALKS[0]
  const [i, setI] = useState(0)
  const [view, setView] = useState<View>({ yaw: 0, pitch: -4, fov })
  const [keepLook, setKeepLook] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [menu, setMenu] = useState<{ x: number; y: number; index: number } | null>(null)
  const [measure, setMeasure] = useState<{ x: number; y: number }[] | null>(null)
  const move = useStreetMove(view, setView, moveMs)
  const go = (to: number) => {
    if (to < 0 || to >= walk.dots.length || to === i) return
    move(() => {
      setI(to)
      if (!keepLook) setView((v) => ({ ...v, yaw: walk.dots[to].heading }))
    })
  }
  useEffect(() => {
    if (!playing) return
    const t = window.setTimeout(() => (i < walk.dots.length - 1 ? go(i + 1) : setPlaying(false)), (1000 / speed) + moveMs * 0.6)
    return () => window.clearTimeout(t)
  })
  const arrows: ViewerArrow[] = [
    ...(i < walk.dots.length - 1 ? [{ key: 'f', label: `Next dot · ${i + 2}`, left: 50, top: 74, rotate: 0, onClick: () => go(i + 1) }] : []),
    ...(i > 0 ? [{ key: 'b', label: `Back · dot ${i}`, left: 50, top: 90, rotate: 180, onClick: () => go(i - 1) }] : []),
  ]
  const dot = walk.dots[i]
  const dist = measure && measure.length === 2 ? (Math.hypot(measure[1].x - measure[0].x, measure[1].y - measure[0].y) / 22) * 1.25 : null
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">Walk</Typography>
        <Seg label="Walk date" value={walkId} onChange={(v) => { setWalkId(v); setI(0) }} options={WALKS.map((w) => ({ value: w.id, label: `${w.id} · ${fmtDate(w.at)}` }))} />
        <NeutralChip label={`${walk.video} · ${walk.dots.length} dots`} />
        <Box sx={{ flex: 1 }} />
        <Button variant="outlined" onClick={() => onOpen('compare')}>Compare dates</Button>
        <Button variant="contained" onClick={() => onOpen('timelapse')}>Time lapse here</Button>
      </Stack>
      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Walk path" sx={{ flex: '2 1 380px' }}>
          <DrawingPlan
            height={420}
            walk={walk.dots}
            walkIndex={i}
            showStart
            pins={[]}
            onDot={(idx) => go(idx)}
            onDotContext={(idx, e) => setMenu({ x: e.clientX, y: e.clientY, index: idx })}
            ariaLabel="Walk path with one dot per second"
          />
          <Note>✕ start point · red circle and cone = current frame and look direction · click a dot to jump, right-click for more (06).</Note>
        </TmCard>
        <TmCard
          title="360 view"
          sx={{ flex: '3 1 520px' }}
          actions={<Button size="small" variant={measure ? 'contained' : 'outlined'} startIcon={<StraightenRoundedIcon />} onClick={() => setMeasure((m) => (m ? null : []))}>{measure ? 'Measuring…' : 'Measure'}</Button>}
        >
          <TmViewer
            src={DEMO_WALK_PANO}
            view={view}
            onViewChange={setView}
            fadeKey={`${walk.id}-${i}`}
            arrows={measure ? [] : arrows}
            info={<><strong>Walk {walk.id} · dot {i + 1} of {walk.dots.length}</strong><br />{fmt(walk.at)} + {dot.t}s · looking {Math.round(((view.yaw % 360) + 360) % 360)}° / {Math.round(view.pitch)}°</>}
            overlay={
              measure && (
                <Box
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect()
                    const p = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }
                    setMeasure((m) => (m && m.length < 2 ? [...m, p] : [p]))
                  }}
                  sx={{ position: 'absolute', inset: '60px 0 0 0', cursor: 'crosshair' }}
                >
                  <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
                    {measure.length === 2 && <line x1={`${measure[0].x}%`} y1={`${measure[0].y}%`} x2={`${measure[1].x}%`} y2={`${measure[1].y}%`} stroke="#FFFFFF" strokeWidth={2} strokeDasharray="6 4" />}
                    {measure.map((p, k) => <circle key={k} cx={`${p.x}%`} cy={`${p.y}%`} r={6} fill="#FFFFFF" />)}
                  </svg>
                  {dist !== null && (
                    <Box sx={{ position: 'absolute', left: `${(measure[0].x + measure[1].x) / 2}%`, top: `${(measure[0].y + measure[1].y) / 2}%`, transform: 'translate(-50%,-140%)', bgcolor: S.info, color: '#FFFFFF', px: 1, borderRadius: 9, fontSize: 12, fontWeight: 700 }}>
                      ≈ {dist.toFixed(2)} m (estimate)
                    </Box>
                  )}
                </Box>
              )
            }
          />
          <ControlBar>
            <ToolIcon label="Previous dot" onClick={() => go(i - 1)}><SkipPreviousRoundedIcon /></ToolIcon>
            <Button variant="contained" size="small" startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />} onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Auto walk'}</Button>
            <ToolIcon label="Next dot" onClick={() => go(i + 1)}><SkipNextRoundedIcon /></ToolIcon>
            <TextField select size="small" label="Speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} sx={{ width: 110 }}>
              {[0.5, 1, 2].map((s) => <MenuItem key={s} value={s}>{s}×</MenuItem>)}
            </TextField>
            <FormControlLabel control={<Switch checked={keepLook} onChange={(e) => setKeepLook(e.target.checked)} />} label={<Typography variant="body2">Keep my look direction</Typography>} />
            {measure && <StatusChip label="Measure: click 2 points · single-image estimate" color={S.warning} />}
          </ControlBar>
        </TmCard>
      </Stack>
      <Menu open={!!menu} onClose={() => setMenu(null)} anchorReference="anchorPosition" anchorPosition={menu ? { top: menu.y, left: menu.x } : undefined}>
        <MenuItem disabled sx={{ fontSize: 12 }}>Dot {menu ? menu.index + 1 : ''} · {walk.id}</MenuItem>
        <MenuItem onClick={() => { setMenu(null); onOpen('compare') }}>Compare this spot with another date…</MenuItem>
        <MenuItem onClick={() => { setMenu(null); onOpen('timelapse') }}>Time lapse here (within 30 cm)</MenuItem>
        <MenuItem onClick={() => { if (menu) setI(menu.index); setMenu(null); setMeasure([]) }}>Measure from here</MenuItem>
      </Menu>
    </Stack>
  )
}

/* ------------------------------------------------------------------ Patrols */

export function PatrolTab() {
  const [fov] = useTmSetting('fov', 55)
  const [turnS] = useTmSetting('turnSeconds', 8)
  const [moveMs] = useTmSetting('transitionMs', 1200)
  const [pid, setPid] = useState('P-12')
  const patrol = PATROLS.find((p) => p.id === pid) ?? PATROLS[0]
  const stops = patrol.stops.length ? patrol.stops : ['L1', 'L2', 'L3']
  const [at, setAt] = useState(0)
  const [view, setView] = useState<View>({ yaw: 0, pitch: -4, fov })
  const [playing, setPlaying] = useState(false)
  const turned = useRef(0)
  const move = useStreetMove(view, setView, moveMs)
  const go = (n: number) => move(() => { setAt(((n % stops.length) + stops.length) % stops.length); turned.current = 0 })
  useEffect(() => {
    if (!playing) return
    const step = 360 / (turnS * 10)
    const t = window.setTimeout(() => {
      if (turned.current >= 360) go(at + 1)
      else {
        turned.current += step
        setView((v) => ({ ...v, yaw: v.yaw + step }))
      }
    }, 100)
    return () => window.clearTimeout(t)
  })
  const stop = stops[at]
  const capture = capturesAt(stop).at(-1)
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Patrol list" sx={{ flex: '2 1 420px' }} bodySx={{ p: 0 }} actions={<Typography variant="caption" color="text.secondary">{PATROLS.length} patrols</Typography>}>
          <Table size="small">
            <TableHead><TableRow>{['Patrol', 'Drawing · source', 'Created', 'Stops', 'Route'].map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {PATROLS.map((p) => (
                <TableRow key={p.id} hover selected={p.id === pid} onClick={() => { setPid(p.id); setAt(0); setPlaying(false) }} sx={{ cursor: 'pointer' }}>
                  <TableCell sx={{ fontWeight: 600 }}>{p.id}</TableCell>
                  <TableCell><Typography variant="body2">{p.drawing}</Typography><Typography variant="caption" color="text.secondary">{p.source}</Typography></TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{fmt(p.created)}</TableCell>
                  <TableCell>{p.stops.length ? p.stops.join(' → ') : 'Walk path'}</TableCell>
                  <TableCell>
                    {p.route === 'loop' && <StatusChip label="Loop" color={S.success} />}
                    {p.route === 'return' && <StatusChip label="Return" color={S.warning} />}
                    {p.route === 'hop' && <StatusChip label="Camera hop" color={S.warning} />}
                    {p.route === 'path' && <NeutralChip label="Path" />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Box sx={{ p: 2 }}><Note>Each closed session becomes a patrol: L1 → … → Ln → L1 (551). If the loop can't close it goes back the same way (45x-1).</Note></Box>
        </TmCard>
        <TmCard title={`Patrol ${patrol.id}`} sx={{ flex: '3 1 560px' }} actions={<Tooltip title="Fisheye and 4-lens views need the raw lens feed from the Cupola camera"><span><Seg label="View mode" value="fp" onChange={() => undefined} options={[{ value: 'fp', label: 'First person' }, { value: 'fe', label: 'Fisheye' }, { value: '4l', label: '4 lenses' }]} /></span></Tooltip>}>
          <TmViewer
            src={stop.startsWith('C') ? DEMO_PANO : capture?.src ?? DEMO_PANO}
            filter={capture?.filter}
            view={view}
            onViewChange={setView}
            fadeKey={`${pid}-${at}`}
            arrows={[{ key: 'n', label: `Next stop · ${stops[(at + 1) % stops.length]}`, left: 50, top: 76, rotate: 0, onClick: () => go(at + 1) }]}
            info={<><strong>{patrol.id} · {stop} ({at + 1} of {stops.length})</strong><br />{patrol.drawing} · {patrol.source}</>}
            overlay={
              <Box sx={{ position: 'absolute', left: 12, bottom: 12, width: 220, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', bgcolor: 'background.paper' }}>
                <DrawingPlan height={132} pins={LOCATIONS.map((loc) => ({ loc, state: 'current' }))} cameras={stop.startsWith('C') ? FIXED_CAMERAS : []} patrol={stops} patrolAt={stop} selectedCamera={stop} ariaLabel="Patrol route" />
              </Box>
            }
          />
          <ControlBar>
            <ToolIcon label="Previous stop" onClick={() => go(at - 1)}><SkipPreviousRoundedIcon /></ToolIcon>
            <Button variant="contained" size="small" startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />} onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</Button>
            <ToolIcon label="Next stop" onClick={() => go(at + 1)}><SkipNextRoundedIcon /></ToolIcon>
            <Typography variant="caption" color="text.secondary">At each stop: one full turn in {turnS} s, then move. Field of view {fov}°. Pause really stops.</Typography>
          </ControlBar>
        </TmCard>
      </Stack>
    </Stack>
  )
}

/* ------------------------------------------------------------------ Time lapse */

export function TimeLapseTab() {
  const [fov] = useTmSetting('fov', 55)
  const [perDate] = useTmSetting('secondsPerDate', 1)
  const [source, setSource] = useState<'tripod' | 'fixed' | 'walk'>('tripod')
  const [loc, setLoc] = useState('L3')
  const list = useMemo(() => capturesAt(source === 'tripod' ? loc : 'L1'), [loc, source])
  const [idx, setIdx] = useState(list.length - 1)
  const [mode, setMode] = useState<'clips' | 'frames'>('frames')
  const [playing, setPlaying] = useState(false)
  const [loop, setLoop] = useState(true)
  const [view, setView] = useState<View>({ yaw: 112, pitch: -8, fov })
  useEffect(() => setIdx(list.length - 1), [list])
  useEffect(() => {
    if (!playing) return
    const t = window.setTimeout(() => {
      if (idx < list.length - 1) setIdx(idx + 1)
      else if (loop) setIdx(0)
      else setPlaying(false)
    }, mode === 'frames' ? perDate * 1000 : 3000)
    return () => window.clearTimeout(t)
  })
  const cap = list[Math.min(idx, list.length - 1)]
  const title = source === 'tripod' ? `${loc} · ${LOCATIONS.find((l) => l.id === loc)?.label}` : source === 'fixed' ? 'C1 · Ward B fixed 360' : 'Walk spot · dot 5 (30 cm radius)'
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">Source</Typography>
        <Seg label="Source" value={source} onChange={setSource} options={[{ value: 'tripod', label: 'Tripod location' }, { value: 'fixed', label: 'Fixed camera' }, { value: 'walk', label: 'Walk spot' }]} />
        <StatusChip label={`View locked for all dates · ${Math.round(view.yaw)}° / ${Math.round(view.pitch)}° / ${Math.round(view.fov)}°`} color={S.info} />
      </Stack>
      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Pick a spot" sx={{ flex: '1 1 300px', maxWidth: 380 }}>
          <DrawingPlan
            height={240}
            pins={source === 'tripod' ? LOCATIONS.map((l) => ({ loc: l, state: l.id === loc ? 'selected' : 'current' })) : []}
            cameras={source === 'fixed' ? FIXED_CAMERAS : []}
            selectedCamera="C1"
            walk={source === 'walk' ? WALKS[1].dots : undefined}
            walkIndex={source === 'walk' ? 4 : undefined}
            onPin={(l) => setLoc(l.id)}
            ariaLabel="Pick a location"
          />
          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', py: 0.75, borderBottom: 1, borderColor: 'divider' }}><Typography variant="body2">Captures</Typography><Typography variant="body2">{list.length}</Typography></Stack>
            <Stack direction="row" sx={{ justifyContent: 'space-between', py: 0.75, borderBottom: 1, borderColor: 'divider' }}><Typography variant="body2">First</Typography><Typography variant="caption" color="text.secondary">{fmt(list[0].at)}</Typography></Stack>
            <Stack direction="row" sx={{ justifyContent: 'space-between', py: 0.75 }}><Typography variant="body2">Latest</Typography><Typography variant="caption" color="text.secondary">{fmt(list.at(-1)!.at)}</Typography></Stack>
          </Box>
          <Note>All sessions and dates of the spot are included, not one session (592k).</Note>
        </TmCard>
        <TmCard title={title} sx={{ flex: '3 1 600px' }}>
          <TmViewer
            src={source === 'walk' ? DEMO_WALK_PANO : cap.src}
            filter={cap.filter}
            view={view}
            onViewChange={setView}
            height={460}
            fadeKey={mode === 'frames' ? cap.id : undefined}
            info={<><strong>{title}</strong><br />{fmt(cap.at)} · session {cap.session} · clip {cap.seconds} s {mode === 'clips' ? '(looping)' : ''}</>}
            corner={`${idx + 1} of ${list.length} dates`}
          />
          <Box sx={{ px: 1 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
              <Typography variant="caption" color="text.secondary">Start · {fmtDate(list[0].at)}</Typography>
              <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmt(cap.at)}</Typography>
              <Typography variant="caption" color="text.secondary">End · {fmtDate(list.at(-1)!.at)}</Typography>
            </Stack>
            <Slider aria-label="Capture date" value={idx} min={0} max={list.length - 1} step={1} marks onChange={(_, v) => setIdx(v as number)} valueLabelDisplay="auto" valueLabelFormat={(v) => fmtDate(list[v].at)} />
          </Box>
          <ControlBar>
            <ToolIcon label="Previous date" onClick={() => setIdx(Math.max(0, idx - 1))}><SkipPreviousRoundedIcon /></ToolIcon>
            <Button variant="contained" size="small" startIcon={playing ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />} onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</Button>
            <ToolIcon label="Next date" onClick={() => setIdx(Math.min(list.length - 1, idx + 1))}><SkipNextRoundedIcon /></ToolIcon>
            <Seg label="Play mode" value={mode} onChange={setMode} options={[{ value: 'clips', label: 'Clips in sequence' }, { value: 'frames', label: 'One frame per date' }]} />
            <FormControlLabel control={<Switch checked={loop} onChange={(e) => setLoop(e.target.checked)} />} label={<Typography variant="body2">Loop</Typography>} />
            <Typography variant="caption" color="text.secondary">{mode === 'frames' ? `${perDate} s per date` : 'Each clip plays fully'}</Typography>
          </ControlBar>
          <Note>Clips in sequence plays every 15–30 s clip starting from the chosen date (565). One frame per date shows each date's first frame; 2 years ≈ 12 minutes, pre-rendered on the server (68). Only the user changes the view (567).</Note>
        </TmCard>
      </Stack>
    </Stack>
  )
}

/* ------------------------------------------------------------------ Compare */

export function CompareTab() {
  const [fov] = useTmSetting('fov', 55)
  const [loc, setLoc] = useState('L3')
  const caps = useMemo(() => capturesAt(loc), [loc])
  const [leftId, setLeftId] = useState(caps[2]?.id ?? caps[0].id)
  const [rightId, setRightId] = useState(caps.at(-1)!.id)
  const [mode, setMode] = useState<'side' | 'slider' | 'window'>('side')
  const [locked, setLocked] = useState(true)
  const [offset, setOffset] = useState(0)
  const [split, setSplit] = useState(50)
  const [lv, setLv] = useState<View>({ yaw: 112, pitch: -6, fov })
  const [rv, setRv] = useState<View>({ yaw: 112, pitch: -6, fov })
  useEffect(() => { setLeftId(caps[0].id); setRightId(caps.at(-1)!.id) }, [caps])
  const left = CAPTURES.find((c) => c.id === leftId) ?? caps[0]
  const right = CAPTURES.find((c) => c.id === rightId)
  const rightView = locked ? { ...lv, yaw: lv.yaw + offset } : rv
  const onLeft = (v: View) => setLv(v)
  const onRight = (v: View) => (locked ? setLv({ ...v, yaw: v.yaw - offset }) : setRv(v))
  const dateSelect = (value: string, set: (v: string) => void, label: string) => (
    <TextField select size="small" label={label} value={value} onChange={(e) => set(e.target.value)} sx={{ minWidth: 220 }}>
      {caps.map((c) => <MenuItem key={c.id} value={c.id}>{fmt(c.at)} · S{c.session}</MenuItem>)}
      <MenuItem value="missing">30 Jun 2026 · not recorded here</MenuItem>
    </TextField>
  )
  const pv = (v: View, set: (v: View) => void, filter?: string) => <PanoramaViewer src={DEMO_PANO} view={v} fovRange={FOV_RANGE} pitchRange={PITCH_RANGE} smoothing={8} onViewChange={set} cssFilter={filter} />
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Location (both sides)" value={loc} onChange={(e) => setLoc(e.target.value)} sx={{ width: 220 }}>
          {LOCATIONS.map((l) => <MenuItem key={l.id} value={l.id}>{l.id} · {l.label}</MenuItem>)}
        </TextField>
        <StatusChip label="Same drawing and location on both sides ✓" color={S.success} />
        <Box sx={{ flex: 1 }} />
        <Seg label="Compare mode" value={mode} onChange={setMode} options={[{ value: 'side', label: 'Side by side' }, { value: 'slider', label: 'Slider' }, { value: 'window', label: 'Window over' }]} />
        <Button variant={locked ? 'contained' : 'outlined'} startIcon={locked ? <LockRoundedIcon /> : <LockOpenRoundedIcon />} onClick={() => { if (locked) setRv(rightView); setLocked((l) => !l) }}>
          {locked ? 'Locked · views move together' : 'Unlocked'}
        </Button>
      </Stack>

      <TmCard title={`${loc} · ${LOCATIONS.find((l) => l.id === loc)?.label} · Arch-GF-Plan.pdf`} actions={<>{dateSelect(leftId, setLeftId, 'Left date')}{dateSelect(rightId, setRightId, 'Right date')}</>}>
        {!right ? (
          <Stack sx={{ alignItems: 'center', py: 6, gap: 1 }}>
            <EventBusyRoundedIcon sx={{ fontSize: 40, color: 'text.secondary' }} />
            <Typography variant="subtitle2">{loc} was not recorded on 30 Jun 2026</Typography>
            <Typography variant="body2" color="text.secondary">Pick another date for the right side. A different location can't be compared (591s).</Typography>
          </Stack>
        ) : mode === 'side' ? (
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Box sx={{ flex: '1 1 420px' }}><TmViewer src={DEMO_PANO} filter={left.filter} view={lv} onViewChange={onLeft} height={420} info={<><strong>{loc} · left</strong><br />{fmt(left.at)} · session {left.session}</>} /></Box>
            <Box sx={{ flex: '1 1 420px' }}><TmViewer src={DEMO_PANO} filter={right.filter} view={rightView} onViewChange={onRight} height={420} info={<><strong>{loc} · right</strong><br />{fmt(right.at)} · session {right.session}</>} /></Box>
          </Stack>
        ) : mode === 'slider' ? (
          <Box sx={{ position: 'relative', height: 460, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden' }}>
            <Box sx={{ position: 'absolute', inset: 0 }}>{pv(lv, onLeft, left.filter)}</Box>
            <Box sx={{ position: 'absolute', inset: 0, clipPath: `inset(0 0 0 ${split}%)`, pointerEvents: 'none' }}>{pv(rightView, onRight, right.filter)}</Box>
            <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${split}%`, width: 3, bgcolor: '#FFFFFF' }} />
            <Box sx={{ position: 'absolute', left: 16, right: 16, bottom: 12 }}>
              <Slider aria-label="Split position" value={split} onChange={(_, v) => setSplit(v as number)} sx={{ color: '#FFFFFF' }} />
            </Box>
            <Box sx={{ position: 'absolute', top: 12, left: 12, bgcolor: 'rgba(5,8,11,0.68)', color: '#FFFFFF', px: 1, borderRadius: 1, fontSize: 12 }}>{fmtDate(left.at)} ◂ ▸ {fmtDate(right.at)}</Box>
          </Box>
        ) : (
          <Box sx={{ position: 'relative' }}>
            <TmViewer src={DEMO_PANO} filter={left.filter} view={lv} onViewChange={onLeft} height={460} info={<><strong>{loc} · main</strong><br />{fmt(left.at)}</>} />
            <Box sx={{ position: 'absolute', right: 24, bottom: 24, width: '38%', height: 210, border: '3px solid #FFFFFF', borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', resize: 'both' }}>
              {pv(rightView, onRight, right.filter)}
              <Box sx={{ position: 'absolute', top: 6, left: 6, bgcolor: 'rgba(5,8,11,0.68)', color: '#FFFFFF', px: 1, borderRadius: 1, fontSize: 12 }}>{fmtDate(right.at)}</Box>
            </Box>
          </Box>
        )}
        <ControlBar>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>Align before locking</Typography>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 260 }}>
            <Typography variant="caption" color="text.secondary">North offset (right)</Typography>
            <Slider size="small" aria-label="North offset" min={-180} max={180} step={0.5} value={offset} onChange={(_, v) => setOffset(v as number)} sx={{ width: 140 }} />
            <Typography variant="caption">{offset.toFixed(1)}°</Typography>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 240 }}>
            <Typography variant="caption" color="text.secondary">Fine zoom</Typography>
            <Slider size="small" aria-label="Fine zoom" min={FOV_RANGE[0]} max={FOV_RANGE[1]} step={0.1} value={lv.fov} onChange={(_, v) => setLv({ ...lv, fov: v as number })} sx={{ width: 140 }} />
            <Typography variant="caption">{lv.fov.toFixed(1)}°</Typography>
          </Stack>
          <Button size="small" variant="outlined">Apply to all locations</Button>
        </ControlBar>
        <Note>Defaults to all dates; a filter set on one side is copied to the other (949h). Lock stays on until you unlock it (992n). Walks: right-click a dot to compare captures within 30 cm. Fixed cameras are already aligned.</Note>
      </TmCard>
    </Stack>
  )
}
