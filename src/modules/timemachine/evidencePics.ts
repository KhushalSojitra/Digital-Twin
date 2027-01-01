import { useMemo } from 'react'
import { useLocalPicture, walkFiles } from './localUi'
import { hotelPhoto, sampleDrawingId } from './sampleHotel'
import { atSecond, dateLook, getWalkState, pictureAt, roomSpot, useWalks, walkPath, type PathPoint, type Walk } from './walkData'
import { panoUrl, usePano, walkPicturePath } from './walkPictures'
import { flatOf, samplePano } from './workPictures'
import { WHOLE, type Sighting, type WorkItem } from './workData'

/**
 * The 360 picture behind a mark. First the one kept with the mark, then the walk it was made on. A sample mark older than the sample
 * walks gets the photo of that room on that day, so every picture of work can be turned.
 */
export interface Behind {
  pano?: string
  /** The walk, while it exists. */
  walk?: Walk
  /** Place on the drawing. */
  at?: Pick<PathPoint, 'x' | 'y' | 'heading'>
  drawingId?: string
  /** Seconds into the walk. */
  t?: number
  /** Local time the picture was taken; only the day when the walk is not known. */
  time: string
}
const isHotel = (it: WorkItem) => it.projectId === 'p-hotel' && /^h[ABS]-/.test(it.levelId)
const isSample = (it: WorkItem) => ['p-villa', 'p-hotel', 'p-hospital', 'p-river'].includes(it.projectId)

export function behind(it: WorkItem, s: Sighting, walks: Walk[] = getWalkState().walks): Behind {
  const walk = s.walkId ? walks.find((w) => w.id === s.walkId) : undefined
  const path = walk ? walkPath(walk) : [], p = s.i === undefined ? undefined : path[Math.min(s.i, path.length - 1)]
  if (walk && p) {
    const q = atSecond(p.t, walk.drawingId), frame = walk.frames?.[s.i!]
    const time = new Date(Date.parse(`${walk.at}Z`) + p.t * 1000).toISOString().slice(0, 19)
    return { walk, at: p, drawingId: walk.drawingId, t: p.t, time, pano: s.pano ?? (walk.local ? undefined : walk.real ? frame && walkPicturePath(walk.id, frame) : pictureAt(q.x, q.y, walk)) }
  }
  if (s.at) return { pano: s.pano, at: s.at, drawingId: s.at.drawingId, time: s.at.time }
  if (s.pano || !isSample(it)) return { pano: s.pano, time: s.date }
  if (!isHotel(it)) return { pano: samplePano(it.trade, s.stage), time: s.date }
  const room = s.room === WHOLE ? it.rooms.find((r) => r !== WHOLE) ?? 'Corridor' : s.room, drawingId = sampleDrawingId(it.levelId)
  return { pano: hotelPhoto(it.levelId, room, s.date), at: roomSpot(drawingId, room), drawingId, time: s.date }
}
/** The same for a screen, with the picture itself. `src` is null when it cannot be read, undefined while it is on its way. */
export function useBehind(it: WorkItem, s: Sighting) {
  const { walks } = useWalks()
  const b = useMemo(() => behind(it, s, walks), [it, s, walks])
  const local = useLocalPicture(b.walk?.local ? walkFiles(b.walk) : [], b.t ?? 0, b.walk?.frames?.[s.i ?? -1], b.walk?.local ? b.walk.id : undefined)
  const kept = usePano(b.walk?.local ? undefined : b.pano)
  return { ...b, src: b.walk?.local ? local : b.pano ? kept : null, look: b.drawingId && b.time.length > 10 ? dateLook(b.time, b.drawingId) : undefined }
}

/** An ordinary picture of a mark, for lists. */
export function sightingPicture(it: WorkItem, s: Sighting) {
  if (s.thumb) return s.thumb
  const pano = behind(it, s).pano
  return pano && !pano.startsWith('walks/') ? flatOf(pano) : ''
}
/** Every 360 picture the marks need: these stay when their walk is deleted. */
export const keptPanos = (items: WorkItem[]) => items.flatMap((i) => i.sightings.flatMap((s) => (s.pano ? [s.pano] : [])))
export { panoUrl }
