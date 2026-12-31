import type { PathPoint } from './walkData'

/** One way to go from a view: its direction on the drawing (0 = up, 90 = right) and the view it leads to. */
export interface Way { heading: number; j: number }

const REACH = 1.6 // metres walked before a direction counts
const TOUCH = 0.45 // two passes this close are the same corridor
const APART = 55 // degrees between two ways; closer ones are one way, so a split shows when you stand at it, not before
const STEP = 0.2

/**
 * The ways somebody can really go from view `i`: the walked path is followed from here for a short distance, over every pass
 * that touches it. A path in the next room does not count, however near it is, because it is not reached from here.
 */
export function waysFrom(path: PathPoint[], i: number, perM: number): Way[] {
  const here = path[i]
  if (!here || path.length < 2) return []
  // Nearby path, filled in with points every 20 cm; `f` is the place along the walk (4.5 = halfway from view 4 to 5).
  const near = (x: number, y: number) => Math.hypot(x - here.x, y - here.y) / perM < REACH + 1
  const pts: { x: number; y: number; f: number }[] = [{ x: here.x, y: here.y, f: i }]
  for (let a = 0; a < path.length; a++) {
    const p = path[a], q = path[a + 1]
    if (a !== i && near(p.x, p.y)) pts.push({ x: p.x, y: p.y, f: a })
    if (!q) continue
    const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / perM / STEP)
    for (let k = 1; k < n; k++) { const x = p.x + ((q.x - p.x) * k) / n, y = p.y + ((q.y - p.y) * k) / n; if (near(x, y)) pts.push({ x, y, f: a + k / n }) }
  }
  const order = pts.map((_, k) => k).sort((a, b) => pts[a].f - pts[b].f)
  const beside = pts.map(() => [] as number[])
  order.forEach((a, k) => { const b = order[k + 1]; if (b !== undefined && Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y) / perM <= STEP * 1.5) { beside[a].push(b); beside[b].push(a) } })
  // Shortest way along the path from here to every nearby point.
  const far = pts.map(() => Infinity), from = pts.map(() => -1), done = pts.map(() => false)
  far[0] = 0
  for (;;) {
    let a = -1
    for (let k = 0; k < pts.length; k++) if (!done[k] && far[k] < Infinity && (a < 0 || far[k] < far[a])) a = k
    if (a < 0 || far[a] >= REACH) break
    done[a] = true
    for (let b = 0; b < pts.length; b++) {
      if (done[b]) continue
      const d = Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y) / perM, along = beside[a].includes(b)
      if (!along && d > TOUCH) continue
      const cost = far[a] + d + (along ? 0 : 0.05) // rather stay on the same pass
      if (cost < far[b]) { far[b] = cost; from[b] = a }
    }
  }
  // Where the reach ends, or where the walker turned round a little earlier (the end of a room).
  const last = (k: number) => far[k] > 0.7 && !pts.some((p, b) => far[b] < Infinity && far[b] > far[k] + 0.02 && Math.hypot(p.x - pts[k].x, p.y - pts[k].y) / perM < 0.6)
  const ends = pts.map((_, k) => k).filter((k) => k && far[k] < Infinity && (far[k] >= REACH || last(k)) && Math.hypot(pts[k].x - here.x, pts[k].y - here.y) / perM > 0.6)
    .map((k) => {
      const way: number[] = []
      for (let a = k; a > 0; a = from[a]) way.unshift(a)
      const first = way.find((a) => Number.isInteger(pts[a].f) && far[a] >= 0.6)
      const before = pts[way.at(-2) ?? 0].f, f = pts[k].f
      // Where this way is after a metre: ways still side by side there have not split yet.
      const metre = pts[way.find((a) => far[a] >= 0.95) ?? k]
      return { h: (Math.atan2(pts[k].x - here.x, -(pts[k].y - here.y)) * 180) / Math.PI, far: far[k], metre, on: Math.abs(f - i) <= 4, j: first !== undefined ? pts[first].f : Math.abs(f - before) < 1 ? (f > before ? Math.ceil(f) : Math.floor(f)) : Math.round(f) }
    })
    .filter((e) => e.j !== i && path[e.j])
    .sort((a, b) => Number(b.on) - Number(a.on) || a.far - b.far) // the walk itself first, then other passes
  const ways: typeof ends = []
  for (const e of ends) if (!ways.some((w) => Math.abs(turnTo(e.h, w.h)) < APART || Math.hypot(e.metre.x - w.metre.x, e.metre.y - w.metre.y) / perM < 0.65)) ways.push(e)
  return ways.map((w) => ({ heading: w.h, j: w.j }))
}

/** Degrees from the view direction to a way: 0 = straight ahead, negative = left. */
export const turnTo = (heading: number, yaw: number) => ((heading - yaw + 540) % 360 + 360) % 360 - 180
/**
 * What is shown (Khushal, 31 Dec): along a corridor only the way in front; where the path splits, every way except the one behind.
 * Looking sideways shows both ends of the corridor, and the only way out of a room is always shown.
 */
export function inFront(ways: Way[], yaw: number) {
  const turn = (w: Way) => Math.abs(turnTo(w.heading, yaw))
  const first = [...ways].sort((a, b) => turn(a) - turn(b))
  if (first.length < 2 || turn(first[0]) > 110 || (first.length === 2 && turn(first[0]) < 60)) return first.slice(0, 1)
  return first.filter((w) => turn(w) <= 110)
}
