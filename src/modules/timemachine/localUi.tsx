import { useEffect, useState, useSyncExternalStore } from 'react'
import { TOKENS } from '../../theme/graphite'
import { Menu, MenuItem, ListItemIcon, ListItemText, Badge } from '@mui/material'
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined'
import FolderOffOutlinedIcon from '@mui/icons-material/FolderOffOutlined'
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded'
import DriveFileMoveOutlinedIcon from '@mui/icons-material/DriveFileMoveOutlined'
import { IconBtn } from './tmWizard'
import { fileUrl, filePickerSupported, folderName, folderNeedsGrant, hasLocalFile, pickFiles, rememberedFiles, mediaDuration, registerFiles, stampFromName, folderSupported, onFolderChange, pickFolder, readResult, restoreFolder, scanFolder, videoFrame, writeJob, type JobFile, type LocalItem } from './localFolder'
import { walkPicture } from './walkPictures'
import { getWalkState, walkActions, type StillPhoto, type VideoFile, type Walk } from './walkData'

/* ---------- folder state shared by every screen */
let photos: LocalItem[] = []
let scanning = false
let restored = false
const subs = new Set<() => void>()
let waiting = 0
let snap = { name: null as string | null, photos, scanning, waiting, needGrant: false }
const bump = () => { snap = { name: folderName(), photos, scanning, waiting, needGrant: folderNeedsGrant }; subs.forEach((f) => f()) }
onFolderChange(bump)

export async function rescan() {
  if (!folderName()) return
  scanning = true
  bump()
  try {
    const items = await scanFolder()
    walkActions.syncLocal(items.filter((i) => i.kind === 'video'))
    photos = items.filter((i) => i.kind === 'photo')
  } finally {
    scanning = false
    bump()
  }
  await checkResults()
}

/** Looks for results/<id>/result.json of every local walk still processing (or reprocessed). */
export async function checkResults() {
  for (const w of getWalkState().walks.filter((x) => x.local && x.status === 'processing')) {
    const r = await readResult(w.id)
    if (r && r.path?.length) walkActions.applyResult(w.id, r)
  }
}

export function useLocalFolder() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => snap)
  useEffect(() => {
    if (restored) return
    restored = true
    void restoreFolder().then((h) => (h ? rescan() : bump()))
    void rememberedFiles().then((r) => { waiting = r.waiting; bump() })
  }, [])
  // While a local walk is processing, look for its result every 5 s.
  const pending = getWalkState().walks.some((w) => w.local && w.status === 'processing')
  useEffect(() => {
    if (!s.name || !pending) return
    const id = window.setInterval(() => void checkResults(), 5000)
    return () => window.clearInterval(id)
  }, [s.name, pending])
  return s
}

/** Toolbar button: choose / re-open / rescan the local folder. */
export function LocalFolderButton({ onlyWhenNeeded }: { onlyWhenNeeded?: boolean } = {}) {
  const s = useLocalFolder()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  // Viewer: show it only when a real video must be reconnected after a refresh (prototype only).
  if (onlyWhenNeeded && !(s.waiting > 0 || s.needGrant)) return null
  if (!folderSupported()) return <IconBtn label="Local folder needs Chrome or Edge on a computer" disabled><FolderOffOutlinedIcon /></IconBtn>
  const choose = async () => { setAnchor(null); try { await pickFolder(); await rescan() } catch { /* cancelled */ } }
  // After a refresh Chrome asks once more before reading the folder / picked videos again.
  if (s.waiting > 0 || (s.needGrant && !s.name)) {
    return (
      <IconBtn label="Reconnect your videos (Chrome asks once after a refresh)" active color={TOKENS.status.warning} onClick={async () => {
        const h = await restoreFolder(true); if (h) await rescan()
        const r = await rememberedFiles(true); waiting = r.waiting; bump()
      }}>
        <Badge variant="dot" color="warning"><FolderOpenOutlinedIcon /></Badge>
      </IconBtn>
    )
  }
  if (!s.name) {
    return (
      <IconBtn label="Choose your walks folder (videos, photos; this computer only)" onClick={async () => { const h = await restoreFolder(true); if (h) await rescan(); else await choose() }}>
        <FolderOpenOutlinedIcon />
      </IconBtn>
    )
  }
  return (
    <>
      <IconBtn label={`Folder: ${s.name}${s.scanning ? ' (reading…)' : ''}`} active onClick={(e) => setAnchor(e.currentTarget)}>
        <Badge variant="dot" color="success" invisible={s.scanning}><FolderOpenOutlinedIcon /></Badge>
      </IconBtn>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem disabled sx={{ opacity: '1 !important', fontWeight: TOKENS.weight.medium }}>{s.name} · {getWalkState().files.filter((f) => f.local).length} videos · {s.photos.length} photos</MenuItem>
        <MenuItem onClick={() => { setAnchor(null); void rescan() }}><ListItemIcon><RefreshRoundedIcon fontSize="small" /></ListItemIcon><ListItemText>Read the folder again (new videos, results)</ListItemText></MenuItem>
        <MenuItem onClick={() => void choose()}><ListItemIcon><DriveFileMoveOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText>Choose another folder</ListItemText></MenuItem>
      </Menu>
    </>
  )
}

/** Videos / photos picked one by one: read from this computer, nothing is uploaded. Returns the new video ids. */
export async function addLocalFiles(files: File[]) {
  registerFiles(files)
  const vids = files.filter((f) => /\.(mp4|mov|insv)$/i.test(f.name))
  const items = await Promise.all(vids.map(async (f) => ({ name: f.name, size: f.size, at: stampFromName(f.name, f.lastModified), seconds: /\.(mp4|mov)$/i.test(f.name) ? await mediaDuration(f) : undefined })))
  const pics = files.filter((f) => /\.(jpe?g|insp)$/i.test(f.name)).map((f) => ({ name: f.name, kind: 'photo' as const, size: f.size, lastModified: f.lastModified, at: stampFromName(f.name, f.lastModified), playable: /\.jpe?g$/i.test(f.name) }))
  photos = [...photos.filter((p) => !pics.some((q) => q.name === p.name)), ...pics]
  bump()
  return walkActions.addLocalFiles(items)
}

/** New walk › Videos: pick videos/photos (Chrome remembers them; other browsers use the plain file input). */
export async function pickLocalVideos(fallback: () => void) {
  if (!filePickerSupported()) { fallback(); return [] as string[] }
  try { return await addLocalFiles(await pickFiles()) } catch { return [] as string[] }
}

/** No folder: save the job as a download (put it in <your folder>/jobs/). */
function download(name: string, data: string | Blob) {
  const a = document.createElement('a')
  a.href = typeof data === 'string' ? URL.createObjectURL(new Blob([data], { type: 'application/json' })) : URL.createObjectURL(data)
  a.download = name
  a.click()
}

/** No folder: load results/<walk>/result.json picked by the user. */
export function loadResultFile(walkId: string) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const f = input.files?.[0]
    if (!f) return
    try { const r = JSON.parse(await f.text()); if (r?.path?.length) walkActions.applyResult(walkId, r) } catch { /* not a result file */ }
  }
  input.click()
}
export const canPoll = () => !!folderName()
/** Load a newer result for a walk already processed (folder: read it; otherwise pick the file). */
export async function reloadResult(walkId: string) {
  if (folderName()) { const r = await readResult(walkId); if (r?.path?.length) { walkActions.applyResult(walkId, r); return } }
  loadResultFile(walkId)
}

/* ---------- jobs */
const secs = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 1000

/** Photos taken during the walk: from the first video's start to the last video's end (+2 min). */
function photosFor(files: VideoFile[], walkAt: string): StillPhoto[] {
  const timed = files.filter((f) => f.at)
  if (!timed.length) return []
  const end = Math.max(...timed.map((f) => new Date(f.at!).getTime() + f.seconds * 1000)) + 120000
  return photos
    .filter((p) => p.at && new Date(p.at).getTime() >= new Date(walkAt).getTime() - 30000 && new Date(p.at).getTime() <= end)
    .map((p, i) => ({ id: `${p.name}-${i}`, name: p.name, t: Math.max(0, Math.round(secs(walkAt, p.at!))) }))
}

/** Writes jobs/<walkId>.json (and the drawing image) into the folder. Returns an error text or null. */
export async function submitLocalJob(walkId: string): Promise<string | null> {
  const s = getWalkState()
  const w = s.walks.find((x) => x.id === walkId)
  if (!w?.local) return null
  const d = s.drawings.find((x) => x.id === w.drawingId)
  const files = s.files.filter((f) => w.files.includes(f.id)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
  const ph = photosFor(files, w.at)
  walkActions.setPhotos(w.id, ph)
  const drawingFile = `jobs/${w.id}-drawing.${d?.src?.startsWith('data:image/png') ? 'png' : 'jpg'}`
  const job: JobFile = {
    walkId: w.id,
    createdAt: new Date().toISOString(),
    drawing: { name: d?.name ?? '', file: d?.src?.startsWith('data:') ? drawingFile : '(sample drawing)', unitsPerMetre: d?.src ? null : 40, width: 1000, height: 600 },
    videos: files.map((f) => ({ name: f.name, at: f.at, seconds: f.seconds, camera: f.serial })),
    photos: ph.map((p) => ({ name: p.name, at: photos.find((x) => x.name === p.name)?.at ?? null })),
    start: w.start, end: w.end,
    known: [...(w.known ?? []), ...w.pins],
    calibration: w.calib ? { video: w.calib.video, drawing: w.calib.drawing, metres: w.calib.metres } : undefined,
  }
  if (!folderName()) {
    download(`${w.id}.json`, JSON.stringify(job, null, 2))
    if (d?.src?.startsWith('data:')) download(drawingFile.split('/').pop()!, await (await fetch(d.src)).blob())
    return 'saved-as-download'
  }
  try {
    await writeJob(job, d?.src?.startsWith('data:') ? d.src : undefined)
    return null
  } catch (e) {
    return e instanceof Error ? e.message : 'Could not write the job file'
  }
}

/* ---------- pictures from the real files */
/** Which video and second a walk-time falls in (videos joined in time order). */
function locate(files: VideoFile[], t: number) {
  let left = t
  for (const f of files) {
    if (left <= f.seconds || f === files.at(-1)) return { name: f.name, t: Math.max(0, Math.min(left, f.seconds)) }
    left -= f.seconds
  }
  return null
}

/** A 360 picture for walk-time t: the result's frame if there is one, else a frame read from the MP4. Null while loading / for demo files. */
export const LOCAL_FAIL = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><rect width="2048" height="1024" fill="#111"/><text x="1024" y="470" fill="#fff" font-family="sans-serif" font-size="44" text-anchor="middle">This video cannot be shown in the browser</text><text x="1024" y="540" fill="#bbb" font-family="sans-serif" font-size="32" text-anchor="middle">5.7K H.264 is too large for Chrome. Pick the _preview.mp4 copy instead.</text></svg>')
export const LOCAL_WAIT = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><rect width="2048" height="1024" fill="#111"/><text x="1024" y="512" fill="#bbb" font-family="sans-serif" font-size="40" text-anchor="middle">Reading frame from your video…</text></svg>')
const LOCAL_WAIT_SHARED = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><rect width="2048" height="1024" fill="#111"/><text x="1024" y="512" fill="#bbb" font-family="sans-serif" font-size="40" text-anchor="middle">Opening the picture…</text></svg>')
const NO_PICTURE = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><rect width="2048" height="1024" fill="#111"/><text x="1024" y="512" fill="#bbb" font-family="sans-serif" font-size="40" text-anchor="middle">This picture could not be opened. Check the connection.</text></svg>')
export const LOCAL_REPICK = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><rect width="2048" height="1024" fill="#111"/><text x="1024" y="490" fill="#fff" font-family="sans-serif" font-size="42" text-anchor="middle">Click the orange folder icon to reconnect the video</text><text x="1024" y="550" fill="#bbb" font-family="sans-serif" font-size="30" text-anchor="middle">Chrome asks once after a refresh. If there is no orange icon, pick the video again in New walk › Videos</text></svg>')

/** A 360 picture for walk-time t from the real files: result frame, else a frame read from the MP4.
 *  Null only for demo files. Never falls back to the sample pictures for real videos. */
export function useLocalPicture(files: VideoFile[], t: number, frame?: string, walkId?: string) {
  const [src, setSrc] = useState<string | null>(null)
  const shared = walkId ? getWalkState().walks.find((w) => w.id === walkId && w.real) : undefined
  const near = shared?.frames
  useEffect(() => {
    if (!shared || !frame) return
    let live = true
    // The picture before stays until the next one is here. While someone slides quickly, only the place where they stop is fetched.
    const h = window.setTimeout(() => void walkPicture(shared.id, frame).then((u) => {
      if (!live) return
      setSrc(u ?? NO_PICTURE)
      const i = near?.indexOf(frame) ?? -1
      for (const d of [1, 2, 3, -1]) { const f = near?.[i + d]; if (f) void walkPicture(shared.id, f) }
    }), 60)
    return () => { live = false; window.clearTimeout(h) }
  }, [shared?.id, frame]) // eslint-disable-line react-hooks/exhaustive-deps
  const fs = useLocalFolder() // re-render when the folder / remembered files reconnect
  const local = files.length > 0 && files.every((f) => f.local)
  void fs
  const reachable = !!folderName() || files.some((f) => hasLocalFile(f.name))
  const key = local && reachable ? `${walkId ?? ''}|${frame ?? ''}|${files.map((f) => f.id).join(',')}|${Math.round(t)}` : ''
  useEffect(() => {
    if (!key) { if (!shared) setSrc(null); return }
    let live = true
    const timer = window.setTimeout(async () => {
      let u: string | null = null
      if (frame && walkId) u = await fileUrl(`results/${walkId}/frames/${frame}`)
      if (!u) { const at = locate(files.filter((f) => /\.(mp4|mov)$/i.test(f.name)), t); if (at) u = await videoFrame(at.name, at.t) }
      if (live) setSrc(u ?? LOCAL_FAIL)
    }, 120)
    return () => { live = false; window.clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  if (shared) return src ?? LOCAL_WAIT_SHARED
  if (!local) return null
  if (!reachable) return LOCAL_REPICK
  return src ?? LOCAL_WAIT
}

export const walkFiles = (w: Walk | undefined) => (w ? getWalkState().files.filter((f) => w.files.includes(f.id)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '')) : [])
