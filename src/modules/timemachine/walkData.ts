import { dropPicture, getPicture, putPicture } from './drawingStore'
import { HOTEL_REVIEW, hotelDrawings, hotelLevelOf, hotelLevels, hotelPhoto, hotelRoute, hotelWalkDays, sampleDrawingId } from './sampleHotel'
import { dropWalkPictures, walkPicturePath } from './walkPictures'
import { addSource, dropFile, getFile, isShared, myId, sendFile, touched, type Rec } from './shared'
import { useSyncExternalStore } from 'react'

/**
 * Moving-camera Time Machine: demo back end in the browser.
 *
 * Flow (Sir, 11 Dec): the walker records freely with a helmet 360 camera. Videos arrive by automatic
 * upload or manual transfer. In the office someone picks the drawing and the video(s), watches the video
 * and marks where the walk started (and ended, if known). The system builds the path with vision
 * anchoring (doors, openings, numbered markers) and adds it to the task list. A person reviews weak
 * stretches, adds 1–2 known points if needed, and publishes. Then the walk can be viewed Street View style.
 *
 * Everything below is placeholder data: no real site data is used.
 */

export const UNITS_PER_M = 40 // drawing units per metre (1000 × 600 units = 25 m × 15 m)

export interface Room { name: string; x: number; y: number; w: number; h: number; outdoor?: boolean }
export interface Door { x1: number; y1: number; x2: number; y2: number }
export interface WalkDrawing { id: string; name: string; /** Picture of an uploaded drawing. */ src?: string; /** The picture is in the browser's database, not in this record. */ stored?: boolean; /** Changes when the picture is replaced (cropped), so nobody keeps the old one. */ pic?: string; rooms?: Room[]; doors?: Door[]; /** Drawing units in one real metre, from a measured drawing; without it the demo scale is used. */ unitsPerM?: number }

const VILLA_ROOMS: Room[] = [
  { name: 'Garden', x: 40, y: 40, w: 220, h: 520, outdoor: true },
  { name: 'Living', x: 260, y: 40, w: 300, h: 260 },
  { name: 'Dining', x: 560, y: 40, w: 200, h: 260 },
  { name: 'Kitchen', x: 760, y: 40, w: 200, h: 180 },
  { name: 'Corridor', x: 260, y: 300, w: 540, h: 80 },
  { name: 'Bedroom 1', x: 260, y: 380, w: 220, h: 180 },
  { name: 'Bath', x: 480, y: 380, w: 120, h: 180 },
  { name: 'Bedroom 2', x: 600, y: 380, w: 200, h: 180 },
  { name: 'Garage', x: 800, y: 220, w: 160, h: 340 },
]
/** Door / opening anchors: the places where the video is "stapled" to the drawing (Sir, 11 Dec). */
const VILLA_DOORS: Door[] = [
  { x1: 260, y1: 150, x2: 260, y2: 190 },
  { x1: 560, y1: 150, x2: 560, y2: 190 },
  { x1: 760, y1: 110, x2: 760, y2: 150 },
  { x1: 390, y1: 300, x2: 430, y2: 300 },
  { x1: 350, y1: 380, x2: 390, y2: 380 },
  { x1: 520, y1: 380, x2: 560, y2: 380 },
  { x1: 680, y1: 380, x2: 720, y2: 380 },
  { x1: 800, y1: 320, x2: 800, y2: 360 },
]

export const SAMPLE_DRAWING: WalkDrawing = { id: 'V1', name: 'Villa A · Ground floor (sample)', rooms: VILLA_ROOMS, doors: VILLA_DOORS }

const ROOM_PICTURE: Record<string, string> = {
  Garden: '/panoramas/site_entrance_cctv.png',
  Living: '/panoramas/construction_site.png',
  Dining: '/panoramas/construction_zone_cctv.png',
  Kitchen: '/panoramas/factory_1.png',
  Corridor: '/panoramas/material_storage_cctv.png',
  'Bedroom 1': '/panoramas/warehouse_cctv.png',
  Bath: '/panoramas/factory2_coil_store_cctv.png',
  'Bedroom 2': '/panoramas/factory_2.png',
  Garage: '/panoramas/factory2_dispatch_bay_cctv.png',
}

export const roomAt = (x: number, y: number, d: WalkDrawing = SAMPLE_DRAWING) => d.rooms?.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
/** Demo picture of a place: Lakeview Hotel by its room and how far the floor was that day, else the villa's by room. */
export function pictureAt(x: number, y: number, w?: { drawingId?: string; at?: string | null }) {
  const level = hotelLevelOf(w?.drawingId)
  if (level && hotelRoute(w!.drawingId)) return hotelPhoto(level, roomAt(x, y, hotelPlan(w!.drawingId!))?.name ?? 'Corridor', (w!.at ?? now()).slice(0, 10))
  return ROOM_PICTURE[roomAt(x, y)?.name ?? 'Corridor'] ?? '/panoramas/construction_site.png'
}
let plans: Map<string, WalkDrawing> | undefined
const hotelPlan = (id: string) => (plans ??= new Map(hotelDrawings().map((d) => [d.id, d]))).get(id)

/** One view point on the path (about every metre). */
export interface PathPoint { i: number; t: number; x: number; y: number; heading: number; conf: number }

/** The route walked in the sample video: garden → living → corridor → rooms → back → dining → kitchen. */
const VILLA_ROUTE: [number, number][] = [
  [150, 470], [150, 170], [260, 170], [410, 170], [410, 300], [410, 340], [370, 340], [370, 380], [370, 480], [370, 340],
  [540, 340], [540, 380], [540, 470], [540, 340], [700, 340], [700, 380], [700, 480], [700, 340], [800, 340], [880, 420],
  [880, 300], [800, 340], [410, 340], [410, 170], [560, 170], [660, 170], [760, 130], [860, 130],
]

/** The true walk, one point per metre, one second per metre. */
function truePath(ROUTE: [number, number][]): PathPoint[] {
  const out: PathPoint[] = []
  for (let k = 0; k < ROUTE.length - 1; k++) {
    const [ax, ay] = ROUTE[k]
    const [bx, by] = ROUTE[k + 1]
    const len = Math.hypot(bx - ax, by - ay)
    const n = Math.max(1, Math.round(len / UNITS_PER_M))
    const heading = ((Math.atan2(bx - ax, -(by - ay)) * 180) / Math.PI + 360) % 360
    for (let s = 0; s < n; s++) out.push({ i: out.length, t: out.length, x: ax + ((bx - ax) * s) / n, y: ay + ((by - ay) * s) / n, heading, conf: 1 })
  }
  const [lx, ly] = ROUTE.at(-1)!
  out.push({ i: out.length, t: out.length, x: lx, y: ly, heading: out.at(-1)!.heading, conf: 1 })
  return out
}
const TRUE_PATH = truePath(VILLA_ROUTE)
const hotelPaths = new Map<string, PathPoint[]>()
/** Where the walker really went on a drawing. */
function trueOf(drawingId?: string) {
  const way = hotelRoute(drawingId)
  if (!way) return TRUE_PATH
  const key = String(way)
  if (!hotelPaths.has(key)) hotelPaths.set(key, truePath(way))
  return hotelPaths.get(key)!
}
export const WALK_SECONDS = TRUE_PATH.length - 1

/** Where the walker really was at second t of the video (used to show the right picture while scrubbing). */
export function atSecond(t: number, drawingId?: string): PathPoint {
  const way = trueOf(drawingId)
  return way[Math.max(0, Math.min(way.length - 1, Math.round(t)))]
}

/**
 * The computed path before review: good locally, but a dark stretch (garage, ~55–75 s) drifted,
 * as the 14 Dec experiment found. Those points get low confidence so they are flagged, never shown as correct.
 */
function computedPath(seed: number, range?: [number, number], drawingId?: string, sure = false): PathPoint[] {
  return trueOf(drawingId).filter((p) => !range || (p.t >= range[0] && p.t <= range[1])).map((p) => {
    const dark = !sure && p.t >= 55 && p.t <= 75
    const k = dark ? Math.sin(((p.t - 55) / 20) * Math.PI) : 0
    const wobble = Math.sin(p.t * 0.7 + seed) * 3
    return { ...p, x: p.x + k * 55 + wobble, y: p.y - k * 35 + wobble * 0.6, conf: dark ? 0.35 : 0.85 + 0.15 * Math.abs(Math.sin(p.t + seed)) }
  })
}

/** A known point added in review: at this moment of the video the walker was here. It bends the path within ±15 s only. */
export interface KnownPoint { t: number; x: number; y: number; /** Start only: walking direction, degrees clockwise from drawing-up (optional, Sir 17 Dec). */ heading?: number }
export function applyKnownPoints(base: PathPoint[], pins: KnownPoint[]): PathPoint[] {
  let pts = base.map((p) => ({ ...p }))
  for (const pin of pins) {
    const at = pts[Math.max(0, Math.min(pts.length - 1, Math.round(pin.t)))]
    const dx = pin.x - at.x
    const dy = pin.y - at.y
    pts = pts.map((p) => {
      const w = Math.max(0, 1 - Math.abs(p.t - pin.t) / 15)
      return w ? { ...p, x: p.x + dx * w, y: p.y + dy * w, conf: Math.max(p.conf, 0.6 + 0.4 * w) } : p
    })
  }
  return pts
}

/** Unsure stretches of a path (runs of low confidence), with the middle point for the "!" icon on the drawing. */
export function flaggedStretches(path: PathPoint[], below = 0.6) {
  const out: { id: string; from: number; to: number; mid: PathPoint }[] = []
  let run: PathPoint[] = []
  const close = () => { if (run.length) out.push({ id: `f${run[0].t}`, from: run[0].t, to: run.at(-1)!.t, mid: run[Math.floor(run.length / 2)] }); run = [] }
  for (const p of path) { if (p.conf < below) run.push(p); else close() }
  close()
  return out
}

/** One colour per walk on a drawing (by date), for drawing several walks' paths together. */
export const WALK_COLORS = ['#FF7043', '#26A69A', '#AB47BC', '#FFB300', '#5C6BC0', '#8D6E63', '#EC407A', '#7CB342']

/* ------------------------------------------------------------------ videos, cameras, walks */

export const WALK_CAMERAS: Record<string, string> = { IXSE4R2A1: 'Helmet camera 1', IXSE4R7K9: 'Helmet camera 2' }

export interface VideoFile {
  id: string
  name: string
  serial: string
  /** Recording date-time read from the file. Null when the camera clock was not set. */
  at: string | null
  seconds: number
  sizeMB: number
  /** The file carries GPS (from the GPS accessory). Used for the path only if it is useful. */
  gps: boolean
  source: 'automatic' | 'manual'
  walkId?: string
  /** A real file in the user's local folder (local folder mode). */
  local?: boolean
}

/** A direction inside the 360 picture at one moment of the video (unit vector, y up). */
export interface VideoDir { t: number; X: number; Y: number; Z: number }

/**
 * Calibration (Sir, video 02): two wall corners clicked in the video and the same two corners on the
 * drawing, with their real distance (from the drawing's dimensions, editable). It sets the scale for
 * every measurement taken later on this walk.
 */
export interface Calibration { video: [VideoDir, VideoDir]; drawing: [{ x: number; y: number }, { x: number; y: number }]; metres: number }

export type WalkStatus = 'queued' | 'processing' | 'review' | 'published' | 'failed'
export interface Walk {
  id: string
  drawingId: string
  /** Who sent it for processing. */
  by?: string
  files: string[]
  at: string
  /** Where the walk started, if the office knows it. Optional: known points can replace it. */
  start?: KnownPoint
  end?: KnownPoint
  /** Known points marked before processing (at least one of start / end / known points is required). */
  known?: KnownPoint[]
  calib?: Calibration
  /** Known points added in review. */
  pins: KnownPoint[]
  /** Known points were changed after processing: offer to process again (the server applies them as anchors). */
  edited?: boolean
  status: WalkStatus
  progress: number
  base: PathPoint[]
  createdAt: string
  /** Demo only: the walk covered just this part of the sample route (seconds). */
  range?: [number, number]
  /** Still photos taken with the remote during the walk (separate files), placed by their time in the walk. */
  photos?: StillPhoto[]
  /** Local folder mode: videos and photos are real files in the user's folder; the path comes from results/<id>/result.json. */
  local?: boolean
  /** A real walk whose pictures are in the shared files (walks/<id>/<frame>), so everyone who signs in can open it. */
  real?: boolean
  /** Real walks: picture per path point (file name), from the processing run. */
  frames?: (string | undefined)[]
  /** Local walks: note from the processing run. */
  notes?: string
  /** Local walks: when the result file was last loaded. */
  loadedAt?: string
}

/** A still photo (Insta360 .insp/.jpg, 72 MP 360). t = seconds into the walk when it was taken. */
export interface StillPhoto { id: string; name: string; t: number; src?: string; x?: number; y?: number }

interface State { drawings: WalkDrawing[]; files: VideoFile[]; walks: Walk[] }

const KEY = 'tm.walks.v5'
const listeners = new Set<() => void>()
const now = () => new Date().toISOString().slice(0, 16)

/** The walks of Lakeview Hotel, one on each day of its schedule, and one that waits for a check. */
function hotelWalks(): Pick<State, 'files' | 'walks'> {
  const files: VideoFile[] = [], walks: Walk[] = []
  const add = (level: string, n: number, day: string, review: boolean) => {
    const id = `h-${level}-${review ? 'check' : day}`, drawingId = sampleDrawingId(level), way = trueOf(drawingId)
    const k = hotelLevels.indexOf(level), time = `${String(9 + (k % 7)).padStart(2, '0')}:${String((k * 11 + n * 7) % 60).padStart(2, '0')}`
    files.push({ id: `f-${id}`, name: `VID_${day.replaceAll('-', '')}_${time.replace(':', '')}00_00_${String(100 + k).padStart(3, '0')}.insv`, serial: k % 2 ? 'IXSE4R7K9' : 'IXSE4R2A1', at: `${day}T${time}`, seconds: way.length - 1, sizeMB: 900 + k * 9, gps: false, source: 'automatic', walkId: id })
    const base = computedPath(k + n, undefined, drawingId, !review).map((p) => ({ ...p, x: Math.round(p.x), y: Math.round(p.y), heading: Math.round(p.heading), conf: Math.round(p.conf * 100) / 100 }))
    walks.push({ id, drawingId, files: [`f-${id}`], at: `${day}T${time}`, start: { t: 0, x: way[0].x, y: way[0].y }, pins: [], status: review ? 'review' : 'published', progress: 100, base, createdAt: `${day}T${time}` })
  }
  for (const level of hotelLevels) hotelWalkDays(level).forEach((day, n) => add(level, n, day, false))
  add(HOTEL_REVIEW, 9, '2026-12-28', true)
  return { files, walks }
}

function seed(): State {
  const files: VideoFile[] = [
    { id: 'f0', name: 'VID_20261205_094012_00_188.insv', serial: 'IXSE4R7K9', at: '2026-12-05T09:40', seconds: 34, sizeMB: 640, gps: false, source: 'manual', walkId: 'w0' },
    { id: 'f1', name: 'VID_20261210_091502_00_201.insv', serial: 'IXSE4R2A1', at: '2026-12-10T09:15', seconds: WALK_SECONDS, sizeMB: 1840, gps: true, source: 'automatic', walkId: 'w1' },
    { id: 'f2', name: 'VID_20261212_093148_00_231.insv', serial: 'IXSE4R2A1', at: '2026-12-12T09:31', seconds: WALK_SECONDS, sizeMB: 1910, gps: true, source: 'automatic', walkId: 'w2' },
    { id: 'f3', name: 'VID_20261214_101205_00_240.insv', serial: 'IXSE4R7K9', at: '2026-12-14T10:12', seconds: 70, sizeMB: 820, gps: false, source: 'automatic' },
    { id: 'f4', name: 'VID_20261214_101420_00_241.insv', serial: 'IXSE4R7K9', at: '2026-12-14T10:14', seconds: WALK_SECONDS - 70, sizeMB: 960, gps: false, source: 'automatic' },
    { id: 'f5', name: 'VID_20000101_000312_00_007.insv', serial: 'IXSE4R2A1', at: null, seconds: WALK_SECONDS, sizeMB: 1750, gps: false, source: 'manual' },
    { id: 'f6', name: 'VID_20261211_100510_00_210.insv', serial: 'IXSE4R7K9', at: '2026-12-11T10:05', seconds: WALK_SECONDS, sizeMB: 1800, gps: false, source: 'automatic', walkId: 'w3' },
    { id: 'f7', name: 'VID_20261211_152030_00_214.insv', serial: 'IXSE4R2A1', at: '2026-12-11T15:20', seconds: WALK_SECONDS, sizeMB: 1820, gps: false, source: 'automatic', walkId: 'w4' },
  ]
  const startPin: KnownPoint = { t: 0, x: TRUE_PATH[0].x, y: TRUE_PATH[0].y }
  const w1base = computedPath(1)
  // Sample calibration: two corners 1.25 m apart, seen from a camera really at 1.8 m (setting says 1.7 m).
  const dir = (x: number, z: number, h = 1.8): VideoDir => { const n = Math.hypot(x, h, z); return { t: 12, X: x / n, Y: -h / n, Z: z / n } }
  const calib: Calibration = { video: [dir(-0.6, 2.2), dir(0.65, 2.2)], drawing: [{ x: 260, y: 40 }, { x: 310, y: 40 }], metres: 1.25 }
  const knownW2: KnownPoint[] = [{ t: 10, x: atSecond(10).x, y: atSecond(10).y }, { t: 48, x: atSecond(48).x, y: atSecond(48).y }]
  const shots = (id: string, ts: number[]): StillPhoto[] => ts.map((t, i) => ({ id: `${id}-p${i}`, name: `IMG_20261210_${String(91500 + t).padStart(6, '0')}_00_${String(i + 1).padStart(3, '0')}.insp`, t }))
  const walks: Walk[] = [
    { id: 'w0', drawingId: 'V1', files: ['f0'], at: '2026-12-05T09:40', start: startPin, pins: [], status: 'published', progress: 100, base: computedPath(4, [0, 34]), createdAt: '2026-12-05T12:10', range: [0, 34] },
    { id: 'w1', drawingId: 'V1', files: ['f1'], at: '2026-12-10T09:15', start: startPin, calib, pins: [{ t: 65, x: atSecond(65).x, y: atSecond(65).y }], status: 'published', progress: 100, base: w1base, createdAt: '2026-12-10T11:02', photos: shots('w1', [18, 52, 88, 120]) },
    { id: 'w2', drawingId: 'V1', files: ['f2'], at: '2026-12-12T09:31', known: knownW2, calib, pins: [], status: 'review', progress: 100, base: computedPath(2), createdAt: '2026-12-12T11:40', photos: shots('w2', [30, 95]) },
    // Multi-floor demo: first floor (same sample plan), two walks on one day.
    { id: 'w3', drawingId: 'V2', files: ['f6'], at: '2026-12-11T10:05', start: startPin, pins: [], status: 'published', progress: 100, base: computedPath(5), createdAt: '2026-12-11T12:00', photos: shots('w3', [25, 70]) },
    { id: 'w4', drawingId: 'V2', files: ['f7'], at: '2026-12-11T15:20', start: startPin, pins: [], status: 'published', progress: 100, base: computedPath(6), createdAt: '2026-12-11T17:10' },
  ]
  const hotel = hotelWalks()
  return { drawings: [SAMPLE_DRAWING, { ...SAMPLE_DRAWING, id: 'V2', name: 'Villa A · First floor (sample)' }, ...hotelDrawings()], files: [...files, ...hotel.files], walks: [...walks, ...hotel.walks] }
}

function stored(): State | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as State
  } catch {
    /* start from the seed */
  }
  return null
}
const load = (): State => stored() ?? seed()

let state: State = load()

const picKey = (d: Pick<WalkDrawing, 'id' | 'pic'>) => (d.pic ? `${d.id}@${d.pic}` : d.id)
const toBlob = (src: string) => fetch(src).then((r) => r.blob())
const toSrc = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b) })
/** Save a picture: in the shared files, so everyone sees the drawing, and in this browser, so it opens fast. */
async function keepPicture(key: string, src: string) {
  if (isShared()) { await sendFile(`drawings/${key}`, await toBlob(src)); await putPicture(key, src).catch(() => undefined) } else await putPicture(key, src)
}
/** From then on the record only points to the picture. */
const keep = (id: string, src: string) =>
  keepPicture(picKey(state.drawings.find((d) => d.id === id) ?? { id }), src).then(() => emit({ ...state, drawings: state.drawings.map((d) => (d.id === id ? { ...d, stored: true } : d)) }))
const loading = new Set<string>()
/** Fetch pictures the record points to: from this browser, else from the shared files. */
function loadPictures() {
  for (const d of state.drawings) {
    const key = picKey(d)
    if (d.src?.startsWith('data:') && !d.stored) void keep(d.id, d.src).catch(() => undefined)
    else if (d.stored && !d.src && !loading.has(key)) {
      loading.add(key)
      void (async () => {
        let src = await getPicture(key).catch(() => undefined)
        if (!src && isShared()) { const b = await getFile(`drawings/${key}`); if (b) { src = await toSrc(b); void putPicture(key, src).catch(() => undefined) } }
        loading.delete(key)
        if (src) emit({ ...state, drawings: state.drawings.map((x) => (x.id === d.id && picKey(x) === key ? { ...x, src } : x)) })
      })()
    }
  }
}
if (typeof indexedDB !== 'undefined') queueMicrotask(loadPictures)

/** Videos in a folder on this computer, and walks made from them, are never shared: only their owner can open them. */
const PRIVATE = 'tm.walks.private'
const isPrivate = (x: { local?: boolean }) => !!x.local
function emit(next: State) {
  state = next
  try {
    if (isShared()) localStorage.setItem(PRIVATE, JSON.stringify({ walks: state.walks.filter(isPrivate), files: state.files.filter(isPrivate) }))
    else localStorage.setItem(KEY, JSON.stringify({ ...state, drawings: state.drawings.map((d) => (d.stored ? { ...d, src: undefined } : d)) }))
  } catch {
    /* an uploaded drawing may be too big to keep; it stays for this visit */
  }
  listeners.forEach((l) => l())
  touched()
}
const isBusy = (w: Walk) => w.status === 'queued' || w.status === 'processing'
const recs = (s: State): Rec[] => [
  ...s.drawings.filter((d) => d.stored || d.rooms).map((d) => ({ id: `draw:${d.id}`, kind: 'draw', site: undefined, ref: d, value: { ...d, src: undefined } })),
  ...s.walks.filter((w) => !isPrivate(w)).map((w) => ({ id: `walk:${w.id}`, kind: 'walk', site: undefined, ref: w, value: isBusy(w) ? { ...w, progress: 0 } : w })),
  ...s.files.filter((f) => !isPrivate(f)).map((f) => ({ id: `file:${f.id}`, kind: 'file', site: undefined, ref: f })),
]
addSource({
  read: () => recs(state),
  toSeed: () => {
    let own: Pick<State, 'walks' | 'files'> = { walks: [], files: [] }
    try { own = JSON.parse(localStorage.getItem(PRIVATE) ?? 'null') ?? stored() ?? own } catch { /* none */ }
    const s = seed()
    emit({ ...s, walks: [...own.walks.filter(isPrivate), ...s.walks], files: [...own.files.filter(isPrivate), ...s.files] })
  },
  old: () => recs(stored() ?? { drawings: [], walks: [], files: [] }),
  joined: () => { loadPictures(); if (state.walks.some(isBusy)) ensureTimer() },
  write: (list) => {
    const of = <T extends { id: string }>(kind: string, now: T[], fix: (v: T, old?: T) => T = (v) => v) => {
      const by = new Map(list.filter((x) => x.kind === kind).map((x) => [x.id.slice(kind.length + 1), x.value as T | null]))
      if (!by.size) return now
      const next = now.flatMap((x) => { if (!by.has(x.id)) return [x]; const v = by.get(x.id)!; by.delete(x.id); return v === null ? [] : [fix(v, x)] })
      return [...[...by.values()].flatMap((v) => (v ? [fix(v)] : [])).reverse(), ...next]
    }
    const drawings = of<WalkDrawing>('draw', state.drawings, (v, old) => (old?.src && picKey(old) === picKey(v) ? { ...v, src: old.src } : v))
    const walks = of<Walk>('walk', state.walks), files = of<VideoFile>('file', state.files)
    if (drawings === state.drawings && walks === state.walks && files === state.files) return
    emit({ ...state, drawings, walks, files })
    loadPictures()
  },
})

export function useWalks() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
}

/**
 * Processing steps shown in the task list, in the order the path is built (Sir 11 Dec: vision + continuous
 * anchoring; 14 Dec experiment: direction from wall edges, distance from anchors, automatic checks).
 */
export const STEPS = [
  { upTo: 10, label: 'Reading the original video and motion data (GPS too, if present)' },
  { upTo: 25, label: 'Making 360 pictures, levelled to the horizon' },
  { upTo: 40, label: 'Following the camera frame by frame (direction from wall edges)' },
  { upTo: 60, label: 'Finding doors, openings and numbered markers, and pinning the path to them' },
  { upTo: 75, label: 'Checking: same things seen = same room, no walking through walls, revisits meet' },
  { upTo: 90, label: 'Scoring how sure each stretch is, and flagging weak ones' },
  { upTo: 100, label: 'Placing a 360 view every metre' },
]
export const stepOf = (p: number) => STEPS.find((s) => p <= s.upTo) ?? STEPS.at(-1)!

let timer: number | undefined
function tick() {
  // The demo processing runs with the person who sent the walk, so two people never run it twice.
  const mine = (w: Walk) => !w.local && (!isShared() || !w.by || w.by === myId())
  const busy = state.walks.some((w) => mine(w) && (w.status === 'queued' || w.status === 'processing'))
  if (!busy) {
    window.clearInterval(timer)
    timer = undefined
    return
  }
  let started = false
  const walks = state.walks.map((w) => {
    if (!mine(w)) return w // a local walk waits for its result file
    if (w.status === 'processing') {
      const p = Math.min(100, w.progress + 4)
      return p >= 100 ? { ...w, progress: 100, status: 'review' as const, base: computedPath(Math.random() * 6, undefined, w.drawingId) } : { ...w, progress: p }
    }
    if (w.status === 'queued' && !started && !state.walks.some((x) => mine(x) && x.status === 'processing')) {
      started = true
      return { ...w, status: 'processing' as const }
    }
    return w
  })
  emit({ ...state, walks })
}
function ensureTimer() {
  if (timer === undefined) timer = window.setInterval(tick, 600)
}
if (typeof window !== 'undefined' && state.walks.some((w) => w.status === 'queued' || w.status === 'processing')) ensureTimer()

export const walkActions = {
  addDrawing(name: string, src: string) {
    const id = `D${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    emit({ ...state, drawings: [...state.drawings, { id, name, src }] })
    void keep(id, src).catch(() => undefined)
    return id
  },
  /** Add a drawing and wait until it is really saved. Fails (and adds nothing) when the browser has no room. */
  async saveDrawing(name: string, src: string) {
    const id = `D${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    await keepPicture(id, src)
    emit({ ...state, drawings: [...state.drawings, { id, name, src, stored: true }] })
    return id
  },
  /** Delete a drawing that no walk uses. */
  removeDrawing(id: string) {
    if (state.walks.some((w) => w.drawingId === id)) return
    emit({ ...state, drawings: state.drawings.filter((d) => d.id !== id) })
    void dropPicture(id).catch(() => undefined)
    if (isShared()) void dropFile(`drawings/${id}`).catch(() => undefined)
  },
  /** Manual transfer: a file the user picked on their computer. Date-time and camera come from the file name when possible. */
  addManualFile(name: string, sizeMB: number) {
    const m = name.match(/(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/)
    const year = m ? Number(m[1]) : 0
    const at = m && year >= 2020 ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : null
    const f: VideoFile = { id: `f${Date.now().toString(36)}`, name, serial: '', at, seconds: WALK_SECONDS, sizeMB: Math.max(1, Math.round(sizeMB)), gps: false, source: 'manual' }
    emit({ ...state, files: [f, ...state.files] })
    return f.id
  },
  /** Crop a drawing: new picture, and every walk on it moved with the crop (map: old frame point → new frame point). */
  cropDrawing(id: string, src: string, map: (x: number, y: number) => { x: number; y: number }) {
    const mv = <T extends { x: number; y: number }>(p: T): T => ({ ...p, ...map(p.x, p.y) })
    const mvo = <T extends { x: number; y: number }>(p?: T) => (p ? mv(p) : p)
    emit({
      ...state,
      drawings: state.drawings.map((d) => (d.id === id ? { ...d, src, stored: false, pic: Date.now().toString(36) } : d)),
      walks: state.walks.map((w) => (w.drawingId !== id ? w : {
        ...w, base: w.base.map(mv), start: mvo(w.start), end: mvo(w.end), known: w.known?.map(mv), pins: w.pins.map(mv),
        photos: w.photos?.map((ph) => (ph.x !== undefined && ph.y !== undefined ? { ...ph, ...map(ph.x, ph.y) } : ph)),
        calib: w.calib ? { ...w.calib, drawing: w.calib.drawing.map(mv) as typeof w.calib.drawing } : w.calib,
      })),
    })
    void keep(id, src).catch(() => undefined)
  },
  /** A finished real walk: its drawing if it is new, and the walk. The pictures are already in the shared files. */
  async bringIn(d: WalkDrawing & { src: string }, walk: Walk, file: VideoFile) {
    if (!state.drawings.some((x) => x.id === d.id)) {
      await keepPicture(picKey(d), d.src)
      emit({ ...state, drawings: [...state.drawings, { ...d, stored: true }] })
    }
    emit({ ...state, walks: [walk, ...state.walks.filter((w) => w.id !== walk.id)], files: [file, ...state.files.filter((f) => f.id !== file.id)] })
  },
  updateFile(id: string, patch: Partial<VideoFile>) {
    emit({ ...state, files: state.files.map((f) => (f.id === id ? { ...f, ...patch } : f)) })
  },
  /** Start processing: becomes a task in the list. */
  createWalk(drawingId: string, fileIds: string[], marks: { start?: KnownPoint; end?: KnownPoint; known: KnownPoint[] }, calib?: Calibration) {
    const id = `w${Date.now().toString(36)}`
    const first = state.files.filter((f) => fileIds.includes(f.id)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))[0]
    const local = state.files.filter((f) => fileIds.includes(f.id)).every((f) => f.local)
    const walk: Walk = { id, drawingId, files: fileIds, at: first?.at ?? now(), start: marks.start, end: marks.end, known: marks.known, calib, pins: [], by: myId() || undefined, status: local ? 'processing' : 'queued', progress: local ? 5 : 0, base: [], createdAt: now(), local: local || undefined }
    // A video already used in another walk (e.g. processed on the wrong drawing) moves to this walk;
    // an old walk left with no videos is removed.
    const walks = state.walks
      .map((w) => (w.files.some((f) => fileIds.includes(f)) ? { ...w, files: w.files.filter((f) => !fileIds.includes(f)) } : w))
      .filter((w) => w.files.length > 0)
    emit({ ...state, walks: [walk, ...walks], files: state.files.map((f) => (fileIds.includes(f.id) ? { ...f, walkId: id } : f)) })
    ensureTimer()
    return id
  },
  addPin(walkId: string, pin: KnownPoint) {
    emit({ ...state, walks: state.walks.map((w) => (w.id === walkId ? { ...w, edited: true, pins: [...w.pins.filter((p) => Math.abs(p.t - pin.t) > 2), pin] } : w)) })
  },
  removePin(walkId: string, t: number) {
    emit({ ...state, walks: state.walks.map((w) => (w.id === walkId ? { ...w, edited: true, pins: w.pins.filter((p) => p.t !== t) } : w)) })
  },
  /** Process again with the reviewer's known points as anchors (and on another drawing if it was the wrong one). */
  reprocess(walkId: string, drawingId?: string) {
    emit({ ...state, walks: state.walks.map((w) => (w.id === walkId ? { ...w, drawingId: drawingId ?? w.drawingId, known: [...(w.known ?? []), ...(drawingId && drawingId !== w.drawingId ? [] : w.pins)], pins: [], edited: false,
      // A real walk keeps the path measured from its video, moved to the known points; the demo processing would invent one.
      ...(w.real ? { status: 'review' as const, progress: 100 } : { status: w.local ? 'processing' as const : 'queued' as const, progress: w.local ? 5 : 0 }) } : w)) })
    ensureTimer()
  },
  publish(walkId: string) {
    emit({ ...state, walks: state.walks.map((w) => (w.id === walkId ? { ...w, status: 'published' } : w)) })
  },
  remove(walkId: string, /** 360 pictures used as evidence: they stay. */ keep: ReadonlySet<string> = new Set()) {
    const gone = state.walks.find((w) => w.id === walkId)
    if (gone?.real && isShared()) void dropWalkPictures(gone, keep).catch(() => undefined)
    emit({ ...state, walks: state.walks.filter((w) => w.id !== walkId), files: state.files.map((f) => (f.walkId === walkId ? { ...f, walkId: undefined } : f)) })
  },
  /** Back to the demo walks. Real walks, their videos and drawings stay. */
  reset() {
    const s = seed(), real = state.walks.filter(isReal), used = new Set(real.map((w) => w.drawingId)), files = new Set(real.flatMap((w) => w.files))
    emit({ drawings: [...s.drawings, ...state.drawings.filter((d) => used.has(d.id) && !s.drawings.some((x) => x.id === d.id))], walks: [...real, ...s.walks], files: [...state.files.filter((f) => files.has(f.id)), ...s.files] })
  },
  /** Local folder: list the folder's videos (keeps links to walks; drops files no longer there unless a walk uses them). */
  syncLocal(items: { name: string; at: string | null; seconds?: number; size: number }[]) {
    const prev = new Map(state.files.filter((f) => f.local).map((f) => [f.name, f]))
    const fresh: VideoFile[] = items.map((it) => ({
      ...(prev.get(it.name) ?? {}),
      id: `L:${it.name}`, name: it.name, serial: prev.get(it.name)?.serial ?? '', at: prev.get(it.name)?.at ?? it.at,
      seconds: Math.round(it.seconds ?? prev.get(it.name)?.seconds ?? 0), sizeMB: Math.max(1, Math.round(it.size / 1e6)), gps: false, source: 'automatic', local: true,
    }))
    const names = new Set(items.map((i) => i.name))
    const kept = [...prev.values()].filter((f) => !names.has(f.name) && f.walkId)
    emit({ ...state, files: [...fresh, ...kept, ...state.files.filter((f) => !f.local)] })
  },
  /** Files picked one by one (no folder): add or refresh them, keep the rest. */
  addLocalFiles(items: { name: string; at: string | null; seconds?: number; size: number }[]) {
    const ids = new Set(items.map((i) => `L:${i.name}`))
    const old = new Map(state.files.map((f) => [f.id, f]))
    const fresh: VideoFile[] = items.map((it) => ({ ...(old.get(`L:${it.name}`) ?? {}), id: `L:${it.name}`, name: it.name, serial: old.get(`L:${it.name}`)?.serial ?? '', at: old.get(`L:${it.name}`)?.at ?? it.at, seconds: Math.round(it.seconds ?? 0), sizeMB: Math.max(1, Math.round(it.size / 1e6)), gps: false, source: 'manual', local: true }))
    emit({ ...state, files: [...fresh, ...state.files.filter((f) => !ids.has(f.id))] })
    return fresh.map((f) => f.id)
  },
  setPhotos(walkId: string, photos: StillPhoto[]) {
    emit({ ...state, walks: state.walks.map((w) => (w.id === walkId ? { ...w, photos } : w)) })
  },
  /** Local walk: the processing run wrote results/<id>/result.json. */
  applyResult(walkId: string, r: { path: { t: number; x: number; y: number; heading: number; conf: number; frame?: string }[]; photos?: { name: string; t: number; x: number; y: number }[]; notes?: string }) {
    emit({
      ...state,
      walks: state.walks.map((w) => {
        if (w.id !== walkId) return w
        const base = r.path.map((p, i) => ({ i, t: p.t, x: p.x, y: p.y, heading: p.heading, conf: p.conf }))
        const photos = (w.photos ?? []).map((ph) => { const q = r.photos?.find((x) => x.name === ph.name); return q ? { ...ph, t: q.t, x: q.x, y: q.y } : ph })
        return { ...w, base, frames: r.path.map((p) => p.frame), photos, notes: r.notes, loadedAt: new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }), status: w.status === 'published' ? 'published' : 'review', progress: 100 }
      }),
    })
  },
}

export const getWalkState = () => state

/** The path as shown: computed path + start/end + known points. */
export function walkPath(w: Walk): PathPoint[] {
  return applyKnownPoints(w.base, walkMarks(w))
}
/** What a mark or a ticket keeps of the view it was made in: the 360 picture, the place on the drawing and the time. */
export interface Moment { pano?: string; at: { drawingId: string; x: number; y: number; heading: number; /** Local time, YYYY-MM-DDTHH:mm:ss. */ time: string } }
export function momentOf(walkId?: string, i?: number): Moment | undefined {
  const w = state.walks.find((x) => x.id === walkId), p = w && i !== undefined ? walkPath(w)[i] : undefined
  if (!w || !p) return undefined
  const true_ = atSecond(p.t, w.drawingId), frame = w.frames?.[i!]
  const time = new Date(Date.parse(`${w.at}Z`) + p.t * 1000).toISOString().slice(0, 19)
  // A video on someone's own computer stays there, so only its snapshot can be kept.
  const pano = w.local ? undefined : w.real ? frame && walkPicturePath(w.id, frame) : pictureAt(true_.x, true_.y, w)
  return { ...(pano ? { pano } : {}), at: { drawingId: w.drawingId, x: p.x, y: p.y, heading: p.heading, time } }
}
/** Where the sample walks of a drawing pass through a room. */
export function roomSpot(drawingId: string, room: string): PathPoint | undefined {
  const d = state.drawings.find((x) => x.id === drawingId), hits = hotelRoute(drawingId) ? trueOf(drawingId).filter((p) => roomAt(p.x, p.y, d)?.name === room) : []
  return hits[Math.floor(hits.length / 2)]
}
/** Every point a person fixed on the drawing: start, end, known points before processing, known points from review. */
export const walkMarks = (w: Walk): KnownPoint[] => [...(w.start ? [w.start] : []), ...(w.end ? [w.end] : []), ...(w.known ?? []), ...w.pins]

/** Video folder (Settings): where automatic uploads and manual transfers land. The server lists it. */
export const DEFAULT_VIDEO_FOLDER = '\\\\omnieye-server\\walks\\incoming'

/** Where a received video stands. */
export function fileState(f: VideoFile, walks: Walk[]): { label: string; done: boolean } {
  const w = f.walkId ? walks.find((x) => x.id === f.walkId) : undefined
  if (!w) return { label: 'Not processed', done: false }
  if (w.status === 'published') return { label: 'Processed · published', done: true }
  if (w.status === 'review') return { label: 'Processed · needs review', done: true }
  if (w.status === 'failed') return { label: 'Failed', done: false }
  return { label: 'Processing', done: false }
}

/* ------------------------------------------------------------------ calibration and measuring */

/** Where a direction in the 360 picture meets the floor, given the camera height. Null above the horizon. */
export function floorPoint(d: { X: number; Y: number; Z: number }, heightM: number) {
  if (d.Y > -0.05) return null
  const k = -heightM / d.Y
  return { x: d.X * k, z: d.Z * k }
}

/**
 * Scale factor from calibration: real distance ÷ distance measured with the nominal camera height.
 * Demo stand-in for the real thing, where the calibration pair sets the scale of the 3D reconstruction.
 * 1 = no correction (no calibration, or the corners were not on the floor).
 */
export function calibScale(c: Calibration | undefined, heightM: number) {
  if (!c) return 1
  const a = floorPoint(c.video[0], heightM)
  const b = floorPoint(c.video[1], heightM)
  if (!a || !b) return 1
  const measured = Math.hypot(a.x - b.x, a.z - b.z)
  return measured > 0.05 ? c.metres / measured : 1
}

/** Its pictures were taken on site (in a local folder or in the shared files), not made for the demo. */
/** Drawing units per metre on this drawing. */
export const perMetre = (drawingId?: string) => state.drawings.find((d) => d.id === drawingId)?.unitsPerM ?? UNITS_PER_M
export const isReal = (w: Pick<Walk, 'local' | 'real'> | undefined) => !!(w?.local || w?.real)
export const camYaw = (walk: Walk, pt: PathPoint | undefined, yaw: number) => (isReal(walk) ? (pt?.heading ?? 0) + yaw - 180 : yaw)
export const cameraName = (serial: string) => WALK_CAMERAS[serial] ?? (serial ? `Camera ${serial}` : 'Unknown camera')
export const fmtSec = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
export const fmtAt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Date-time missing')

/** How the site looked on a date (demo stand-in for real change between walks): older = greyer, browner. */
export function dateLook(iso: string, drawingId?: string) {
  // Lakeview's photos change by themselves; pictures of a real walk are shown as they are.
  if (hotelRoute(drawingId) || state.walks.some((w) => w.drawingId === drawingId && isReal(w))) return undefined
  const day = (Date.parse(iso) - Date.parse('2026-12-01T00:00')) / 86_400_000
  const k = Math.max(0, Math.min(1, day / 14))
  return `saturate(${(0.45 + k * 0.7).toFixed(2)}) sepia(${(0.35 - k * 0.3).toFixed(2)}) brightness(${(0.9 + k * 0.15).toFixed(2)})`
}

/**
 * Compare / tolerance rule (Sir, 11 Dec): for a spot on one walk, the other walk counts only if it has a
 * view within the radius. Outside the radius there is nothing to compare at that spot.
 */
export function matchAt(p: { x: number; y: number }, other: PathPoint[], radiusM: number, perM = UNITS_PER_M): { q?: PathPoint; nearest?: PathPoint; metres: number } {
  if (!other.length) return { metres: Infinity }
  const nearest = other.reduce((b, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? q : b))
  const metres = Math.hypot(nearest.x - p.x, nearest.y - p.y) / perM
  return metres <= radiusM ? { q: nearest, nearest, metres } : { nearest, metres }
}

/** Walk summary: how much was walked and how much of the drawing it covered (from the path, so only as good as the path). */
export function walkSummary(path: PathPoint[], d: WalkDrawing) {
  const perM = d.unitsPerM ?? UNITS_PER_M
  let metres = 0
  for (let k = 1; k < path.length; k++) metres += Math.hypot(path[k].x - path[k - 1].x, path[k].y - path[k - 1].y) / perM
  const seconds = path.length ? path.at(-1)!.t - path[0].t : 0
  const perRoom = new Map<string, number>()
  path.forEach((p) => { const r = roomAt(p.x, p.y, d)?.name; if (r) perRoom.set(r, (perRoom.get(r) ?? 0) + 1) })
  const indoor = (d.rooms ?? []).filter((r) => !r.outdoor)
  const area = (r: Room) => (r.w * r.h) / perM ** 2
  const visited = indoor.filter((r) => perRoom.has(r.name))
  return {
    metres,
    seconds,
    speed: seconds ? metres / seconds : 0,
    flaggedSeconds: path.filter((p) => p.conf < 0.6).length,
    rooms: [...perRoom.entries()].map(([name, s]) => ({ name, seconds: s })).sort((a, b) => b.seconds - a.seconds),
    roomsVisited: visited.length,
    roomsTotal: indoor.length,
    areaVisited: visited.reduce((n, r) => n + area(r), 0),
    areaTotal: indoor.reduce((n, r) => n + area(r), 0),
    missed: indoor.filter((r) => !perRoom.has(r.name)).map((r) => r.name),
  }
}
