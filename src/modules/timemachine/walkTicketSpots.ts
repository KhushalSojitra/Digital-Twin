import type { Ticket, WalkRef } from '../../data/tickets'
import { camYaw, getWalkState, isReal, walkPath, type PathPoint, type Walk } from './walkData'

/** Direction of a ticket on the drawing itself: a local recording turns with the walker, so its raw angle means little elsewhere. */
export function worldYaw(r: WalkRef) {
  const w = getWalkState().walks.find((x) => x.id === r.walkId)
  return w ? camYaw(w, walkPath(w)[r.i], r.yaw) : r.yaw
}
export const yawIn = (walk: Walk, at: PathPoint, world: number) => (((isReal(walk) ? world - at.heading + 180 : world) + 540) % 360) - 180

/** Where to stand and look in a walk to see the place of a ticket. */
export function lookAt(t: Ticket, walk: Walk, path: PathPoint[]) {
  if (!t.walk || !path.length) return null
  const far = (q: PathPoint) => Math.hypot(q.x - t.walk!.x, q.y - t.walk!.y)
  const i = t.walk.walkId === walk.id && path[t.walk.i] ? t.walk.i : path.reduce((b, q, n) => (far(q) < far(path[b]) ? n : b), 0)
  return { i, yaw: yawIn(walk, path[i], worldYaw(t.walk)), pitch: t.walk.pitch }
}

/** Tickets are shown in the picture from the spot where they were raised, up to this far away. Further off, the direction would be wrong. */
export const SAME_SPOT_M = 1
