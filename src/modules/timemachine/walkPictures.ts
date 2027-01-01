import { useSyncExternalStore } from 'react'
import { dropFile, getFile } from './shared'

/**
 * Pictures of real walks, in the prototype's private files: walks/<walk>/<picture> is the 360 picture, walks/<walk>/s/<picture>
 * a small ordinary one for lists. Read when they are looked at, and kept for the visit.
 */
export const walkPicturePath = (walkId: string, name: string, small = false) => `walks/${walkId}/${small ? 's/' : ''}${name}`
const urls = new Map<string, string | null>()
const asked = new Map<string, Promise<string | null>>()
const subs = new Set<() => void>()
let n = 0
export const walkPicture = (walkId: string, name: string, small = false) => filePicture(walkPicturePath(walkId, name, small))
function filePicture(path: string): Promise<string | null> {
  if (!asked.has(path)) asked.set(path, getFile(path).then((b) => {
    const u = b && URL.createObjectURL(b)
    if (!u) asked.delete(path) // no answer: try again next time
    urls.set(path, u); n++; subs.forEach((f) => f())
    return u
  }))
  return asked.get(path)!
}
/** The small picture, once it is here. */
export function useSmallPicture(walkId?: string, name?: string) {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => n)
  if (!walkId || !name) return undefined
  const path = walkPicturePath(walkId, name, true)
  if (!urls.has(path)) void walkPicture(walkId, name, true)
  return urls.get(path) ?? undefined
}
/** A 360 picture kept with a mark or a ticket: a file of the app, or one in the private files. Null when it cannot be read. */
export const panoUrl = (pano: string) => (pano.startsWith('walks/') ? filePicture(pano) : Promise.resolve(pano))
export function usePano(pano?: string): string | null | undefined {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => n)
  if (!pano?.startsWith('walks/')) return pano
  if (!urls.has(pano)) void filePicture(pano)
  return urls.get(pano)
}
/** Deletes the pictures of a walk, except those that a mark or a ticket needs as evidence. */
export async function dropWalkPictures(w: { id: string; frames?: (string | undefined)[] }, keep: ReadonlySet<string>) {
  for (const f of new Set(w.frames ?? [])) if (f && !keep.has(walkPicturePath(w.id, f))) { await dropFile(walkPicturePath(w.id, f)); await dropFile(walkPicturePath(w.id, f, true)) }
}
