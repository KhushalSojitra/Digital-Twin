import { useMemo, useRef, useState } from 'react'
import { Autocomplete, Box, Button, Chip, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import PlaylistAddRoundedIcon from '@mui/icons-material/PlaylistAddRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import { TOKENS, readable } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import { downloadTable } from '../tickets/report/exportFile'
import { DataTable, type Col } from './DataTable'
import { WorkSettingsSheet, WorkTypesSheet } from './SetupSheets'
import { EmptyPage, Sheet, useMe } from './pageParts'
import { readPlanFile, type PlanRow } from './planFile'
import { allLevels, type Project } from './projectData'
import { contractorsOf, useDocs } from './siteData'
import { IconBtn } from './tmWizard'
import { fmtDay, tradeLabel, tradesOf, useWork, workActions, type WorkItem } from './workData'

const S = TOKENS.status

/** A date as text; a click turns it into a field. A page of ready calendar fields takes seconds to draw. */
function DateCell({ value, label, disabled, wrong, onSave }: { value?: string; label: string; disabled: boolean; wrong: boolean; onSave: (v?: string) => void }) {
  const [edit, setEdit] = useState(false)
  if (edit) return <TextField autoFocus type="date" variant="standard" defaultValue={value ?? ''} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).blur()} onBlur={(e) => { const v = e.target.value || undefined; setEdit(false); if (v !== value) onSave(v) }} slotProps={{ htmlInput: { 'aria-label': label }, input: { disableUnderline: true, sx: { fontSize: 14 } } }} />
  return <Box component="button" disabled={disabled} aria-label={`${label}: ${value ? fmtDay(value) : 'no date'}`} onClick={() => setEdit(true)} sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', py: 0.5, cursor: disabled ? 'default' : 'text', color: wrong ? 'error.main' : value ? 'text.primary' : 'text.disabled', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}>{value ? fmtDay(value) : 'Add'}</Box>
}

/** Text that becomes a field on a click, with the contractors of the site to choose from. */
function NameCell({ value, label, options, disabled, onSave }: { value: string; label: string; options: string[]; disabled: boolean; onSave: (v: string) => void }) {
  const [edit, setEdit] = useState(false)
  if (edit) return <Autocomplete freeSolo openOnFocus size="small" options={options} defaultValue={value} onBlur={(e) => { const v = (e.target as HTMLInputElement).value.trim(); setEdit(false); if (v !== value) onSave(v) }} renderInput={(q) => <TextField {...q} autoFocus variant="standard" slotProps={{ ...q.slotProps, htmlInput: { ...q.slotProps?.htmlInput, 'aria-label': label } }} />} />
  return <Box component="button" disabled={disabled} aria-label={`${label}: ${value || 'nobody'}`} onClick={() => setEdit(true)} sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', py: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', cursor: disabled ? 'default' : 'text', color: value ? 'text.primary' : 'text.disabled', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}>{value || 'Add'}</Box>
}

interface Row { it: WorkItem; building: string; floor: string; order: number }
/**
 * Setup: which work is done on which floor, by whom and when. Contractors and types of work are behind the gear; the filter shows
 * the works of one contractor (Khushal, 28 Dec). What was seen of the work is in Time Machine.
 */
export function WorkSetup({ p }: { p: Project }) {
  const { canEdit } = useMe()
  const w = useWork(), docs = useDocs()
  const [file, setFile] = useState<{ name: string; rows: PlanRow[]; swap: boolean; data: ArrayBuffer } | null>(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState<{ it?: WorkItem } | null>(null)
  const pick = useRef<HTMLInputElement>(null)
  const [gear, setGear] = useState(false)
  const names = useMemo(() => contractorsOf(p, docs, w.items).map((c) => c.name), [p, docs, w])
  const rows = useMemo(() => {
    const trade = new Map(tradesOf(p.id).map((t, i) => [t.id, i])), level = new Map(allLevels(p).map((x, n) => [x.l.id, { ...x, n }]))
    return w.items.flatMap((it): Row[] => { const x = it.projectId === p.id ? level.get(it.levelId) : undefined; return x ? [{ it, building: x.b.name, floor: x.l.name, order: x.n * 100 + (trade.get(it.trade) ?? 99) }] : [] })
  }, [p, w])
  const save = (it: WorkItem, patch: Partial<Pick<WorkItem, 'contractor' | 'plannedStart' | 'plannedEnd'>>) => workActions.update(it.id, patch)
  const read = async (f: File, swap = false) => {
    setError('')
    try { const data = await f.arrayBuffer(); setFile({ name: f.name, data, swap, rows: await readPlanFile(data, p, swap) }) } catch (e) { setError(e instanceof Error ? e.message : 'This file could not be read.') }
  }
  const sample = () => void downloadTable({ title: `Work ${p.name}`, headers: ['Building', 'Floor', 'Work', 'Contractor', 'Start', 'Finish'], rows: (rows.length ? [...rows].sort((a, b) => a.order - b.order).map((r) => [r.building, r.floor, tradeLabel(r.it.trade), r.it.contractor, r.it.plannedStart ?? '', r.it.plannedEnd ?? '']) : allLevels(p).flatMap(({ b, l }) => tradesOf(p.id).map((t) => [b.name, l.name, t.label, '', '', '']))) }, 'xlsx')
  const remove = async ({ it, floor }: Row) => {
    const n = it.sightings.length
    if (await askConfirm(`Delete ${tradeLabel(it.trade).toLowerCase()} on ${floor}?`, n ? `What was seen of it is deleted too: ${n} mark${n === 1 ? '' : 's'}, and any proof made from it. The walks stay.` : 'It no longer counts in the progress of this floor.', 'Delete')) workActions.removeWork(it.id)
  }
  const box = ({ it, floor }: Row, k: 'plannedStart' | 'plannedEnd', label: string) => (
    <DateCell key={`${it.id}${it[k] ?? ''}`} value={it[k]} label={`${label}, ${tradeLabel(it.trade)}, ${floor}`} disabled={!canEdit} wrong={k === 'plannedEnd' && !!it.plannedStart && !!it.plannedEnd && it.plannedEnd < it.plannedStart} onSave={(v) => save(it, { [k]: v })} />
  )
  const cols: Col<Row>[] = [
    { id: 'building', label: 'Building', width: 150, value: (r) => r.building, sort: (r) => r.order, hidden: p.buildings.length < 2 },
    { id: 'floor', label: 'Floor', width: 160, value: (r) => r.floor, sort: (r) => r.order },
    { id: 'work', label: 'Work', width: 180, value: (r) => tradeLabel(r.it.trade), render: (r) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{tradeLabel(r.it.trade)}</Typography> },
    { id: 'contractor', label: 'Contractor', width: 240, value: (r) => r.it.contractor, text: (r) => r.it.contractor || 'Nobody yet', render: (r) => <NameCell key={`${r.it.id}${r.it.contractor}`} value={r.it.contractor} options={names} label={`Contractor, ${tradeLabel(r.it.trade)}, ${r.floor}`} disabled={!canEdit} onSave={(contractor) => save(r.it, { contractor })} /> },
    { id: 'start', label: 'Start', type: 'date', width: 150, value: (r) => r.it.plannedStart ?? '', text: (r) => (r.it.plannedStart ? fmtDay(r.it.plannedStart) : ''), render: (r) => box(r, 'plannedStart', 'Planned start') },
    { id: 'finish', label: 'Finish', type: 'date', width: 150, value: (r) => r.it.plannedEnd ?? '', text: (r) => (r.it.plannedEnd ? fmtDay(r.it.plannedEnd) : ''), render: (r) => box(r, 'plannedEnd', 'Planned finish') },
  ]
  const add = canEdit && <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setForm({})}>Add work</Button>
  const excel = canEdit && <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => pick.current?.click()}>From Excel</Button>
  const listed = new Set(rows.map((r) => r.it.levelId)), bare = allLevels(p).filter(({ l }) => !listed.has(l.id)).length
  return (
    <Stack spacing={1.5}>
      <input ref={pick} hidden type="file" accept=".xlsx,.xls,.csv" aria-label="Excel file with work dates" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f) }} />
      {error && <Typography variant="body2" color="error" sx={{ mb: 1 }}>{error}</Typography>}
      {rows.length ? <DataTable id="worklist" title={`Work ${p.name}`} cols={cols} rows={rows} rowKey={(r) => r.it.id} what="Works" quick={['building', 'floor', 'work', 'contractor']} sort={[{ col: 'floor', dir: 'asc' }]} offset={400} empty="No work yet." gear={{ label: 'Work settings: contractors, types of work', onClick: () => setGear(true) }}
        actions={canEdit ? (r) => <><IconBtn label={`Edit ${tradeLabel(r.it.trade)}, ${r.floor}`} onClick={() => setForm({ it: r.it })}><EditOutlinedIcon /></IconBtn><IconBtn label={`Delete ${tradeLabel(r.it.trade)}, ${r.floor}`} onClick={() => void remove(r)}><DeleteOutlineRoundedIcon /></IconBtn></> : undefined} actionsWidth={96}
        right={<>{excel}{add}</>} more={[{ label: 'Download this list as Excel, to fill in', icon: <DownloadRoundedIcon />, onClick: sample }, ...(bare && canEdit ? [{ label: `Add the usual works to ${bare} empty floor${bare === 1 ? '' : 's'}`, icon: <PlaylistAddRoundedIcon />, onClick: () => workActions.startPlan(p) }] : [])]} />
        : !allLevels(p).length ? <EmptyPage icon={<PlaylistAddRoundedIcon />} title="No work listed yet" text="Add the floors first, under Floor Plans. Then list which work is done on them." />
        : <EmptyPage icon={<PlaylistAddRoundedIcon />} title="No work listed yet" text="List which work is done on which floor. Time Machine then shows how far each one is." action={canEdit && <Stack direction="row" spacing={1}><Button variant="contained" onClick={() => workActions.startPlan(p)}>Add the usual works to every floor</Button><Button variant="outlined" onClick={() => setForm({})}>Add one by one</Button>{excel}<Button onClick={sample}>Download the Excel form</Button><IconBtn label="Work settings: contractors, types of work" onClick={() => setGear(true)}><SettingsOutlinedIcon /></IconBtn></Stack>} />}
      {gear && <WorkSettingsSheet p={p} onClose={() => setGear(false)} />}
      {form && <WorkSheet p={p} it={form.it} onClose={() => setForm(null)} />}
      {file && <ImportSheet p={p} file={file} onSwap={async () => setFile({ ...file, swap: !file.swap, rows: await readPlanFile(file.data, p, !file.swap) })} onClose={() => setFile(null)} />}
    </Stack>
  )
}

/** Add types of work to one or many floors, or change the dates of one. */
function WorkSheet({ p, it, onClose }: { p: Project; it?: WorkItem; onClose: () => void }) {
  const w = useWork()
  const types = tradesOf(p.id), levels = allLevels(p)
  const [picked, setKinds] = useState<string[]>([]), [floors, setFloors] = useState<string[]>(it ? [it.levelId] : [])
  const [start, setStart] = useState(it?.plannedStart ?? ''), [end, setEnd] = useState(it?.plannedEnd ?? '')
  const [gear, setGear] = useState(false)
  const kinds = types.filter((t) => picked.includes(t.id)) // one removed behind the gear leaves the choice too
  const on = levels.filter(({ l }) => !floors.length || floors.includes(l.id))
  const twins = it ? 0 : on.reduce((n, { l }) => n + kinds.filter((k) => w.items.some((i) => i.id === `${p.id}|${l.id}|${k.id}`)).length, 0)
  const wrong = !!start && !!end && end < start
  const save = () => {
    if (it) workActions.update(it.id, { plannedStart: start || undefined, plannedEnd: end || undefined })
    else workActions.setMany(p, on.flatMap(({ l }) => kinds.map((k) => ({ levelId: l.id, trade: k.id, patch: { ...(start ? { plannedStart: start } : {}), ...(end ? { plannedEnd: end } : {}) } }))))
    onClose()
  }
  return (
    <Sheet open title={it ? `${tradeLabel(it.trade)} · ${levels.find(({ l }) => l.id === it.levelId)?.l.name ?? ''}` : 'Add work'} gear={it ? undefined : { label: 'Types of work', onClick: () => setGear(true) }} onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={(!it && !kinds.length) || wrong} onClick={save}>{it ? 'Save' : `Add to ${on.length} floor${on.length === 1 ? '' : 's'}`}</Button></>}>
      {!it && <>
        <Autocomplete multiple disableCloseOnSelect size="small" options={types} value={kinds} getOptionKey={(o) => o.id} getOptionLabel={(o) => o.label} isOptionEqualToValue={(a, b) => a.id === b.id} onChange={(_, v) => setKinds(v.map((x) => x.id))} renderInput={(q) => <TextField {...q} label="Type of work" />} />
        <Autocomplete multiple disableCloseOnSelect size="small" limitTags={4} options={levels} groupBy={p.buildings.length > 1 ? (o) => o.b.name : undefined} value={levels.filter(({ l }) => floors.includes(l.id))} getOptionKey={(o) => o.l.id} getOptionLabel={(o) => o.l.name} isOptionEqualToValue={(a, b) => a.l.id === b.l.id} onChange={(_, v) => setFloors(v.map((x) => x.l.id))} renderInput={(q) => <TextField {...q} label="Floors" placeholder={floors.length ? '' : 'All floors'} slotProps={{ ...q.slotProps, inputLabel: { ...q.slotProps?.inputLabel, shrink: true } }} />} />
      </>}
      <Stack direction="row" spacing={1.5}>
        <TextField size="small" type="date" label="Start" value={start} onChange={(e) => setStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />
        <TextField size="small" type="date" label="Finish" value={end} error={wrong} helperText={wrong ? 'Before the start' : undefined} onChange={(e) => setEnd(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />
      </Stack>
      {twins > 0 && <Typography variant="body2" color="textSecondary">{twins} of these {twins === 1 ? 'is' : 'are'} already on the list. Only the dates you fill in here are changed there.</Typography>}
      {gear && <WorkTypesSheet p={p} onClose={() => setGear(false)} />}
    </Sheet>
  )
}

function ImportSheet({ p, file, onSwap, onClose }: { p: Project; file: { name: string; rows: PlanRow[]; swap: boolean }; onSwap: () => void; onClose: () => void }) {
  const good = file.rows.filter((r) => !r.problem), bad = file.rows.filter((r) => r.problem)
  const typed = file.rows.some((r) => r.typed)
  const save = () => { workActions.setMany(p, good.map((r) => ({ levelId: r.levelId!, trade: r.trade!, patch: { ...(r.start ? { plannedStart: r.start } : {}), ...(r.finish ? { plannedEnd: r.finish } : {}), ...(r.contractor ? { contractor: r.contractor } : {}) } }))); onClose() }
  const line = (r: PlanRow) => (
    <Stack key={r.row} direction="row" spacing={1.5} sx={{ py: 0.5, borderBottom: 1, borderColor: 'divider' }}>
      <Typography variant="body2" color="textSecondary" sx={{ width: 34 }}>{r.row}</Typography>
      <Typography variant="body2" sx={{ flex: 1 }}>{r.text}</Typography>
      <Typography variant="body2" sx={{ width: 230 }}>{r.problem ? '' : `${fmtDay(r.start)} to ${fmtDay(r.finish)}`}</Typography>
      <Typography variant="body2" sx={{ width: 250, color: (t) => (r.problem ? readable(S.danger, t.palette.mode) : undefined) }}>{r.problem ?? r.contractor}</Typography>
    </Stack>
  )
  return (
    <Sheet open wide title="Check before saving" sub={file.name} onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!good.length} onClick={save}>Save {good.length} row{good.length === 1 ? '' : 's'}</Button></>}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Chip label={`${good.length} ready`} color="primary" /><Chip label={`${bad.length} left out`} variant="outlined" />
        <Box sx={{ flex: 1 }} />
        {typed && <ToggleButtonGroup size="small" exclusive value={file.swap ? 'm' : 'd'} onChange={(_, v) => v && v !== (file.swap ? 'm' : 'd') && onSwap()} aria-label="How dates are written"><ToggleButton value="d">Day / month</ToggleButton><ToggleButton value="m">Month / day</ToggleButton></ToggleButtonGroup>}
      </Stack>
      <Typography variant="body2" color="textSecondary">Existing dates of these works are replaced. Empty cells change nothing.</Typography>
      <Box sx={{ maxHeight: 360, overflow: 'auto' }}>{bad.slice(0, 200).map(line)}{good.slice(0, 200).map(line)}</Box>
      {(good.length > 200 || bad.length > 200) && <Typography variant="body2" color="textSecondary">Only the first 200 of each are shown.</Typography>}
    </Sheet>
  )
}
