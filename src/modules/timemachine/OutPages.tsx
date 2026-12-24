import { useMemo, useRef, useState } from 'react'
import { Alert, Autocomplete, Box, Button, Checkbox, Chip, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material'
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import { DIRECTORY } from '../../auth/users'
import { isCompleted } from '../../data/tickets'
import { useTickets } from '../../state/TicketsContext'
import { TOKENS } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import InfoTip from '../tickets/InfoTip'
import { DataTable, type Col } from './DataTable'
import { dropPicture, getPicture, putPicture } from './drawingStore'
import { DayPicker, Sheet, useMe } from './pageParts'
import { allLevels, allPlaces, currentVersion, kindOf, projectDrawingIds, sheetKindsOf, type Project } from './projectData'
import { checkRows, docActions, docsOf, newId, PAPER_GROUPS, REPORT_PARTS, useDocs, type Paper, type ReportSetup } from './siteData'
import { dropFile, getFile, isShared, sendFile } from './shared'
import { IconBtn } from './tmWizard'
import { TmCard } from './tmUi'
import { useWalks } from './walkData'
import { fmtDay, itemPlace, itemStage, today, tradeLabel, useWork } from './workData'
import { goTo, type SiteView } from './workNav'

/* ================================================================ daily report: only its settings for now */
export function ReportPage({ p }: { p: Project }) {
  const { canEdit } = useMe()
  const saved = docsOf(useDocs(), p.id, 'report')[0]
  const start: ReportSetup = saved ?? { kind: 'report', id: `report-${p.id}`, siteId: p.id, on: false, parts: REPORT_PARTS.slice(0, 5), time: '18:00', days: [1, 2, 3, 4, 5, 6], to: [], emails: '', format: 'pdf', photos: 6, note: '' }
  const [d, set] = useState(start)
  const changed = JSON.stringify(d) !== JSON.stringify(start)
  const wrong = d.emails.split(/[,;\s]+/).filter((e) => e && !/^\S+@\S+\.\S+$/.test(e))
  const people = DIRECTORY.filter((u) => d.to.includes(u.id))
  return (
    <Stack spacing={1.5}>
      <Alert severity="info">These are only the settings. No report is made or sent yet.</Alert>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, alignItems: 'start' }}>
        <TmCard title="Daily report" actions={<FormControlLabel label="On" control={<Switch checked={d.on} disabled={!canEdit} onChange={(e) => set({ ...d, on: e.target.checked })} />} />}>
          <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>What goes in</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
            {REPORT_PARTS.map((x) => <FormControlLabel key={x} label={<Typography variant="body2">{x}</Typography>} control={<Checkbox size="small" disabled={!canEdit} checked={d.parts.includes(x)} onChange={(e) => set({ ...d, parts: e.target.checked ? REPORT_PARTS.filter((y) => y === x || d.parts.includes(y)) : d.parts.filter((y) => y !== x) })} />} />)}
          </Box>
          <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>When</Typography>
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <DayPicker value={d.days} disabled={!canEdit} onChange={(days) => set({ ...d, days })} />
            <TextField size="small" type="time" label="Time" value={d.time} disabled={!canEdit} onChange={(e) => set({ ...d, time: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
          <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>Who gets it</Typography>
          <Autocomplete multiple disableCloseOnSelect size="small" disabled={!canEdit} options={DIRECTORY} value={people} getOptionLabel={(u) => u.displayName} getOptionKey={(u) => u.id} isOptionEqualToValue={(a, b) => a.id === b.id} onChange={(_, v) => set({ ...d, to: v.map((u) => u.id) })} renderInput={(q) => <TextField {...q} label="People" />} />
          <TextField size="small" label="Other email addresses" placeholder="client@company.com, architect@company.com" value={d.emails} disabled={!canEdit} error={wrong.length > 0} helperText={wrong.length ? `Check: ${wrong.join(', ')}` : undefined} onChange={(e) => set({ ...d, emails: e.target.value })} />
          <Stack direction="row" spacing={1.5}>
            <TextField select size="small" label="File" value={d.format} disabled={!canEdit} onChange={(e) => set({ ...d, format: e.target.value as ReportSetup['format'] })} sx={{ flex: 1 }}><MenuItem value="pdf">PDF</MenuItem><MenuItem value="xlsx">Excel</MenuItem></TextField>
            <TextField select size="small" label="Photos at most" value={d.photos} disabled={!canEdit || !d.parts.includes('Photos')} onChange={(e) => set({ ...d, photos: Number(e.target.value) })} sx={{ flex: 1 }}>{[3, 6, 12, 24].map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}</TextField>
          </Stack>
          <TextField size="small" label="Line at the top (optional)" value={d.note} disabled={!canEdit} onChange={(e) => set({ ...d, note: e.target.value })} />
          {canEdit && <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}><Button disabled={!changed} onClick={() => set(start)}>Undo</Button><Button variant="contained" disabled={!changed || !d.parts.length || !d.days.length || !d.time || wrong.length > 0} onClick={() => docActions.put(d)}>Save settings</Button></Stack>}
        </TmCard>
        <TmCard title="How it will look" actions={<Chip size="small" label="Layout only" />}>
          <Box aria-label="Layout of the report" sx={(t) => ({ bgcolor: t.palette.mode === 'dark' ? 'action.hover' : '#FFFFFF', border: 1, borderColor: 'divider', borderRadius: `${TOKENS.radius.md}px`, p: 3 })}>
            <Typography variant="h6">{p.name}</Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>Daily report · {p.city} · date of the day</Typography>
            {d.note && <Typography variant="body2" sx={{ mb: 1 }}>{d.note}</Typography>}
            {d.parts.map((x, n) => (
              <Box key={x} sx={{ mt: 1.75 }}>
                <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium, mb: 0.75 }}>{x}</Typography>
                {x === 'Photos' ? <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 0.75 }}>{Array.from({ length: d.photos }, (_, i) => <Box key={i} sx={{ aspectRatio: '8/5', bgcolor: 'action.selected', borderRadius: 1 }} />)}</Box>
                  : [92, 74 - (n % 3) * 9].map((w) => <Box key={w} sx={{ height: 8, width: `${w}%`, bgcolor: 'action.selected', borderRadius: 1, mb: 0.75 }} />)}
              </Box>
            ))}
            {!d.parts.length && <Typography variant="body2" color="textSecondary">Choose what goes in.</Typography>}
          </Box>
        </TmCard>
      </Box>
    </Stack>
  )
}

/* ================================================================ handover pack */
const MAX_MB = 25
const toSrc = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b) })
const readPaper = async (x: Paper): Promise<Blob | null> => { if (!x.path) return null; const shared = isShared() ? await getFile(x.path) : null; if (shared) return shared; const s = await getPicture(x.path).catch(() => undefined); return s ? (await fetch(s)).blob() : null }
const saveBlob = (b: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
const safe = (s: string) => s.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '') || 'file'
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export function HandoverPage({ p }: { p: Project }) {
  const docs = useDocs(), w = useWork(), walks = useWalks()
  const { tickets } = useTickets()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const papers = docsOf(docs, p.id, 'paper')
  const work = w.items.filter((i) => i.projectId === p.id), left = work.filter((i) => itemStage(i) !== 'done')
  const ids = useMemo(() => new Set(projectDrawingIds(p)), [p])
  const open = tickets.filter((t) => t.walk && ids.has(t.walk.drawingId) && !isCompleted(t))
  const checks = checkRows(p, docs, w.items), unfinished = checks.filter((c) => c.state !== 'ok')
  const levels = allLevels(p), places = allPlaces(p)
  const noPlan = levels.filter(({ l }) => !places.some((x) => x.floor === l && currentVersion(x.l)))
  const go = (view: SiteView) => () => goTo({ tab: 'progress', project: p.id, view })
  const list: { t: string; ok: boolean; say: string; on?: () => void }[] = [
    { t: 'All work seen done', ok: !!work.length && !left.length, say: work.length ? `${work.length - left.length} of ${work.length}` : 'Work is not tracked', on: go('work') },
    { t: 'No open tickets', ok: !open.length, say: open.length ? `${open.length} open` : 'None open' },
    { t: 'Checklists finished', ok: !!checks.length && !unfinished.length, say: checks.length ? `${checks.length - unfinished.length} of ${checks.length}` : 'No checklists', on: go('checks') },
    { t: 'Final drawing on every floor', ok: !!levels.length && !noPlan.length, say: `${levels.length - noPlan.length} of ${levels.length}` },
    ...PAPER_GROUPS.filter((g) => g !== 'Other').map((g) => { const n = papers.filter((x) => x.group === g).length; return { t: g === 'Warranty' ? 'Warranties' : `${g}s`, ok: n > 0, say: n ? `${n} added` : 'None added' } }),
  ]
  const ready = list.filter((x) => x.ok).length
  const pack = async () => {
    setBusy(true); setNote('')
    try {
      const { zip } = await import('fflate')
      const files: Record<string, Uint8Array> = {}, used = new Set<string>(), missing: string[] = []
      const put = async (path: string, b: Blob) => { let n = path, k = 2; while (used.has(n.toLowerCase())) n = path.replace(/(\.[^./]+)?$/, (e) => ` (${k++})${e}`); used.add(n.toLowerCase()); files[n] = new Uint8Array(await b.arrayBuffer()); return n }
      const link = (path: string, text: string) => `<a href="${esc(path.split('/').map(encodeURIComponent).join('/'))}">${esc(text)}</a>`
      const plans: string[] = [], docsList: string[] = []
      for (const { b, l } of places) for (const kind of sheetKindsOf(l)) {
        const v = currentVersion(l, kind)!, d = walks.drawings.find((x) => x.id === v.drawingId), name = `${p.buildings.length > 1 ? `${b.name} ` : ''}${l.name} ${kindOf(v)} v${v.version}`
        if (!d?.src) { missing.push(`Drawing: ${name}${d?.rooms ? ' (sample drawing of the demo)' : ''}`); continue }
        const blob = await (await fetch(d.src)).blob()
        plans.push(link(await put(`Drawings/${safe(name)}.${blob.type.split('/')[1]?.replace('jpeg', 'jpg').replace('svg+xml', 'svg') || 'png'}`, blob), name))
      }
      for (const x of papers) { const b = await readPaper(x); if (!b) { missing.push(`${x.group}: ${x.name}`); continue } docsList.push(`${esc(x.group)}: ${link(await put(`${x.group}/${safe(x.file ?? x.name)}`, b), x.name)}`) }
      const ul = (a: string[], none: string) => (a.length ? `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p>${none}</p>`)
      const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Handover ${esc(p.name)}</title><style>body{font:15px/1.6 system-ui,sans-serif;max-width:860px;margin:32px auto;padding:0 20px;color:#1f292e}h1{font-weight:400}h2{font-size:18px;margin-top:28px}td{padding:4px 16px 4px 0}</style>
<h1>Handover pack: ${esc(p.name)}</h1><p>${esc(p.city)} · made ${new Date().toLocaleString()}</p>
<h2>Is it complete?</h2><table>${list.map((x) => `<tr><td>${x.ok ? 'Yes' : '<b>No</b>'}</td><td>${esc(x.t)}</td><td>${esc(x.say)}</td></tr>`).join('')}</table>
<h2>Final drawings</h2>${ul(plans, 'No drawings.')}<h2>Papers</h2>${ul(docsList, 'No papers.')}
<h2>Work not seen done</h2>${ul(left.map((i) => esc(`${itemPlace(i).level}: ${tradeLabel(i.trade)}`)), 'None.')}<h2>Open tickets</h2>${ul(open.map((t) => esc(`${t.title} (${t.walk!.place})`)), 'None.')}
${missing.length ? `<h2>Not in this pack</h2>${ul(missing.map(esc), '')}` : ''}</html>`
      files['index.html'] = new TextEncoder().encode(html)
      const out = await new Promise<Uint8Array>((res, rej) => zip(files, { level: 1 }, (e, d) => (e ? rej(e) : res(d))))
      saveBlob(new Blob([out as BlobPart], { type: 'application/zip' }), `Handover ${safe(p.name)}.zip`)
      if (missing.length) setNote(`${missing.length} item${missing.length === 1 ? ' is' : 's are'} not in the pack. They are listed in its first page.`)
    } catch { setNote('The pack could not be made. Try again.') }
    setBusy(false)
  }
  return (
    <Stack spacing={1.5}>
    <Typography variant="body2">For the day the building is given to its owner: what is still missing, and everything the owner gets in one file (final drawings, warranties, manuals, certificates, open work and tickets).</Typography>
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '380px minmax(0, 1fr)' }, alignItems: 'start' }}>
      <TmCard title={`${ready} of ${list.length} ready`} actions={<InfoTip label="About: handover">Everything the owner needs at the end, in one file. You can download it before it is complete: what is missing is written on its first page.</InfoTip>}>
        <Box>{list.map((x) => (
          <Stack key={x.t} direction="row" spacing={1} sx={{ py: 0.75, alignItems: 'center' }}>
            {x.ok ? <CheckCircleRoundedIcon fontSize="small" sx={{ color: TOKENS.status.success }} /> : <RadioButtonUncheckedRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />}
            <Typography variant="body2" sx={{ flex: 1 }}>{x.t}</Typography>
            {x.on && !x.ok ? <Button size="small" onClick={x.on}>{x.say}</Button> : <Typography variant="body2" color="textSecondary">{x.say}</Typography>}
          </Stack>))}</Box>
        <Button variant="contained" startIcon={<DownloadRoundedIcon />} disabled={busy} onClick={() => void pack()}>{busy ? 'Making the pack' : 'Download handover pack'}</Button>
        {note && <Typography variant="body2" color="textSecondary">{note}</Typography>}
      </TmCard>
      <PapersTable p={p} />
    </Box>
    </Stack>
  )
}

/** Warranties, manuals, certificates. Added in Setup; opened and downloaded in Time Machine. */
export function PapersTable({ p, setup }: { p: Project; setup?: boolean }) {
  const { canEdit } = useMe()
  const papers = docsOf(useDocs(), p.id, 'paper')
  const [adding, setAdding] = useState(false)
  const [note, setNote] = useState('')
  const get = async (x: Paper) => { const b = await readPaper(x); if (b) saveBlob(b, x.file ?? x.name); else setNote(`"${x.name}" could not be opened. It may be only on the computer where it was added.`) }
  const cols: Col<Paper>[] = [
    { id: 'name', label: 'Paper', width: 280, value: (x) => x.name, render: (x) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{x.name}</Typography> },
    { id: 'group', label: 'Kind', width: 150, value: (x) => x.group },
    { id: 'date', label: 'Added', type: 'date', width: 120, value: (x) => x.date, text: (x) => fmtDay(x.date) },
  ]
  return (
    <Box>
      <DataTable id="papers" title={`Handover papers ${p.name}`} cols={cols} rows={papers} rowKey={(x) => x.id} onOpen={(x) => void get(x)} quick={['group']} offset={355} actionsWidth={90} empty={setup ? 'No papers yet. Add warranties, manuals, test certificates and approvals.' : 'No papers yet.'}
        actions={(x) => <><IconBtn label="Download" onClick={() => void get(x)}><DownloadRoundedIcon /></IconBtn>{setup && canEdit && <IconBtn label="Delete" onClick={async () => { if (!await askConfirm(`Delete ${x.name}?`, 'The file is removed too.', 'Delete')) return; docActions.remove(x.id); if (x.path) { if (isShared()) void dropFile(x.path); void dropPicture(x.path).catch(() => undefined) } }}><DeleteOutlineRoundedIcon /></IconBtn>}</>}
        right={setup && canEdit && <Button variant="contained" startIcon={<UploadFileRoundedIcon />} onClick={() => setAdding(true)}>Add papers</Button>} />
      {adding && <AddPapers p={p} onClose={() => setAdding(false)} />}
      {note && <Typography variant="body2" color="textSecondary">{note}</Typography>}
    </Box>
  )
}
function AddPapers({ p, onClose }: { p: Project; onClose: () => void }) {
  const [group, setGroup] = useState<Paper['group']>('Warranty')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const pick = useRef<HTMLInputElement>(null)
  const big = files.filter((f) => f.size > MAX_MB * 1048576)
  const save = async () => {
    setBusy(true); setError('')
    let rest = files
    try {
      for (const f of files) {
        const id = newId('paper'), path = `papers/${p.id}/${id}`
        if (isShared()) await sendFile(path, f); else await putPicture(path, await toSrc(f))
        docActions.put({ kind: 'paper', id, siteId: p.id, group, name: f.name.replace(/\.[^.]+$/, ''), file: f.name, path, size: f.size, date: today() })
        rest = rest.filter((x) => x !== f); setFiles(rest)
      }
      onClose()
    } catch (e) { setError(e instanceof Error ? e.message : 'The file could not be saved.'); setBusy(false) }
  }
  return (
    <Sheet open title="Add papers" sub={p.name} onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!files.length || !!big.length || busy} onClick={() => void save()}>{busy ? 'Saving' : 'Save'}</Button></>}>
      <TextField select size="small" label="Kind" value={group} onChange={(e) => setGroup(e.target.value as Paper['group'])}>{PAPER_GROUPS.map((g) => <MenuItem key={g} value={g}>{g}</MenuItem>)}</TextField>
      <input ref={pick} hidden multiple type="file" aria-label="Papers" onChange={(e) => { setFiles([...files, ...(e.target.files ?? [])]); e.target.value = '' }} />
      <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => pick.current?.click()}>Choose files</Button>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>{files.map((f, i) => <Chip key={`${f.name}${i}`} label={f.name} color={big.includes(f) ? 'error' : 'default'} onDelete={() => setFiles(files.filter((x) => x !== f))} />)}</Stack>
      {(big.length > 0 || error) && <Typography variant="body2" color="error">{error || `Files can be up to ${MAX_MB} MB each.`}</Typography>}
    </Sheet>
  )
}
