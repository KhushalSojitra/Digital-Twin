/**
 * Local folder mode (single user, prototype): the walk videos live in a folder on this computer.
 * The browser reads it directly (File System Access API, Chrome/Edge); nothing is uploaded.
 *
 * Folder layout (the prototype creates jobs/ and reads results/):
 *   <folder>/                     videos (.mp4 equirectangular, .insv) and still photos (.jpg, .insp)
 *   <folder>/jobs/<walkId>.json   written by the prototype when you press Start processing
 *   <folder>/jobs/<walkId>-drawing.png
 *   <folder>/results/<walkId>/result.json   written by the processing run (Claude, for now)
 *   <folder>/results/<walkId>/frames/*.jpg  one 360 frame per path point
 */

type Dir = FileSystemDirectoryHandle
// File System Access API types are not in every TS lib; keep them local and loose.
type DirPicker = (o?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<Dir>
type PermHandle = Dir & { queryPermission?: (o: { mode: string }) => Promise<string>; requestPermission?: (o: { mode: string }) => Promise<string>; values?: () => AsyncIterable<FileSystemHandle> }

export const folderSupported = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window

/* ---------- remember the chosen folder (IndexedDB keeps the handle between visits) */
const DB = 'tm-local'
function idb<T>(fn: (s: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode = 'readonly'): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1)
    open.onupgradeneeded = () => open.result.createObjectStore('kv')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction('kv', mode)
      const r = fn(tx.objectStore('kv'))
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    }
  })
}
let current: Dir | null = null
/** A folder was chosen before but Chrome wants a click to allow it again. */
export let folderNeedsGrant = false
const listeners = new Set<() => void>()
export const onFolderChange = (f: () => void) => { listeners.add(f); return () => listeners.delete(f) }
const emit = () => listeners.forEach((f) => f())
export const folderName = () => current?.name ?? null

/** Ask the user to pick the folder (needs a click). */
export async function pickFolder() {
  const picker = (window as unknown as { showDirectoryPicker: DirPicker }).showDirectoryPicker
  current = await picker({ mode: 'readwrite', id: 'tm-walks' })
  await idb((s) => s.put(current, 'folder'), 'readwrite')
  emit()
  return current
}

/** Restore the folder chosen last time. Returns null until the user re-grants access (needs a click). */
export async function restoreFolder(ask = false) {
  if (current) return current
  try {
    const h = (await idb((s) => s.get('folder'))) as PermHandle | undefined
    if (!h) return null
    let p = (await h.queryPermission?.({ mode: 'readwrite' })) ?? 'granted'
    if (p !== 'granted' && ask) p = (await h.requestPermission?.({ mode: 'readwrite' })) ?? 'denied'
    if (p !== 'granted') { folderNeedsGrant = true; return null }
    folderNeedsGrant = false
    current = h
    emit()
    return h
  } catch {
    return null
  }
}

/* ---------- list videos and photos */
export interface LocalItem { name: string; kind: 'video' | 'photo'; size: number; lastModified: number; at: string | null; seconds?: number; playable: boolean }
const VIDEO = /\.(mp4|mov|insv)$/i
const PHOTO = /\.(jpe?g|insp)$/i
/** Date-time from Insta360 names (VID_/IMG_YYYYMMDD_HHMMSS…), else the file's modified time. */
export function stampFromName(name: string, lastModified?: number) {
  const m = name.match(/(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/)
  if (m && Number(m[1]) >= 2020) return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`
  return lastModified ? new Date(lastModified - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19) : null
}
function duration(file: File) {
  return new Promise<number | undefined>((resolve) => {
    const v = document.createElement('video')
    const url = URL.createObjectURL(file)
    const done = (d?: number) => { URL.revokeObjectURL(url); resolve(d) }
    v.preload = 'metadata'
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? v.duration : undefined)
    v.onerror = () => done(undefined)
    setTimeout(() => done(undefined), 8000)
    v.src = url
  })
}
export async function scanFolder(dir: Dir = current!): Promise<LocalItem[]> {
  const out: LocalItem[] = []
  for await (const h of (dir as PermHandle).values!()) {
    if (h.kind !== 'file') continue
    const kind = VIDEO.test(h.name) ? 'video' : PHOTO.test(h.name) ? 'photo' : null
    if (!kind) continue
    const f = await (h as FileSystemFileHandle).getFile()
    const playable = kind === 'video' && /\.(mp4|mov)$/i.test(h.name)
    out.push({ name: h.name, kind, size: f.size, lastModified: f.lastModified, at: stampFromName(h.name, f.lastModified), seconds: playable ? await duration(f) : undefined, playable: playable || (kind === 'photo' && /\.jpe?g$/i.test(h.name)) })
  }
  return out.sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
}

/* ---------- files picked one by one (no folder): read locally, never uploaded.
 * Chrome/Edge: the file handles are remembered (IndexedDB), so after a refresh one click reconnects them. */
const picked = new Map<string, File>()
export function registerFiles(files: File[]) { for (const f of files) picked.set(f.name, f); emit() }
type FileHandle = FileSystemFileHandle & { queryPermission?: (o: { mode: string }) => Promise<string>; requestPermission?: (o: { mode: string }) => Promise<string> }
type FilePicker = (o?: { multiple?: boolean; id?: string; types?: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileHandle[]>
export const filePickerSupported = () => typeof window !== 'undefined' && 'showOpenFilePicker' in window
/** Pick videos / photos with Chrome's file picker and remember them. */
export async function pickFiles(): Promise<File[]> {
  const pick = (window as unknown as { showOpenFilePicker: FilePicker }).showOpenFilePicker
  const hs = await pick({ multiple: true, id: 'tm-videos', types: [{ description: '360 videos and photos', accept: { 'video/*': ['.mp4', '.mov', '.insv'], 'image/jpeg': ['.jpg', '.jpeg', '.insp'] } }] })
  const old = ((await idb((st) => st.get('files'))) as FileHandle[] | undefined) ?? []
  const keep = old.filter((o) => !hs.some((h) => h.name === o.name))
  await idb((st) => st.put([...keep, ...hs], 'files'), 'readwrite')
  const files = await Promise.all(hs.map((h) => h.getFile()))
  registerFiles(files)
  return files
}
/** Files remembered from earlier visits that need a click to be read again. */
export async function rememberedFiles(ask = false): Promise<{ ready: number; waiting: number }> {
  let ready = 0, waiting = 0
  try {
    const hs = ((await idb((st) => st.get('files'))) as FileHandle[] | undefined) ?? []
    for (const h of hs) {
      if (picked.has(h.name)) { ready++; continue }
      let p = (await h.queryPermission?.({ mode: 'read' })) ?? 'granted'
      if (p !== 'granted' && ask) p = (await h.requestPermission?.({ mode: 'read' })) ?? 'denied'
      if (p === 'granted') { try { picked.set(h.name, await h.getFile()); ready++ } catch { /* moved or deleted */ } } else waiting++
    }
  } catch { /* no IndexedDB */ }
  if (ready) emit()
  return { ready, waiting }
}
export const hasLocalFile = (name: string) => picked.has(name)
export function mediaDuration(file: File) { return duration(file) }

/* ---------- files, frames */
const urlCache = new Map<string, string>()
async function sub(dir: Dir, parts: string[], create = false) {
  let d = dir
  for (const p of parts) d = await d.getDirectoryHandle(p, { create })
  return d
}
export async function fileUrl(path: string) {
  if (urlCache.has(path)) return urlCache.get(path)!
  const p = picked.get(path)
  if (p) { const u = URL.createObjectURL(p); urlCache.set(path, u); return u }
  if (!current) return null
  try {
    const parts = path.split('/')
    const d = await sub(current, parts.slice(0, -1))
    const f = await (await d.getFileHandle(parts.at(-1)!)).getFile()
    const u = URL.createObjectURL(f)
    urlCache.set(path, u)
    return u
  } catch {
    return null
  }
}
/** One frame of a local equirectangular MP4 at t seconds, as a JPEG data URL (for marking known points / calibration). */
const frameCache = new Map<string, string>()
export async function videoFrame(name: string, t: number) {
  const key = `${name}@${Math.round(t)}`
  if (frameCache.has(key)) return frameCache.get(key)!
  const src = await fileUrl(name)
  if (!src) return null
  return new Promise<string | null>((resolve) => {
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'auto'
    v.src = src
    const fail = () => resolve(null)
    v.onerror = fail
    v.onloadedmetadata = () => { v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.05)) }
    v.onseeked = () => {
      if (!v.videoWidth) return fail()
      const w = Math.min(4096, v.videoWidth)
      const c = document.createElement('canvas')
      c.width = w
      c.height = Math.round((w * v.videoHeight) / v.videoWidth)
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
      const url = c.toDataURL('image/jpeg', 0.85)
      frameCache.set(key, url)
      resolve(url)
    }
    setTimeout(fail, 12000)
  })
}

/* ---------- jobs and results */
export interface JobFile {
  walkId: string
  createdAt: string
  drawing: { name: string; file: string; unitsPerMetre: number | null; width: number; height: number }
  videos: { name: string; at: string | null; seconds: number; camera: string }[]
  photos: { name: string; at: string | null }[]
  start?: { t: number; x: number; y: number; heading?: number }
  end?: { t: number; x: number; y: number }
  known: { t: number; x: number; y: number }[]
  calibration?: { video: { t: number; X: number; Y: number; Z: number }[]; drawing: { x: number; y: number }[]; metres: number }
}
export interface ResultFile {
  walkId: string
  /** Path in drawing coordinates (same 1000×600 frame as the drawing the job carried). */
  path: { t: number; x: number; y: number; heading: number; conf: number; frame?: string }[]
  photos?: { name: string; t: number; x: number; y: number }[]
  notes?: string
}
async function writeText(dir: Dir, name: string, text: string | Blob) {
  const fh = await dir.getFileHandle(name, { create: true })
  const w = await (fh as FileSystemFileHandle & { createWritable: () => Promise<{ write: (d: string | Blob) => Promise<void>; close: () => Promise<void> }> }).createWritable()
  await w.write(text)
  await w.close()
}
export async function writeJob(job: JobFile, drawingDataUrl?: string) {
  if (!current) throw new Error('No folder chosen')
  const jobs = await sub(current, ['jobs'], true)
  if (drawingDataUrl) await writeText(jobs, job.drawing.file.split('/').pop()!, await (await fetch(drawingDataUrl)).blob())
  await writeText(jobs, `${job.walkId}.json`, JSON.stringify(job, null, 2))
}
export async function readResult(walkId: string): Promise<ResultFile | null> {
  if (!current) return null
  try {
    const d = await sub(current, ['results', walkId])
    const f = await (await d.getFileHandle('result.json')).getFile()
    return JSON.parse(await f.text()) as ResultFile
  } catch {
    return null
  }
}
