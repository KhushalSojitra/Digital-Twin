import type { Room, Door, WalkDrawing } from './walkData'

/**
 * Lakeview Hotel, the one demo site where everything works (Khushal, 29 Dec): plans, routes, photos and the building schedule.
 * The hotel, its plans, dates and companies are invented. The 360 photos are real but show other buildings: Poly Haven, CC0
 * (public/panoramas/CREDITS.md). To use photos of a real site, change PHOTO.
 */
export const sampleDrawingId = (levelId: string) => `H-${levelId}`

const row = (names: string[], y: number, h: number, from = 40, to = 960): Room[] => {
  const w = (to - from) / names.length
  return names.map((name, i) => ({ name, x: from + i * w, y, w, h }))
}
/** A door in the middle of the side that faces the corridor. */
const doors = (rooms: Room[], y: number): Door[] => rooms.map((r) => ({ x1: r.x + r.w / 2 - 20, x2: r.x + r.w / 2 + 20, y1: y, y2: y }))
const two = (d: number) => String(d).padStart(2, '0')

/** Guest rooms on both sides of a corridor, numbered by floor: 1201, 1202 … */
function guestFloor(n: number, up: number, down: number) {
  const top = row([...Array.from({ length: up }, (_, i) => `${n}${two(i + 1)}`), 'Lift'], 40, 220)
  const low = row([...Array.from({ length: down }, (_, i) => `${n}${two(up + i + 1)}`), 'Linen', 'Stairs'], 340, 220)
  return { rooms: [...top, { name: 'Corridor', x: 40, y: 260, w: 920, h: 80 }, ...low], doors: [...doors(top, 260), ...doors(low, 340)] }
}
function groundFloor(own: [string, string]) {
  const top = row([own[0], 'Kitchen', 'Lift'], 40, 220), low = row([own[1], 'Office', 'Stairs'], 340, 160)
  return { rooms: [...top, { name: 'Lobby', x: 40, y: 260, w: 920, h: 80 }, ...low, { name: 'Porch', x: 40, y: 500, w: 920, h: 60, outdoor: true }], doors: [...doors(top, 260), ...doors(low, 340), { x1: 170, x2: 230, y1: 500, y2: 500 }] }
}
function basement() {
  const low = row(['Pump room', 'Electrical room', 'Store', 'Lift', 'Stairs'], 400, 160)
  return { rooms: [{ name: 'Parking', x: 40, y: 40, w: 740, h: 360 }, { name: 'Ramp', x: 780, y: 40, w: 180, h: 360 }, ...low], doors: [...doors(low, 400), { x1: 780, x2: 780, y1: 180, y2: 260 }] }
}
function sports() {
  const top = row(['Gym', 'Badminton court'], 40, 260), low = row(['Entrance Hall', 'Waiting Zone', 'Changing room', 'Store'], 300, 180)
  return { rooms: [...top, ...low, { name: 'Terrace', x: 40, y: 480, w: 920, h: 80, outdoor: true }], doors: [...doors(top, 300), { x1: 270, x2: 270, y1: 370, y2: 410 }, { x1: 500, x2: 500, y1: 370, y2: 410 }, { x1: 730, x2: 730, y1: 370, y2: 410 }, { x1: 130, x2: 180, y1: 480, y2: 480 }] }
}

const draw = (levelId: string, name: string, plan: { rooms: Room[]; doors: Door[] }): WalkDrawing => ({ id: sampleDrawingId(levelId), name: `${name} (sample)`, ...plan })
const tower = (id: string, name: string, below: number, floors: number, own: [string, string], up: number, down: number): WalkDrawing[] => [
  ...Array.from({ length: below }, (_, i) => draw(`${id}-basement-${i - below}`, `${name} · Basement ${below - i}`, basement())),
  draw(`${id}-floor-0`, `${name} · Ground floor`, groundFloor(own)),
  ...Array.from({ length: floors }, (_, i) => draw(`${id}-floor-${i + 1}`, `${name} · Floor ${i + 1}`, guestFloor(i + 1, up, down))),
]
export const hotelDrawings = (): WalkDrawing[] => [
  ...tower('hA', 'Tower A', 2, 12, ['Restaurant', 'Reception'], 5, 4),
  ...tower('hB', 'Tower B', 1, 8, ['Banquet hall', 'Meeting room'], 4, 3),
  draw('hS-floor-0', 'Sports complex · Ground floor', sports()),
]

/* ---------------------------------------------------------------- the schedule: everything below follows from it */
export const HOTEL_TRADES = ['structure', 'brick', 'plumbing', 'electrical', 'plaster', 'tiling', 'painting', 'doors']
export const HOTEL_FIRMS: Record<string, string> = { structure: 'Aravalli Builders', brick: 'Aravalli Builders', plumbing: 'Pichola Plumbing', electrical: 'Bright Line Electricals', plaster: 'Aravalli Builders', tiling: 'Marwar Tiles', painting: 'Rang Mahal Painters', doors: 'Udai Woodworks' }
/** Nothing after this day is in the demo. */
export const HOTEL_SEEN = '2026-12-27'
/** Day of the weekly round of all floors. */
export const HOTEL_ROUND = '2026-12-22'
/** Floors the last round did not reach. */
const NOT_REACHED = ['hA-floor-11', 'hA-floor-12']
/** Floor of the walk that waits for a person to check it. */
export const HOTEL_REVIEW = 'hA-floor-8'
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00Z`) + n * 864e5).toISOString().slice(0, 10)
const ORDER: Record<string, string[]> = {
  hA: ['basement--2', 'basement--1', ...Array.from({ length: 13 }, (_, i) => `floor-${i}`)],
  hB: ['basement--1', ...Array.from({ length: 9 }, (_, i) => `floor-${i}`)],
  hS: ['floor-0'],
}
export const hotelLevels = Object.entries(ORDER).flatMap(([b, l]) => l.map((x) => `${b}-${x}`))
/** Planned and real days of a kind of work on a floor. Tower A runs late higher up, Tower B is ahead of its plan. */
export function hotelDays(levelId: string, trade: string) {
  const b = levelId.slice(0, 2), li = ORDER[b].indexOf(levelId.slice(3)), ti = HOTEL_TRADES.indexOf(trade)
  const lag = b === 'hB' ? -Math.round(li * 1.6) - 10 : Math.round(li * 1.6)
  const plannedStart = addDays('2026-03-05', li * 16 + ti * 24), begun = addDays(plannedStart, lag)
  return { plannedStart, plannedEnd: addDays(plannedStart, 24), before: addDays(begun, -6), begun, half: addDays(begun, 14), done: addDays(begun, 28) }
}

/* ---------------------------------------------------------------- walks */
/** The way walked on each plan, through the doors. */
function route(levelId: string): [number, number][] {
  if (levelId.includes('basement')) return [[870, 100], [870, 220], [700, 220], [700, 100], [120, 100], [120, 330], [132, 400], [132, 480], [132, 330], [316, 330], [316, 480], [316, 330], [500, 330], [500, 480], [500, 330], [684, 330], [684, 480]]
  if (levelId === 'hS-floor-0') return [[155, 530], [155, 390], [385, 390], [385, 340], [280, 300], [270, 180], [280, 300], [385, 340], [385, 390], [615, 390], [615, 340], [720, 300], [730, 180], [840, 180]]
  if (levelId.endsWith('floor-0')) return [[200, 530], [200, 420], [193, 300], [193, 150], [193, 300], [500, 300], [500, 150], [500, 300], [500, 420], [500, 300], [807, 300], [807, 150]]
  const [up, down] = levelId.startsWith('hA') ? [5, 4] : [4, 3], w = 920 / (up + 1), x = (c: number) => Math.round(40 + w * (c + 0.5))
  const out: [number, number][] = [[x(up), 150], [x(up), 300]]
  for (let c = up - 1; c >= 0; c--) { out.push([x(c), 300], [x(c), 140], [x(c), 300]); if (c < down) out.push([x(c), 460], [x(c), 300]) }
  return out
}
export const hotelLevelOf = (drawingId?: string) => (drawingId?.startsWith('H-h') ? drawingId.slice(2) : undefined)
export const hotelRoute = (drawingId?: string) => { const l = hotelLevelOf(drawingId); return l && hotelLevels.includes(l) ? route(l) : undefined }
/** Days a floor was walked: when its look changed, the last two days something was marked, and the weekly round. */
export function hotelWalkDays(levelId: string) {
  const d = Object.fromEntries(HOTEL_TRADES.map((t) => [t, hotelDays(levelId, t)]))
  const all = [...new Set(Object.values(d).flatMap((x) => [x.before, x.begun, x.half, x.done]))].filter((x) => x <= HOTEL_SEEN).sort()
  const looks = [d.structure.begun, d.brick.done, d.plaster.done, d.painting.done]
  return [...new Set([...looks, ...all.slice(-2), ...(NOT_REACHED.includes(levelId) ? [] : [HOTEL_ROUND])])].filter((x) => x <= HOTEL_SEEN).sort()
}

/* ---------------------------------------------------------------- photos */
const P = (n: string) => `/panoramas/real_${n}.jpg`
const PHOTO = {
  /** A room by how far the floor is: frame, brick walls, plaster, painted, furnished. */
  stage: { frame: P('frame'), brick: P('brick'), plaster: P('plaster'), painted: P('room'), furnished: P('suite') },
  room: { Parking: P('parking_1'), Ramp: P('parking_1'), Restaurant: P('restaurant'), Reception: P('lobby'), Lobby: P('lobby'), Kitchen: P('suite'), 'Banquet hall': P('ballroom'), Porch: P('porch'), Terrace: P('porch'), Corridor: P('corridor'), Lift: P('corridor'), Gym: P('ballroom'), 'Badminton court': P('ballroom'), 'Entrance Hall': P('lobby'), 'Waiting Zone': P('restaurant') } as Record<string, string>,
  deep: P('parking_2'),
}
/** The photo of a room on a day. */
export function hotelPhoto(levelId: string, room: string, day: string): string {
  const at = (t: string) => hotelDays(levelId, t)
  if (room === 'Porch' || room === 'Terrace') return PHOTO.room[room]
  if (day < at('brick').half) return PHOTO.stage.frame
  if (day < at('plaster').half) return PHOTO.stage.brick
  if (day < at('painting').half) return PHOTO.stage.plaster
  if (levelId === 'hA-basement--2' && (room === 'Parking' || room === 'Ramp')) return PHOTO.deep
  const own = PHOTO.room[room]
  if (own) return own
  return /[02468]$/.test(room) && day >= at('doors').done ? PHOTO.stage.furnished : PHOTO.stage.painted
}
/** The same photo as an ordinary picture, marked "Demo photo". */
export const hotelShot = (levelId: string, room: string, day: string) => hotelPhoto(levelId, room, day).replace('/real_', '/shot_')

/* ---------------------------------------------------------------- checklists */
/** Which points were ticked before a work began, floor by floor. Two floors are not finished, so Today has something to show. */
export function hotelChecks(trade: string, points: number): { levelId: string; at: string; answers: ('yes' | 'no' | null)[] }[] {
  return hotelLevels.flatMap((levelId) => {
    const d = hotelDays(levelId, trade)
    if (d.begun > HOTEL_SEEN) return []
    const answers: ('yes' | 'no' | null)[] = Array.from({ length: points }, () => 'yes')
    if (levelId === 'hA-floor-7' && trade === 'tiling') answers[1] = 'no'
    if (levelId === 'hA-floor-9' && trade === 'plaster') answers[2] = null
    return [{ levelId, at: d.before, answers }]
  })
}
