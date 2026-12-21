import { useEffect, useState, useSyncExternalStore } from 'react'
import { Menu, MenuItem, ListItemIcon, ListItemText, Badge } from '@mui/material'
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined'
import FolderOffOutlinedIcon from '@mui/icons-material/FolderOffOutlined'
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded'
import DriveFileMoveOutlinedIcon from '@mui/icons-material/DriveFileMoveOutlined'
import { IconBtn } from './tmWizard'
import { fileUrl, folderName, folderSupported, onFolderChange, pickFolder, readResult, restoreFolder, scanFolder, videoFrame, writeJob, type JobFile, type LocalItem } from './localFolder'
import { getWalkState, walkActions, type StillPhoto, type VideoFile, type Walk } from './walkData'

/* ---------- folder state shared by every screen */
let photos: LocalItem[] = []
let scanning = false
let restored = false
const subs = new Set<() => void>()
let snap = { name: null as string | null, photos, scanning }
const bump = () => { snap = { name: folderName(), photos, scanning }; subs.forEach((f) => f()) }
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
    void restoreFolder().then((h) => h && rescan())
  }, [])
  // While a local walk is processing, look for its result every 5 s.
  const waiting = getWalkState().walks.some((w) => w.local && w.status === 'processing')
  useEffect(() => {
    if (!s.name || !waiting) return
    const id = window.setInterval(() => void checkResults(), 5000)
    return () => window.clearInterval(id)
  }, [s.name, waiting])
  return s
}

/** Toolbar button: choose / re-open / rescan the local folder. */
export function LocalFolderButton() {
  const s = useLocalFolder()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  if (!folderSupported()) return <IconBtn label="Local folder needs Chrome or Edge on a computer" disabled><FolderOffOutlinedIcon /></IconBtn>
  const choose = async () => { setAnchor(null); try { await pickFolder(); await rescan() } catch { /* cancelled */ } }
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
        <MenuItem disabled sx={{ opacity: '1 !important', fontWeight: 600 }}>{s.name} · {getWalkState().files.filter((f) => f.local).length} videos · {s.photos.length} photos</MenuItem>
        <MenuItem onClick={() => { setAnchor(null); void rescan() }}><ListItemIcon><RefreshRoundedIcon fontSize="small" /></ListItemIcon><ListItemText>Read the folder again (new videos, results)</ListItemText></MenuItem>
        <MenuItem onClick={() => void choose()}><ListItemIcon><DriveFileMoveOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText>Choose another folder</ListItemText></MenuItem>
      </Menu>
    </>
  )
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
  if (!folderName()) return 'Choose the walks folder first'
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
export function useLocalPicture(files: VideoFile[], t: number, frame?: string, walkId?: string) {
  const [src, setSrc] = useState<string | null>(null)
  const local = files.length > 0 && files.every((f) => f.local)
  const key = local ? `${walkId ?? ''}|${frame ?? ''}|${files.map((f) => f.id).join(',')}|${Math.round(t)}` : ''
  useEffect(() => {
    if (!key) { setSrc(null); return }
    let live = true
    const timer = window.setTimeout(async () => {
      let u: string | null = null
      if (frame && walkId) u = await fileUrl(`results/${walkId}/frames/${frame}`)
      if (!u) { const at = locate(files.filter((f) => /\.(mp4|mov)$/i.test(f.name)), t); if (at) u = await videoFrame(at.name, at.t) }
      if (live && u) setSrc(u)
    }, 120)
    return () => { live = false; window.clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return local ? src : null
}

export const walkFiles = (w: Walk | undefined) => (w ? getWalkState().files.filter((f) => w.files.includes(f.id)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? '')) : [])
