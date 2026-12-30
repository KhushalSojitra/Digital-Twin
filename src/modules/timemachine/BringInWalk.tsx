import { useState } from 'react'
import { Alert, Button, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import { Sheet } from './pageParts'
import { allPlaces, projectActions, type Project } from './projectData'
import { isShared, myId, sendFile } from './shared'
import { walkPicturePath } from './walkPictures'
import { fmtAt, fmtSec, getWalkState, walkActions, type PathPoint, type VideoFile, type Walk, type WalkDrawing } from './walkData'

/** What the processing run hands over: one zip with the drawing, the path and the pictures. */
interface Pack {
  drawing: Omit<WalkDrawing, 'src' | 'stored'> & { file: string }
  walk: Pick<Walk, 'id' | 'at' | 'start' | 'end' | 'known' | 'notes'> & { path: (PathPoint & { frame: string })[] }
  video: Pick<VideoFile, 'name' | 'serial' | 'seconds' | 'sizeMB'>
  level?: string
  facesBlurred?: boolean
}
type Files = Record<string, Uint8Array>
const picture = (b: Uint8Array, name: string) => new Blob([b as BlobPart], { type: `image/${name.endsWith('.jpg') ? 'jpeg' : name.split('.').at(-1)}` })
const dataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b) })

/** Puts a processed real walk on a site. The pictures go into the private files, only after the person says so. */
export function BringInWalk({ project, onClose }: { project: Project; onClose: () => void }) {
  const places = allPlaces(project)
  const [pack, setPack] = useState<{ p: Pack; files: Files; mb: number } | null>(null)
  const [level, setLevel] = useState(places[0]?.l.id ?? '')
  const [done, setDone] = useState<number | null>(null)
  const [problem, setProblem] = useState('')
  const open = async (f?: File) => {
    if (!f) return
    setProblem('')
    try {
      const { unzip } = await import('fflate')
      const files = await new Promise<Files>((res, rej) => { void f.arrayBuffer().then((b) => unzip(new Uint8Array(b), (e, x) => (e ? rej(e) : res(x))), rej) })
      const p = JSON.parse(new TextDecoder().decode(files['walk.json'])) as Pack
      if (!p.walk.path.length || !files[p.drawing.file] || p.walk.path.some((q) => !files[`p/${q.frame}`] || !files[`s/${q.frame}`])) throw new Error('incomplete')
      setPack({ p, files, mb: Math.round(f.size / 1e6) })
      const at = places.find(({ l }) => l.versions.some((v) => v.drawingId === p.drawing.id)) ?? places.find(({ l }) => l.id === p.level)
      if (at) setLevel(at.l.id)
    } catch { setProblem('This is not a finished walk, or the file is damaged.') }
  }
  const share = async () => {
    const { p, files } = pack!
    const names = [...new Set(p.walk.path.map((q) => q.frame))]
    setProblem(''); setDone(0)
    try {
      let next = 0, ready = 0
      await Promise.all([0, 1, 2, 3].map(async () => {
        while (next < names.length) {
          const n = names[next++]
          await sendFile(walkPicturePath(p.walk.id, n), picture(files[`p/${n}`], n))
          await sendFile(walkPicturePath(p.walk.id, n, true), picture(files[`s/${n}`], n))
          setDone(++ready / names.length)
        }
      }))
      const { file, ...d } = p.drawing, { path, ...w } = p.walk, id = `f-${w.id}`
      const isNew = !getWalkState().drawings.some((x) => x.id === d.id)
      await walkActions.bringIn({ ...d, src: await dataUrl(picture(files[file], file)) },
        { ...w, drawingId: d.id, files: [id], pins: [], status: 'review', progress: 100, real: true, by: myId() || undefined, createdAt: new Date().toISOString().slice(0, 16), base: path.map(({ frame: _, ...q }) => q), frames: path.map((q) => q.frame) },
        { ...p.video, id, at: w.at, gps: false, source: 'manual', walkId: w.id })
      if (isNew || !places.some(({ l }) => l.versions.some((v) => v.drawingId === d.id))) projectActions.addVersion(project.id, level, d.id)
      onClose()
    } catch (e) { setDone(null); setProblem(e instanceof Error ? e.message : 'The pictures could not be saved. Try again.') }
  }
  const busy = done !== null
  return (
    <Sheet open onClose={() => !busy && onClose()} title="Bring in a finished walk" sub={project.name} actions={<>
      <Button onClick={onClose} disabled={busy}>Cancel</Button>
      <Button variant="contained" disabled={!pack || !level || busy || !isShared()} onClick={() => void share()}>Share with everyone</Button>
    </>}>
      <Button component="label" variant={pack ? 'outlined' : 'contained'} startIcon={<UploadFileRoundedIcon />} disabled={busy} sx={{ alignSelf: 'start' }}>
        {pack ? 'Choose another file' : 'Choose the file (.zip)'}
        <input type="file" accept=".zip,application/zip" hidden onChange={(e) => { void open(e.target.files?.[0]); e.target.value = '' }} />
      </Button>
      {pack && <>
        <Stack spacing={0.5}>
          <Typography>{fmtAt(pack.p.walk.at)} · {fmtSec(pack.p.walk.path.at(-1)!.t)} · {pack.p.walk.path.length} pictures · {pack.mb} MB</Typography>
          <Typography variant="body2" color="textSecondary">{pack.p.drawing.name}</Typography>
        </Stack>
        <TextField select label="Floor" value={level} onChange={(e) => setLevel(e.target.value)} disabled={busy}>
          {places.map(({ b, l }) => <MenuItem key={l.id} value={l.id}>{project.buildings.length > 1 ? `${b.name} · ` : ''}{l.name}</MenuItem>)}
        </TextField>
        <Alert severity="info">Everyone who can sign in will see these pictures.{pack.p.facesBlurred ? ' Faces are blurred.' : ' Faces are not blurred.'} Deleting the walk deletes them.</Alert>
      </>}
      {!isShared() && <Alert severity="warning">Needs the shared data. Check the connection and open this again.</Alert>}
      {busy && <LinearProgress variant="determinate" value={done * 100} aria-label="Saving the pictures" />}
      {problem && <Alert severity="error">{problem}</Alert>}
    </Sheet>
  )
}
