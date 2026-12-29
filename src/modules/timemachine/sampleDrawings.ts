import type { Room, Door, WalkDrawing } from './walkData'

/**
 * Sample floor plans of Lakeview Hotel (Khushal, 29 Dec), so its sample pictures have a drawing beside them.
 * Invented plans, 25 m × 15 m like the villa's; no real hotel.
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
