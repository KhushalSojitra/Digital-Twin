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
}

export const TM_CAMERAS: TmFixedCamera[] = [
  { id: 'C1', name: 'Site entrance', site: 'Plant 1', src: '/panoramas/site_entrance_cctv.png', ip: '10.0.4.21', northOffset: 0, x: 130, y: 470, heading: 0 },
  { id: 'C2', name: 'Construction zone', site: 'Plant 1', src: '/panoramas/construction_site.png', ip: '10.0.4.22', northOffset: 40, x: 300, y: 190, heading: 0 },
  { id: 'C3', name: 'Material yard', site: 'Plant 1', src: '/panoramas/material_storage_cctv.png', ip: '10.0.4.23', northOffset: 90, x: 500, y: 450, heading: 0 },
  { id: 'C4', name: 'Production hall', site: 'Plant 1', src: '/panoramas/factory_1.png', ip: '10.0.4.24', northOffset: 180, x: 640, y: 190, heading: 0 },
  { id: 'C5', name: 'Warehouse', site: 'Plant 1', src: '/panoramas/warehouse_cctv.png', ip: '10.0.4.25', northOffset: 270, x: 860, y: 170, heading: 0 },
  { id: 'C6', name: 'Dispatch bay', site: 'Plant 1', src: '/panoramas/factory2_dispatch_bay_cctv.png', ip: '10.0.4.26', northOffset: 315, x: 850, y: 460, heading: 0 },
]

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
  source: 'schedule' | 'ticket' | 'manual'
}

interface State {
  /** Patrol route: camera order, a closed loop (551 / 558). Set once on the Cameras tab. */
  route: string[]
  captures: TmCapture[]
  recording: Record<string, boolean>
  /** Simulated clock for the recorder (ISO). */
  clock: string
  log: string[]
}

const KEY = 'tm.demo.v2'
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

/** Seed: one daily key frame at 09:00 from 1 Nov, plus 07:00–09:00 today every 15 min. C4 is offline 4–5 Dec. */
function seed(): State {
  const captures: TmCapture[] = []
  for (let d = new Date('2026-11-01T09:00'); d <= new Date('2026-12-07T09:00'); d.setDate(d.getDate() + 1)) {
    for (const cam of TM_CAMERAS) {
      const day = d.getDate()
      if (cam.id === 'C4' && d.getMonth() === 11 && (day === 4 || day === 5)) continue
      captures.push(row(cam.id, toLocalIso(d)))
    }
  }
  for (let m = 7 * 60; m <= 9 * 60; m += INTERVAL_MIN) {
    const d = new Date(`2026-12-08T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
    for (const cam of TM_CAMERAS) captures.push(row(cam.id, toLocalIso(d)))
  }
  return { route: autoRoute(), captures, recording: {}, clock: '2026-12-08T09:00', log: ['Seeded 1 Nov – 8 Dec: daily 09:00 key frames + today from 07:00.'] }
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
      return { ...saved, route: saved.route?.length ? saved.route : autoRoute(), recording: {} }
    }
  } catch {
    /* storage unavailable: start from the seed */
  }
  return seed()
}

let state: State = load()

function emit(next: State) {
  state = next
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

/** Default route: start at C1, always go to the nearest camera not yet visited, then back to the start. */
export function autoRoute() {
  const left = [...TM_CAMERAS]
  const out = [left.shift()!]
  while (left.length) {
    const here = out.at(-1)!
    left.sort((a, b) => bearingTo(here, a).metres - bearingTo(here, b).metres)
    out.push(left.shift()!)
  }
  return out.map((c) => c.id)
}

export const tmActions = {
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
