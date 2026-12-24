import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Autocomplete, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import ContentCutRoundedIcon from '@mui/icons-material/ContentCutRounded'
import CropFreeRoundedIcon from '@mui/icons-material/CropFreeRounded'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import { TOKENS, readable } from '../../theme/graphite'
import InfoTip from '../tickets/InfoTip'
import { IconBtn } from './tmWizard'
import { baseName, DRAWING_TYPES, readDrawings, sheetPicture, sheetsOf, type PageRead, type Sheet } from './drawingFiles'
import { levelKey } from './levelNames'
import { allPlaces, currentVersion, floorsOf, getProjects, placesDown, projectActions, PATH, SHEET_KINDS, type Project, type SheetKind } from './projectData'
import { walkActions } from './walkData'

/* ---------- one importer, opened from anywhere */
interface Request { projectId: string; files: File[]; buildingId?: string; levelId?: string; n: number }
let request: Request | null = null
let count = 0
const subs = new Set<() => void>()
const put = (r: Request | null) => { request = r; subs.forEach((f) => f()) }
export const importDrawings = (r: Omit<Request, 'n'>) => { if (r.files.length) put({ ...r, n: ++count }) }

export function ImportHost({ p }: { p: Project }) {
  const r = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => request)
  return r?.projectId === p.id ? <ImportDialog key={r.n} p={p} req={r} onClose={() => put(null)} /> : null
}

/** Button and hidden input for picking several drawings at once. */
export function DrawingFiles({ files, onFiles, label = 'Drawings' }: { files: File[]; onFiles: (f: File[]) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => ref.current?.click()}>{label}</Button>
      {files.map((f, i) => <Chip key={`${f.name}${i}`} size="small" label={f.name} onDelete={() => onFiles(files.filter((_, k) => k !== i))} sx={{ maxWidth: 220 }} />)}
      {!files.length && <Typography variant="caption" color="textSecondary">Optional. PDF, PNG or JPG, several at once.</Typography>}
      <input ref={ref} hidden multiple type="file" accept={DRAWING_TYPES} aria-label={label} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; onFiles([...files, ...f]) }} />
    </Stack>
  )
}

/* ---------- the dialog */
/** A level to put the sheet on: one that exists, or one to be made. */
interface Target { id?: string; name: string; buildingId: string; /** Path below the floor, when it is a section of one. */ section?: string; floorId?: string }
interface Choice { skip?: boolean; targets?: Target[]; kind?: SheetKind }
const same = (a: Target, b: Target) => a.buildingId === b.buildingId && (a.id && b.id ? a.id === b.id : !a.section && !b.section && levelKey(a.name) === levelKey(b.name))

function ImportDialog({ p, req, onClose }: { p: Project; req: Request; onClose: () => void }) {
  const [pages, setPages] = useState<PageRead[]>([])
  const [text, setText] = useState('Reading')
  const [bad, setBad] = useState<string[]>([])
  const [choice, setChoice] = useState<Record<string, Choice>>({})
  const [buildingId, setBuildingId] = useState(req.buildingId ?? p.buildings.find((b) => b.levels.some((l) => l.id === req.levelId))?.id ?? p.buildings[0]?.id ?? '')
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const more = useRef<HTMLInputElement>(null)
  const alive = useRef(0)

  // Opened from one level: the drawings belong to that level, so there is no level to choose.
  const fixed = allPlaces(p).map(({ b, l, section, floor }): Target => ({ id: l.id, name: l.name, buildingId: b.id, section, floorId: floor.id })).find((t) => t.id === req.levelId)
  const fixedFloor = fixed?.name.split(PATH)[0] ?? ''
  // Two plans on one page would become two versions of the same floor, so the page stays whole unless one of its plans names this level.
  const arrange = (x: PageRead): PageRead => (fixed && x.split && !x.parts.some((y) => y.levels.some((n) => levelKey(n) === levelKey(fixedFloor))) ? { ...x, split: false } : x)
  const read = async (files: File[]) => {
    const run = alive.current
    const failed = await readDrawings(files, (x) => setPages((all) => (all.some((y) => y.key === x.key) ? all : [...all, arrange(x)])), setText, () => alive.current !== run)
    if (alive.current === run) { setText(''); setBad((b) => [...b, ...failed]) }
  }
  useEffect(() => { void read(req.files); return () => { alive.current++ } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const options: Target[] = placesDown(p).map(({ b, l, section, floor }) => ({ id: l.id, name: l.name, buildingId: b.id, section, floorId: floor.id }))
  const sheets = pages.flatMap(sheetsOf)
  const rows = useMemo(() => {
    const taken: { t: Target; kind: SheetKind }[] = []
    // A whole set dropped on one level: when some sheets name this level, the sheets that name another one start unticked.
    const named = !!fixed && sheets.some((x) => x.levels.some((n) => levelKey(n) === levelKey(fixedFloor)))
    return sheets.map((s) => {
      const c = choice[s.key] ?? {}
      const kind = c.kind ?? s.kind
      const other = !!fixed && s.levels.length > 0 && !s.levels.some((n) => levelKey(n) === levelKey(fixedFloor))
      const skip = c.skip ?? (!s.plan || (named && other))
      const home = p.buildings.find((b) => p.buildings.length > 1 && `${s.title ?? ''} ${s.file.name}`.toLowerCase().includes(b.name.toLowerCase()))?.id ?? buildingId
      const words = ` ${`${s.title ?? ''} ${s.file.name}`.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `
      const said = (o: Target) => o.section!.split(PATH).filter((n) => words.includes(` ${n.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `)).length
      // The floor from the title; then its section, when the title or file name also says that.
      const read = s.levels.map((name): Target => {
        const f = options.find((o) => o.buildingId === home && !o.section && levelKey(o.name) === levelKey(name))
        if (!f) return { name, buildingId: home }
        const best = options.filter((o) => o.section && o.floorId === f.id).map((o) => ({ o, n: said(o), deep: o.section!.split(PATH).length })).filter((x) => x.n === x.deep).sort((a, b) => b.deep - a.deep)
        return best.length && (best.length === 1 || best[0].deep > best[1].deep) ? best[0].o : f
      })
      let auto = read, clash = false
      if (fixed) auto = [fixed]
      else if (!c.targets) { auto = read.filter((t) => !taken.some((x) => x.kind === kind && same(x.t, t))); clash = auto.length < read.length }
      const targets = c.targets ?? auto
      // The number this drawing will get on its level, counting the ones added above it in this list.
      const one = targets.length === 1 ? targets[0] : undefined
      const level = one?.id ? p.buildings.flatMap((b) => b.levels).find((l) => l.id === one.id) : undefined
      const version = one ? (level ? currentVersion(level, kind)?.version ?? 0 : 0) + taken.filter((x) => x.kind === kind && same(x.t, one)).length + 1 : 0
      if (!skip) taken.push(...targets.map((t) => ({ t, kind })))
      return { s, kind, skip, targets, clash, read, other, version }
    })
  }, [sheets, choice, buildingId, p]) // eslint-disable-line react-hooks/exhaustive-deps
  const on = rows.filter((r) => !r.skip)
  const loose = on.filter((r) => !r.targets.length).length
  const fresh = new Set(on.flatMap((r) => r.targets.filter((t) => !t.id).map((t) => `${t.buildingId}|${levelKey(t.name)}`))).size
  const set = (k: string, c: Choice) => setChoice((all) => ({ ...all, [k]: { ...all[k], ...c } }))
  const bName = (id: string) => p.buildings.find((b) => b.id === id)?.name ?? ''

  const save = async () => {
    setError('')
    let done = 0
    const saved: string[] = []
    try {
      for (const r of on) {
        setSaving(`Saving ${++done} of ${on.length}`)
        const src = await sheetPicture(r.s)
        const name = r.s.title ?? (r.s.page > 1 ? `${baseName(r.s.file)}, page ${r.s.page}` : baseName(r.s.file))
        // One drawing for several levels becomes one copy per level, so a walk on Floor 3 never shows on Floor 4.
        for (const t of r.targets.length ? r.targets : [null]) {
          const id = await walkActions.saveDrawing(name, src)
          if (!t) projectActions.addUnassigned(p.id, id)
          else {
            const now = getProjects().find((x) => x.id === p.id)?.buildings.find((b) => b.id === t.buildingId)
            const level = t.id ?? now?.levels.find((l) => !l.in && levelKey(l.name) === levelKey(t.name))?.id ?? projectActions.addLevel(p.id, t.buildingId, t.name)
            projectActions.addVersion(p.id, level, id, r.kind)
          }
        }
        saved.push(r.s.key)
      }
      onClose()
    } catch {
      saved.forEach((k) => set(k, { skip: true }))
      setSaving('')
      setError(`Saved ${saved.length} of ${on.length}. The rest could not be saved: the browser may be out of space.`)
    }
  }
  const busy = !!text || !!saving
  return (
    <Dialog open onClose={() => !saving && onClose()} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography variant="h6" sx={{ flex: 1 }}>Add drawings to {fixed ? fixed.name : p.name}{fixed && <Typography component="span" variant="body2" color="textSecondary" sx={{ ml: 1.5 }}>{[p.name, p.buildings.length > 1 && bName(fixed.buildingId)].filter(Boolean).join(' · ')}</Typography>}</Typography>
        <InfoTip label="About: adding drawings">Each PDF page becomes a drawing. When a page holds several floor plans, it is cut into one drawing per plan. {fixed ? `Everything here goes to ${fixed.name}. A second drawing of the same type becomes its next version; the older one is kept.` : 'Levels are read from the title on the drawing, or from the file name. Scanned drawings have no readable title, so choose the level yourself.'} Everything is read on this computer.</InfoTip>
        <IconBtn close label="Close without adding" disabled={!!saving} onClick={onClose}><CloseRoundedIcon /></IconBtn>
      </DialogTitle>
      {busy && <LinearProgress />}
      <DialogContent dividers sx={{ minHeight: 320 }}>
        <Stack spacing={1.5}>
          {(busy || (!fixed && p.buildings.length > 1)) && (
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              {!fixed && p.buildings.length > 1 && <TextField select size="small" label="Building" value={buildingId} onChange={(e) => setBuildingId(e.target.value)} sx={{ minWidth: 180 }}>{p.buildings.map((b) => <MenuItem key={b.id} value={b.id}>{b.name}</MenuItem>)}</TextField>}
              <Typography variant="body2" color="textSecondary" role="status">{saving || text}</Typography>
            </Stack>
          )}
          {bad.length > 0 && <Typography variant="body2" sx={{ color: (t) => readable(TOKENS.status.danger, t.palette.mode) }}>Could not read {bad.join(', ')}. Use PDF, PNG or JPG; save DWG files as PDF first.</Typography>}
          {error && <Typography variant="body2" sx={{ color: (t) => readable(TOKENS.status.danger, t.palette.mode) }}>{error}</Typography>}
          {rows.map(({ s, kind, skip, targets, clash, read: seen, other, version }) => {
            const page = pages.find((x) => x.key === s.key || x.parts.some((y) => y.key === s.key))!
            const firstOfPage = !s.box || page.parts[0].key === s.key
            const next = version > 1 ? `Version ${version} of the ${kind.toLowerCase()}. Version ${version - 1} is kept.` : ''
            const warn = fixed ? other : !targets.length
            const note = fixed ? [other && `The drawing says ${seen.map((x) => x.name).join(', ')}, not ${fixed.name}.`, next].filter(Boolean).join(' ')
              : clash && !targets.length ? `Also reads as ${seen.map((x) => x.name).join(', ')}. Choose a level, or change the type.`
              : !targets.length ? 'No level found. Choose one, or place it later.'
                : seen.length && targets.length === 1 && !seen.some((x) => same(x, targets[0])) ? `The drawing says ${seen.map((x) => x.name).join(', ')}. Check the level.`
                : next || (targets.some((x) => x.id && currentVersion(p.buildings.flatMap((b) => b.levels).find((l) => l.id === x.id)!, kind)) ? 'Becomes the new version on these levels.' : '')
            return (
              <Stack key={s.key} direction="row" spacing={1.5} sx={(t) => ({ alignItems: 'center', p: 1, borderRadius: `${TOKENS.radius.lg}px`, border: `1px solid ${t.palette.divider}` })}>
                <Checkbox checked={!skip} onChange={() => set(s.key, { skip: !skip })} slotProps={{ input: { 'aria-label': `Add ${s.title ?? s.file.name}` } }} />
                <Box component="img" src={s.thumb} alt="" sx={{ width: 168, height: 112, objectFit: 'contain', bgcolor: '#FFFFFF', borderRadius: `${TOKENS.radius.sm}px`, flexShrink: 0, opacity: skip ? 0.45 : 1 }} />
                <Stack spacing={1} sx={{ flex: 1, minWidth: 0, opacity: skip ? 0.55 : 1 }}>
                  <Box>
                    <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{s.title ?? baseName(s.file)}</Typography>
                    <Typography variant="caption" color="textSecondary" noWrap sx={{ display: 'block' }}>{s.file.name}{page.pages > 1 ? ` · page ${s.page}` : ''}{s.box ? ` · plan ${page.parts.findIndex((x) => x.key === s.key) + 1} of ${page.parts.length}` : ''}</Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    {!fixed && <Autocomplete<Target, true, false, true> multiple freeSolo selectOnFocus handleHomeEndKeys size="small" sx={{ flex: 1, minWidth: 220 }} disabled={skip}
                      options={options} value={targets} groupBy={p.buildings.length > 1 ? (o) => bName(o.buildingId) : undefined}
                      getOptionLabel={(o) => (typeof o === 'string' ? o : o.name)} isOptionEqualToValue={(a, b) => typeof b !== 'string' && same(a, b)}
                      onChange={(_, v) => set(s.key, { targets: v.flatMap((x): Target[] => { if (typeof x !== 'string') return [x]; const name = x.trim(); return name ? [options.find((o) => o.buildingId === buildingId && (o.section ? o.name.toLowerCase() === name.toLowerCase() : levelKey(o.name) === levelKey(name))) ?? { name, buildingId }] : [] }) })}
                      renderValue={(v, get) => v.map((x, i) => { const { key, ...rest } = get({ index: i }); const t = x as Target; return <Chip key={key} {...rest} size="small" color={t.id ? 'default' : 'primary'} label={`${p.buildings.length > 1 ? `${bName(t.buildingId)} · ` : ''}${t.name}${t.id ? '' : ' (new)'}`} /> })}
                      renderInput={(q) => <TextField {...q} label="Level" placeholder={targets.length ? '' : 'Choose, or type a new name'} />} />}
                    <TextField select size="small" label="Type" value={kind} disabled={skip} onChange={(e) => set(s.key, { kind: e.target.value as SheetKind })} sx={{ width: fixed ? 220 : 150 }}>{SHEET_KINDS.map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}</TextField>
                  </Stack>
                  {(!skip || (fixed && other)) && note && <Typography variant="caption" sx={{ color: (t) => (warn ? readable(TOKENS.status.warning, t.palette.mode) : 'text.secondary') }}>{note}</Typography>}
                </Stack>
                <Box sx={{ width: 40 }}>
                  {page.parts.length > 1 && firstOfPage && <IconBtn label={page.split ? 'Keep this page as one drawing' : `Cut this page into ${page.parts.length} plans`} onClick={() => setPages(pages.map((x) => (x.key === page.key ? { ...x, split: !x.split } : x)))}>{page.split ? <CropFreeRoundedIcon /> : <ContentCutRoundedIcon />}</IconBtn>}
                </Box>
              </Stack>
            )
          })}
          {!busy && !rows.length && <Typography color="textSecondary">Nothing to add yet.</Typography>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ gap: 1 }}>
        <input ref={more} hidden multiple type="file" accept={DRAWING_TYPES} aria-label="More files" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void read(f) }} />
        <Button startIcon={<AddRoundedIcon />} disabled={busy} onClick={() => more.current?.click()}>More files</Button>
        <Typography variant="body2" color="textSecondary" sx={{ flex: 1 }}>{[fresh && `${fresh} new level${fresh > 1 ? 's' : ''}`, loose && `${loose} to place later`].filter(Boolean).join(' · ')}</Typography>
        <Button disabled={!!saving} onClick={onClose}>Cancel</Button>
        <Tooltip title={text ? 'Wait until every page is read' : ''}><span><Button variant="contained" disabled={busy || !on.length} onClick={() => void save()}>Add {on.length || ''} drawing{on.length === 1 ? '' : 's'}</Button></span></Tooltip>
      </DialogActions>
    </Dialog>
  )
}

/** Name of the level and, in the same step, its drawings. */
export function AddLevelDialog({ p, buildingId, onClose }: { p: Project; buildingId: string | null; onClose: () => void }) {
  const [name, setName] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const b = p.buildings.find((x) => x.id === buildingId)
  const twin = b && floorsOf(b).find((l) => name.trim() && levelKey(l.name) === levelKey(name))
  const close = () => { setName(''); setFiles([]); onClose() }
  const add = () => {
    if (!b || !name.trim() || twin) return
    const levelId = projectActions.addLevel(p.id, b.id, name.trim())
    importDrawings({ projectId: p.id, files, buildingId: b.id, levelId })
    close()
  }
  return (
    <Dialog open={!!b} onClose={close} maxWidth="xs" fullWidth>
      <DialogTitle>Add a level to {b?.name}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <TextField autoFocus label="Level name" placeholder="Floor 13, Roof, Basement 3" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} error={!!twin} helperText={twin ? `${twin.name} is already here` : undefined} />
          <DrawingFiles label="Add drawing" files={files} onFiles={setFiles} />
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={close}>Cancel</Button><Button variant="contained" disabled={!name.trim() || !!twin} onClick={add}>Add level</Button></DialogActions>
    </Dialog>
  )
}
export type { Sheet }
