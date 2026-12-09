import { useSyncExternalStore } from 'react'

/**
 * Time Machine demo back end, running in the browser.
 *
 * In production this is a small recorder service next to the cameras:
 *   every N minutes → grab a 360 clip / frame from each fixed camera → save the file to storage
 *   → insert one row in `tm_captures`. The Time Machine screens only read those rows.
 *
 * Here the same rows are created by a timer and kept in localStorage, so the flow can be shown
 * end to end without a server. One demo second = one capture interval.
 */

export interface TmFixedCamera {
  id: string
  name: string
  site: string
  /** 360 image used as this camera's picture in the demo. */
  src: string
  ip: string
  /** North offset set once at installation (degrees). */
  northOffset: number
  /** Position on the site drawing (0–1000 × 0–600). */
  x: number
  y: number
  heading: number
  /** How this camera records (section 1 of the feature doc). */
  rec?: RecordingConfig
  /** Stream settings entered in Setup step 2. */
  rtsp?: string
  mediamtx?: string
  drawing?: string
}

export type RecordingType = 'continuous' | 'scheduled' | 'manual'
export interface RecordingConfig {
  type: RecordingType
  /** Scheduled: every N minutes, or at fixed times of day. */
  everyMin?: number
  times?: string[]
}

/** One saved view on a camera (a preset). */
export interface TmPreset { id: string; name: string; yaw: number; pitch: number; fov: number; dwell: number }
/** Patrol = one camera, its saved views in order. */
export interface TmPatrol { id: string; name: string; cameraId: string; presets: TmPreset[] }
/** What a tour does at each camera: A full turn, B full turn + saved views, C saved views only. */
export type TourMode = 'turn' | 'turnViews' | 'views'
/** Tour = several cameras along a route. */
export interface TmTour { id: string; name: string; route: string[]; mode: TourMode; turnSeconds: number }
export interface TmRun { id: string; kind: 'patrol' | 'tour'; name: string; at: string; ranAt: string; auto: boolean; covered: number; total: number; missing: string[] }
export interface TmHighlight { daySeconds: number; rangeSecondsPerDay: number }

/** A drawing (plan) of the building or premise. The built-in one is drawn in code; uploaded ones are pictures. */
export interface TmDrawing { id: string; name: string; src?: string }
export const TM_DRAWINGS: TmDrawing[] = [{ id: 'D1', name: 'Plant 1 · Site plan' }]
export const DRAWINGS = TM_DRAWINGS.map((d) => d.name)

export const TM_CAMERAS: TmFixedCamera[] = [
  { id: 'C1', name: 'Site entrance', site: 'Plant 1', src: '/panoramas/site_entrance_cctv.png', ip: '10.0.4.21', northOffset: 0, x: 130, y: 470, heading: 0, rec: { type: 'continuous' } },
  { id: 'C2', name: 'Construction zone', site: 'Plant 1', src: '/panoramas/construction_site.png', ip: '10.0.4.22', northOffset: 40, x: 300, y: 190, heading: 0, rec: { type: 'scheduled', everyMin: 15 } },
  { id: 'C3', name: 'Material yard', site: 'Plant 1', src: '/panoramas/material_storage_cctv.png', ip: '10.0.4.23', northOffset: 90, x: 500, y: 450, heading: 0, rec: { type: 'scheduled', everyMin: 15 } },
  { id: 'C4', name: 'Production hall', site: 'Plant 1', src: '/panoramas/factory_1.png', ip: '10.0.4.24', northOffset: 180, x: 640, y: 190, heading: 0, rec: { type: 'scheduled', everyMin: 15 } },
  { id: 'C5', name: 'Warehouse', site: 'Plant 1', src: '/panoramas/warehouse_cctv.png', ip: '10.0.4.25', northOffset: 270, x: 860, y: 170, heading: 0, rec: { type: 'scheduled', times: ['09:00', '17:00'] } },
  { id: 'C6', name: 'Dispatch bay', site: 'Plant 1', src: '/panoramas/factory2_dispatch_bay_cctv.png', ip: '10.0.4.26', northOffset: 315, x: 850, y: 460, heading: 0, rec: { type: 'manual' } },
]
const SEED_CAMERAS = TM_CAMERAS.map((c) => ({ ...c, rec: { ...c.rec! }, drawing: 'D1', rtsp: `rtsp://${c.ip}:554/360`, mediamtx: `rtsp://mediamtx.local:8554/${c.id.toLowerCase()}` }))
/** Spare 360 pictures for cameras added in the demo. */
export const SPARE_PICTURES = ['/panoramas/construction_zone_cctv.png', '/panoramas/factory_2.png', '/panoramas/factory2_coil_store_cctv.png', '/panoramas/factory2_packaging_line_cctv.png']

/** Premise plan zones (map units 1000 × 600). */
export const TM_ZONES = [
  { name: 'Entrance', x: 40, y: 380, w: 200, h: 180 },
  { name: 'Construction zone', x: 160, y: 60, w: 300, h: 260 },
  { name: 'Material yard', x: 380, y: 360, w: 260, h: 200 },
  { name: 'Production hall', x: 500, y: 60, w: 260, h: 260 },
  { name: 'Warehouse', x: 780, y: 60, w: 180, h: 240 },
  { name: 'Dispatch bay', x: 700, y: 360, w: 260, h: 200 },
]

/** Compass bearing (0 = north / up on the plan) and distance from camera a to b, in plan units (1 unit ≈ 0.1 m). */
export function bearingTo(a: TmFixedCamera, b: TmFixedCamera) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return { bearing: ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360, metres: Math.round(Math.hypot(dx, dy) / 10) }
}

/** One row of `tm_captures`. */
export interface TmCapture {
  id: string
  cameraId: string
  /** ISO time the clip was taken. */
  at: string
  seconds: number
  /** Storage path of the clip (demo: the camera's 360 image). */
  file: string
  /** How the picture looked at that time (demo stand-in for real changes). */
  look: string
  source: 'schedule' | 'ticket' | 'manual' | 'continuous'
}

export interface State {
  drawings: TmDrawing[]
  cameras: TmFixedCamera[]
  patrols: TmPatrol[]
  tours: TmTour[]
  runs: TmRun[]
  highlight: TmHighlight
  /** Patrol route: camera order, a closed loop (551 / 558). Set once on the Cameras tab. */
  route: string[]
  captures: TmCapture[]
  recording: Record<string, boolean>
  /** Simulated clock for the recorder (ISO). */
  clock: string
  log: string[]
}

const KEY = 'tm.demo.v4'
const INTERVAL_MIN = 15
const listeners = new Set<() => void>()

/** Light changes with the time of day, colour with the project's progress (days since start). */
export function lookFor(iso: string) {
  const d = new Date(iso)
  const hour = d.getHours() + d.getMinutes() / 60
  const sun = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI))
  const day = Math.floor((d.getTime() - Date.parse('2026-11-01T00:00')) / 86_400_000)
  const progress = Math.min(1, Math.max(0, day / 40))
  return `brightness(${(0.45 + sun * 0.6).toFixed(2)}) saturate(${(0.45 + progress * 0.75).toFixed(2)}) sepia(${(0.35 - progress * 0.3).toFixed(2)})`
}

function row(cameraId: string, at: string, source: TmCapture['source'] = 'schedule'): TmCapture {
  const cam = TM_CAMERAS.find((c) => c.id === cameraId)!
  const stamp = at.slice(0, 16).replace(/[-:T]/g, '')
  return { id: `${cameraId}-${stamp}`, cameraId, at, seconds: 30, file: `tm/${cameraId}/${stamp}.mp4 → ${cam.src}`, look: lookFor(at), source }
}

/**
 * Seed. Scheduled cameras (C2–C4): one key frame every day at 09:00 from 1 Nov, plus every 15 min today from 07:00.
 * C5: 09:00 and 17:00 daily. C6 (manual): a few hand-made clips. C1 (continuous): no rows, any moment is available.
 * C4 is offline 4–5 Dec.
 */
function seed(): State {
  TM_CAMERAS.splice(0, TM_CAMERAS.length, ...SEED_CAMERAS.map((c) => ({ ...c })))
  TM_DRAWINGS.splice(0, TM_DRAWINGS.length, { id: 'D1', name: 'Plant 1 · Site plan' })
  const captures: TmCapture[] = []
  for (let d = new Date('2026-11-01T09:00'); d <= new Date('2026-12-07T09:00'); d.setDate(d.getDate() + 1)) {
    const day = d.getDate()
    for (const id of ['C2', 'C3', 'C4']) {
      if (id === 'C4' && d.getMonth() === 11 && (day === 4 || day === 5)) continue
      captures.push(row(id, toLocalIso(d)))
    }
    captures.push(row('C5', toLocalIso(d)))
    const eve = new Date(d)
    eve.setHours(17)
    captures.push(row('C5', toLocalIso(eve)))
    if (day % 6 === 2) {
      const m = new Date(d)
      m.setHours(11, 20)
      captures.push(row('C6', toLocalIso(m), 'manual'))
    }
  }
  for (let m = 7 * 60; m <= 9 * 60; m += INTERVAL_MIN) {
    const d = new Date(`2026-12-08T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
    for (const id of ['C2', 'C3', 'C4']) captures.push(row(id, toLocalIso(d)))
  }
  captures.push(row('C5', '2026-12-08T09:00'), row('C6', '2026-12-08T08:40', 'manual'))
  const patrols: TmPatrol[] = [
    {
      id: 'P1',
      name: 'Construction zone checks',
      cameraId: 'C2',
      presets: [
        { id: 'v1', name: 'Scaffolding', yaw: 20, pitch: -4, fov: 45, dwell: 4 },
        { id: 'v2', name: 'Rebar store', yaw: 120, pitch: -12, fov: 40, dwell: 4 },
        { id: 'v3', name: 'Crane base', yaw: 230, pitch: 6, fov: 50, dwell: 4 },
      ],
    },
  ]
  const tours: TmTour[] = [{ id: 'T1', name: 'Full site round', route: TM_CAMERAS.map((c) => c.id), mode: 'turnViews', turnSeconds: 8 }]
  return {
    drawings: TM_DRAWINGS.map((d) => ({ ...d })),
    cameras: TM_CAMERAS.map((c) => ({ ...c })),
    patrols,
    tours,
    runs: [],
    highlight: { daySeconds: 30, rangeSecondsPerDay: 1 },
    route: autoRoute(),
    captures,
    recording: {},
    clock: '2026-12-08T09:00',
    log: ['Seeded 1 Nov – 8 Dec. C1 records all the time, C2–C4 every 15 min, C5 at 09:00 and 17:00, C6 by hand.'],
  }
}

function toLocalIso(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const saved = JSON.parse(raw) as State
      if (saved.cameras?.length) TM_CAMERAS.splice(0, TM_CAMERAS.length, ...saved.cameras)
      if (saved.drawings?.length) TM_DRAWINGS.splice(0, TM_DRAWINGS.length, ...saved.drawings)
      return { ...saved, route: saved.route?.length ? saved.route : autoRoute(), recording: {} }
    }
  } catch {
    /* storage unavailable: start from the seed */
  }
  return seed()
}

let state: State = load()

function emit(next: State) {
  state = { ...next, cameras: TM_CAMERAS.map((c) => ({ ...c })), drawings: TM_DRAWINGS.map((d) => ({ ...d })) }
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, log: state.log.slice(0, 40) }))
  } catch {
    /* ignore quota or privacy-mode errors */
  }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useTmStore() {
  return useSyncExternalStore(subscribe, () => state)
}

let timer: number | undefined

function tick() {
  const active = TM_CAMERAS.filter((c) => state.recording[c.id])
  if (!active.length) return
  const next = new Date(state.clock)
  next.setMinutes(next.getMinutes() + INTERVAL_MIN)
  const at = toLocalIso(next)
  const rows = active.map((c) => row(c.id, at))
  emit({
    ...state,
    clock: at,
    captures: [...state.captures, ...rows],
    log: [`${at.replace('T', ' ')} · recorder saved ${rows.map((r) => r.cameraId).join(' + ')} (30 s clip each) → storage → tm_captures`, ...state.log],
  })
}

/** Default route (Sir, 551): camera ID order, then back to the first camera. */
export function autoRoute() {
  return TM_CAMERAS.map((c) => c.id).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
}

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`

export const tmActions = {
  addCamera(c: Omit<TmFixedCamera, 'id' | 'heading' | 'site' | 'src' | 'ip'>) {
    const n = Math.max(0, ...TM_CAMERAS.map((x) => Number(x.id.slice(1)))) + 1
    const id = `C${n}`
    const ip = c.rtsp?.match(/\d+\.\d+\.\d+\.\d+/)?.[0] ?? `10.0.4.${20 + n}`
    TM_CAMERAS.push({ ...c, id, heading: 0, site: 'Plant 1', ip, src: SPARE_PICTURES[(n - 7 + SPARE_PICTURES.length * 4) % SPARE_PICTURES.length] })
    const today = state.clock.slice(0, 10)
    const rows = c.rec?.type === 'scheduled' ? ['07:00', '08:00', '09:00'].map((t) => row(id, `${today}T${t}`)) : c.rec?.type === 'manual' ? [row(id, state.clock, 'manual')] : []
    emit({ ...state, captures: [...state.captures, ...rows], log: [`Camera ${id} added (ID ${id} is fixed for ever)`, ...state.log] })
    return id
  },
  updateCamera(id: string, patch: Partial<TmFixedCamera>, note?: string) {
    const i = TM_CAMERAS.findIndex((c) => c.id === id)
    if (i < 0) return
    TM_CAMERAS[i] = { ...TM_CAMERAS[i], ...patch }
    emit({ ...state, log: note ? [note, ...state.log] : state.log })
  },
  addDrawing(name: string, src: string) {
    const id = `D${Math.max(0, ...TM_DRAWINGS.map((d) => Number(d.id.slice(1)))) + 1}`
    TM_DRAWINGS.push({ id, name, src })
    emit({ ...state, log: [`Drawing "${name}" uploaded`, ...state.log] })
    return id
  },
  savePatrol(p: Omit<TmPatrol, 'id'> & { id?: string }) {
    const id = p.id ?? uid('P')
    emit({ ...state, patrols: [...state.patrols.filter((x) => x.id !== id), { ...p, id }], log: [`Patrol "${p.name}" saved (${p.presets.length} views on ${p.cameraId})`, ...state.log] })
    return id
  },
  deletePatrol(id: string) {
    emit({ ...state, patrols: state.patrols.filter((x) => x.id !== id) })
  },
  saveTour(t: Omit<TmTour, 'id'> & { id?: string }) {
    const id = t.id ?? uid('T')
    emit({ ...state, tours: [...state.tours.filter((x) => x.id !== id), { ...t, id }], log: [`Tour "${t.name}" saved (${t.route.join(' → ')})`, ...state.log] })
    return id
  },
  deleteTour(id: string) {
    emit({ ...state, tours: state.tours.filter((x) => x.id !== id) })
  },
  setHighlight(h: TmHighlight) {
    emit({ ...state, highlight: h })
  },
  logRun(r: Omit<TmRun, 'id' | 'ranAt'>) {
    emit({ ...state, runs: [{ ...r, id: uid('R'), ranAt: new Date().toISOString().slice(0, 16) }, ...state.runs].slice(0, 50) })
  },
  /** Record one clip by hand at a given time (used when no recording exists at the chosen time). */
  recordAt(cameraId: string, at: string) {
    const r = row(cameraId, at, 'manual')
    emit({ ...state, captures: [...state.captures, { ...r, id: `${r.id}-m${state.captures.length}` }], log: [`${at.replace('T', ' ')} · manual recording on ${cameraId}`, ...state.log] })
    return r
  },
  setRoute(route: string[]) {
    emit({ ...state, route, log: [`Patrol route set: ${route.join(' → ')} → ${route[0]}`, ...state.log] })
  },
  setRecording(cameraId: string, on: boolean) {
    emit({ ...state, recording: { ...state.recording, [cameraId]: on }, log: [`${on ? 'Started' : 'Stopped'} schedule for ${cameraId} (every ${INTERVAL_MIN} min)`, ...state.log] })
    const any = Object.values(state.recording).some(Boolean)
    if (any && timer === undefined) timer = window.setInterval(tick, 1000)
    if (!any && timer !== undefined) {
      window.clearInterval(timer)
      timer = undefined
    }
  },
  captureNow(cameraId: string, source: TmCapture['source'] = 'manual') {
    const r = row(cameraId, state.clock, source)
    emit({ ...state, captures: [...state.captures, { ...r, id: `${r.id}-${source}-${state.captures.length}` }], log: [`${state.clock.replace('T', ' ')} · ${source === 'ticket' ? 'ticket event' : 'manual'} capture on ${cameraId}`, ...state.log] })
  },
  reset() {
    Object.keys(state.recording).forEach((k) => (state.recording[k] = false))
    if (timer !== undefined) window.clearInterval(timer)
    timer = undefined
    emit(seed())
  },
}

export const INTERVAL_MINUTES = INTERVAL_MIN

export function capturesOf(s: State, cameraId: string) {
  return s.captures.filter((c) => c.cameraId === cameraId).sort((a, b) => a.at.localeCompare(b.at))
}

/** One capture per day (the first at or after 09:00) for time lapse and compare. */
export function dailyOf(s: State, cameraId: string) {
  const byDay = new Map<string, TmCapture>()
  for (const c of capturesOf(s, cameraId)) {
    const day = c.at.slice(0, 10)
    const cur = byDay.get(day)
    if (!cur || (c.at.slice(11) >= '09:00' && cur.at.slice(11) < '09:00')) byDay.set(day, c)
  }
  return [...byDay.values()]
}

/* ---------------------------------------------------------------- recording lookups (work for all three types) */

const FIRST_DAY = '2026-11-01'
const offline = (cameraId: string, day: string) => cameraId === 'C4' && (day === '2026-12-04' || day === '2026-12-05')

/** Days that have at least one recording for this camera. */
export function recordedDays(s: State, cameraId: string): string[] {
  const cam = TM_CAMERAS.find((c) => c.id === cameraId)
  if (cam?.rec?.type === 'continuous') {
    const out: string[] = []
    for (let d = new Date(`${FIRST_DAY}T12:00`); toLocalIso(d).slice(0, 10) <= s.clock.slice(0, 10); d.setDate(d.getDate() + 1)) {
      const k = toLocalIso(d).slice(0, 10)
      if (!offline(cameraId, k)) out.push(k)
    }
    return out
  }
  return [...new Set(capturesOf(s, cameraId).map((c) => c.at.slice(0, 10)))]
}

/** Recordings of one camera on one day. Continuous cameras return one clip every 15 min from 06:00 (for the timeline). */
export function clipsOn(s: State, cameraId: string, day: string): TmCapture[] {
  const cam = TM_CAMERAS.find((c) => c.id === cameraId)
  if (cam?.rec?.type === 'continuous') {
    if (offline(cameraId, day) || day < FIRST_DAY || day > s.clock.slice(0, 10)) return []
    const end = day === s.clock.slice(0, 10) ? Number(s.clock.slice(11, 13)) * 60 + Number(s.clock.slice(14, 16)) : 20 * 60
    const out: TmCapture[] = []
    for (let m = 6 * 60; m <= end; m += 15) {
      const at = `${day}T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
      out.push({ ...row(cameraId, at), source: 'continuous' })
    }
    return out
  }
  return capturesOf(s, cameraId).filter((c) => c.at.startsWith(day))
}

/**
 * The recording for a camera at a moment. Continuous: always (unless offline). Others: a clip within 10 minutes.
 * Returns `nearest` on the same day when there is no exact one, so the screen can offer it.
 */
export function clipAt(s: State, cameraId: string, at: string): { clip?: TmCapture; nearest?: TmCapture } {
  const cam = TM_CAMERAS.find((c) => c.id === cameraId)
  const day = at.slice(0, 10)
  if (cam?.rec?.type === 'continuous') {
    if (offline(cameraId, day) || day < FIRST_DAY || at > s.clock) return {}
    return { clip: { ...row(cameraId, at), source: 'continuous' } }
  }
  const min = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16))
  const list = clipsOn(s, cameraId, day)
  if (!list.length) return {}
  const best = list.reduce((b, c) => (Math.abs(min(c.at) - min(at)) < Math.abs(min(b.at) - min(at)) ? c : b))
  return Math.abs(min(best.at) - min(at)) <= 10 ? { clip: best } : { nearest: best }
}

export const REC_LABEL: Record<RecordingType, string> = { continuous: 'Continuous', scheduled: 'Scheduled', manual: 'Manual' }
export function recSummary(c: TmFixedCamera) {
  const r = c.rec
  if (!r) return '—'
  if (r.type === 'scheduled') return r.times?.length ? `At ${r.times.join(', ')}` : `Every ${r.everyMin ?? 15} min`
  return REC_LABEL[r.type]
}
