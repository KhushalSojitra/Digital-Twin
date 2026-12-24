import { useMemo, useRef, useState } from 'react'
import { Box, Button, Chip, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import CallOutlinedIcon from '@mui/icons-material/CallOutlined'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined'
import EventRepeatRoundedIcon from '@mui/icons-material/EventRepeatRounded'
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import { TOKENS, readable } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import InfoTip from '../tickets/InfoTip'
import { downloadTable } from '../tickets/report/exportFile'
import { DataTable, type Col } from './DataTable'
import { MoreMenu } from './MoreMenu'
import { DayPicker, EmptyPage, FloorsField, PersonField, Sheet, softBox, useMe } from './pageParts'
import { allLevels, type Project } from './projectData'
import { DAYS, docActions, docsOf, dueWalks, newId, person, planLevels, useDocs, type DueWalk, type WalkPlan } from './siteData'
import { IconBtn } from './tmWizard'
import { useWalks } from './walkData'
import { Dot } from './WalksTable'
import { fmtDay, itemStage, pace, PACE_LABEL, STAGE_LABEL, today, tradeLabel, tradesOf, useWork, workActions, type PaceKind, type TradeId, type WorkItem } from './workData'
import { SetupButton } from './setupLink'
import { openItem } from './workNav'
import { readPlanFile, type PlanRow } from './planFile'

const S = TOKENS.status
export const PACE_COLOR: Record<PaceKind, string> = { late: S.danger, over: S.warning, ahead: S.info, ok: S.success, none: TOKENS.data.neutral, done: S.success, slow: S.warning }
export const paceText = (x: { kind: PaceKind; days: number }) => (x.days ? `${PACE_LABEL[x.kind]} · ${x.days} day${x.days === 1 ? '' : 's'}` : PACE_LABEL[x.kind])

/* ================================================================ planned dates of the work */
/** A date as text; a click turns it into a field. A page of ready calendar fields takes seconds to draw. */
function DateCell({ value, label, disabled, wrong, onSave }: { value?: string; label: string; disabled: boolean; wrong: boolean; onSave: (v?: string) => void }) {
  const [edit, setEdit] = useState(false)
  if (edit) return <TextField autoFocus type="date" variant="standard" defaultValue={value ?? ''} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).blur()} onBlur={(e) => { const v = e.target.value || undefined; setEdit(false); if (v !== value) onSave(v) }} slotProps={{ htmlInput: { 'aria-label': label }, input: { disableUnderline: true, sx: { fontSize: 14 } } }} />
  return <Box component="button" disabled={disabled} aria-label={`${label}: ${value ? fmtDay(value) : 'no date'}`} onClick={() => setEdit(true)} sx={{ all: 'unset', boxSizing: 'border-box', width: '100%', py: 0.5, cursor: disabled ? 'default' : 'text', color: wrong ? 'error.main' : value ? 'text.primary' : 'text.disabled', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}>{value ? fmtDay(value) : 'Add'}</Box>
}

interface Row { it?: WorkItem; id: string; levelId: string; trade: TradeId; building: string; floor: string; order: number }
export function DatesPage({ p }: { p: Project }) {
  const { canEdit } = useMe()
  const w = useWork()
  const [file, setFile] = useState<{ name: string; rows: PlanRow[]; swap: boolean; data: ArrayBuffer } | null>(null)
  const [error, setError] = useState('')
  const pick = useRef<HTMLInputElement>(null)
  const trades = tradesOf(p.id)
  const rows = useMemo(() => {
    const by = new Map(w.items.filter((i) => i.projectId === p.id).map((i) => [`${i.levelId}|${i.trade}`, i]))
    return allLevels(p).flatMap(({ b, l }, n) => trades.map((t, k): Row => ({ it: by.get(`${l.id}|${t.id}`), id: `${l.id}|${t.id}`, levelId: l.id, trade: t.id, building: b.name, floor: l.name, order: n * 100 + k })))
  }, [p, w]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (r: Row, patch: Partial<Pick<WorkItem, 'contractor' | 'plannedStart' | 'plannedEnd'>>) => workActions.setMany(p, [{ levelId: r.levelId, trade: r.trade, patch }])
  const read = async (f: File, swap = false) => {
    setError('')
    try { const data = await f.arrayBuffer(); setFile({ name: f.name, data, swap, rows: await readPlanFile(data, p, swap) }) } catch (e) { setError(e instanceof Error ? e.message : 'This file could not be read.') }
  }
  const sample = () => void downloadTable({ title: `Work dates ${p.name}`, headers: ['Building', 'Floor', 'Work', 'Contractor', 'Start', 'Finish'], rows: rows.map((r) => [r.building, r.floor, tradeLabel(r.trade), r.it?.contractor ?? '', r.it?.plannedStart ?? '', r.it?.plannedEnd ?? '']) }, 'xlsx')
  const box = (r: Row, k: 'plannedStart' | 'plannedEnd', label: string) => (
    <DateCell key={`${r.id}${r.it?.[k] ?? ''}`} value={r.it?.[k]} label={`${label}, ${tradeLabel(r.trade)}, ${r.floor}`} disabled={!canEdit} wrong={k === 'plannedEnd' && !!r.it?.plannedStart && !!r.it.plannedEnd && r.it.plannedEnd < r.it.plannedStart} onSave={(v) => save(r, { [k]: v })} />
  )
  const cols: Col<Row>[] = [
    { id: 'building', label: 'Building', width: 130, value: (r) => r.building, sort: (r) => r.order, hidden: p.buildings.length < 2 },
    { id: 'floor', label: 'Floor', width: 130, value: (r) => r.floor, sort: (r) => r.order },
    { id: 'work', label: 'Work', width: 140, value: (r) => tradeLabel(r.trade), render: (r) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{tradeLabel(r.trade)}</Typography> },
    { id: 'contractor', label: 'Contractor', width: 190, value: (r) => r.it?.contractor ?? '', render: (r) => <TextField key={`${r.id}${r.it?.contractor ?? ''}`} variant="standard" fullWidth disabled={!canEdit} placeholder="Add" defaultValue={r.it?.contractor ?? ''} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (r.it?.contractor ?? '')) save(r, { contractor: v }) }} slotProps={{ htmlInput: { 'aria-label': `Contractor, ${tradeLabel(r.trade)}, ${r.floor}` }, input: { disableUnderline: true, sx: { fontSize: 14 } } }} /> },
    { id: 'start', label: 'Start', type: 'date', width: 150, value: (r) => r.it?.plannedStart ?? '', text: (r) => (r.it?.plannedStart ? fmtDay(r.it.plannedStart) : ''), render: (r) => box(r, 'plannedStart', 'Planned start') },
    { id: 'finish', label: 'Finish', type: 'date', width: 150, value: (r) => r.it?.plannedEnd ?? '', text: (r) => (r.it?.plannedEnd ? fmtDay(r.it.plannedEnd) : ''), render: (r) => box(r, 'plannedEnd', 'Planned finish') },
    { id: 'seen', label: 'Seen', width: 120, value: (r) => (r.it ? STAGE_LABEL[itemStage(r.it)] : STAGE_LABEL.none) },
    { id: 'pace', label: 'Status', width: 210, value: (r) => (r.it ? PACE_LABEL[pace(r.it).kind] : PACE_LABEL.none), sort: (r) => (r.it ? -pace(r.it).days : 0), render: (r) => { const x = r.it ? pace(r.it) : { kind: 'none' as const, days: 0 }; return <Dot color={PACE_COLOR[x.kind]}>{paceText(x)}</Dot> } },
  ]
  return (
    <>
      <input ref={pick} hidden type="file" accept=".xlsx,.xls,.csv" aria-label="Excel file with work dates" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f) }} />
      {error && <Typography variant="body2" color="error" sx={{ mb: 1 }}>{error}</Typography>}
      <DataTable id="dates" title={`Work dates ${p.name}`} cols={cols} rows={rows} rowKey={(r) => r.id} quick={['building', 'floor', 'work', 'pace']} sort={[{ col: 'floor', dir: 'asc' }]} offset={450} empty="No floors here."
        actions={(r) => (r.it ? <IconBtn label="Pictures and dates seen" onClick={() => openItem(r.it!.id)}><PhotoLibraryOutlinedIcon /></IconBtn> : null)}
        right={<><InfoTip label="About: work dates">Type a date in the table, or bring all of them from Excel. "Running over" means the work is still going on after its planned finish. What was really seen comes from the walks and never changes here.</InfoTip>
          {canEdit && <Button variant="contained" startIcon={<UploadFileRoundedIcon />} onClick={() => pick.current?.click()}>From Excel</Button>}
          <MoreMenu label="More for work dates" items={[{ label: 'Download these dates as Excel, to fill in', icon: <UploadFileRoundedIcon />, onClick: sample }]} /></>} />
      {file && <ImportSheet p={p} file={file} onSwap={async () => setFile({ ...file, swap: !file.swap, rows: await readPlanFile(file.data, p, !file.swap) })} onClose={() => setFile(null)} />}
    </>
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

/* ================================================================ planned walks */
export function Contact({ username, text }: { username: string; text: string }) {
  const u = person(username)
  const phone = u?.phone?.replace(/[^\d+]/g, '')
  if (!u) return <Typography variant="body2" color="textSecondary">Nobody chosen</Typography>
  if (!phone && !u.email) return <Tooltip title="Add a phone number or email in Administration"><Typography variant="body2" color="textSecondary" noWrap>No phone or email saved</Typography></Tooltip>
  const open = (url: string) => window.open(url, '_blank', 'noopener')
  return (
    <Stack direction="row" spacing={0.5}>
      {phone && <IconBtn label={`Call ${u.displayName}`} onClick={() => { window.location.href = `tel:${phone}` }}><CallOutlinedIcon /></IconBtn>}
      {phone && <IconBtn label={`WhatsApp ${u.displayName}`} onClick={() => open(`https://wa.me/${phone.replace(/^\+/, '')}?text=${encodeURIComponent(text)}`)}><WhatsAppIcon /></IconBtn>}
      {u.email && <IconBtn label={`Email ${u.displayName}`} onClick={() => { window.location.href = `mailto:${u.email}?subject=${encodeURIComponent('Site walk')}&body=${encodeURIComponent(text)}` }}><MailOutlineRoundedIcon /></IconBtn>}
    </Stack>
  )
}
export const missedText = (p: Project, d: DueWalk) => `The walk "${d.plan.name}" at ${p.name} on ${fmtDay(d.date)} was missed${d.missed.length < d.total ? ` on ${d.missed.length} of ${d.total} floors` : ''}. When can you walk it?`

/** Setup: who walks what, and when. */
export function WalkPlanSetup({ p }: { p: Project }) {
  const { canEdit } = useMe()
  const plans = docsOf(useDocs(), p.id, 'plan')
  const [edit, setEdit] = useState<WalkPlan | null>(null)
  const add = canEdit && <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setEdit({ kind: 'plan', id: newId('plan'), siteId: p.id, name: '', levels: [], who: '', days: [1], from: today() })}>Plan a walk</Button>
  const cols: Col<WalkPlan>[] = [
    { id: 'name', label: 'Walk', width: 200, value: (x) => x.name, render: (x) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{x.name}</Typography> },
    { id: 'who', label: 'Person', width: 180, value: (x) => person(x.who)?.displayName ?? 'Nobody chosen' },
    { id: 'days', label: 'Days', width: 220, value: (x) => (x.days.length === 7 ? 'Every day' : x.days.map((d) => DAYS[d]).join(', ')) },
    { id: 'floors', label: 'Floors and sections', width: 280, value: (x) => (x.levels.length ? planLevels(p, x).map(({ l }) => l.name).join(', ') : 'All with a drawing') },
    { id: 'from', label: 'From', type: 'date', width: 120, value: (x) => x.from, text: (x) => fmtDay(x.from) },
    { id: 'until', label: 'Until', type: 'date', width: 120, value: (x) => x.until ?? '', text: (x) => (x.until ? fmtDay(x.until) : '') },
  ]
  return (
    <>
      {plans.length ? <DataTable id="plans" title={`Planned walks ${p.name}`} cols={cols} rows={plans} rowKey={(x) => x.id} onOpen={canEdit ? setEdit : undefined} offset={400} empty="" right={add} />
        : <EmptyPage icon={<EventRepeatRoundedIcon />} title="No planned walks" text="Anyone can walk any time. Plan a walk only if a floor must be recorded on fixed days. Time Machine then shows who missed it, with buttons to contact them." action={add} />}
      {edit && <PlanSheet p={p} first={edit} onClose={() => setEdit(null)} />}
    </>
  )
}

/** Time Machine: which planned walks were done, and who missed one. */
export function WalkPlanPage({ p }: { p: Project }) {
  const docs = useDocs()
  const walks = useWalks().walks
  const due = useMemo(() => dueWalks(p, docs, walks, 30), [p, docs, walks])
  if (!docsOf(docs, p.id, 'plan').length) return <EmptyPage icon={<EventRepeatRoundedIcon />} title="No planned walks" text="Anyone can walk any time. When walks are planned, you see here who did them, who missed one, and how to contact them." action={<SetupButton site={p.id} page="plan" label="Plan walks in Setup" main />} />
  const state = { done: { t: 'Done', c: S.success, o: 2 }, missed: { t: 'Missed', c: S.danger, o: 0 }, today: { t: 'Due today', c: S.info, o: 1 } } as const
  const cols: Col<DueWalk>[] = [
    { id: 'state', label: 'Status', width: 130, value: (d) => state[d.state].t, sort: (d) => state[d.state].o, render: (d) => <Dot color={state[d.state].c}>{state[d.state].t}</Dot> },
    { id: 'date', label: 'Date', type: 'date', width: 130, value: (d) => d.date, text: (d) => fmtDay(d.date) },
    { id: 'plan', label: 'Walk', width: 170, value: (d) => d.plan.name },
    { id: 'who', label: 'Person', width: 170, value: (d) => person(d.plan.who)?.displayName ?? 'Nobody chosen' },
    { id: 'floors', label: 'Floors walked', width: 120, value: (d) => d.total - d.missed.length, type: 'number', text: (d) => `${d.total - d.missed.length} of ${d.total}` },
    { id: 'missed', label: 'Not walked', width: 260, value: (d) => d.missed.map((m) => m.name).join(', ') },
    { id: 'contact', label: 'Contact', width: 170, visual: true, value: () => '', render: (d) => (d.state === 'missed' ? <Contact username={d.plan.who} text={missedText(p, d)} /> : null) },
  ]
  return <DataTable id="due" title={`Planned walks ${p.name}`} cols={cols} rows={due} rowKey={(d) => `${d.plan.id}${d.date}`} quick={['state', 'who']} sort={[{ col: 'date', dir: 'desc' }]} offset={355} empty="Nothing was due in the last 30 days."
    right={<InfoTip label="About: planned walks">A floor or section counts as walked when anybody recorded it on that day. Walks without a plan are always allowed.</InfoTip>} />
}
function PlanSheet({ p, first, onClose }: { p: Project; first: WalkPlan; onClose: () => void }) {
  const [d, set] = useState(first)
  const old = !!useDocs().find((x) => x.id === first.id)
  const ok = d.name.trim() && d.days.length && (!d.until || d.until >= d.from)
  return (
    <Sheet open title={old ? 'Planned walk' : 'Plan a walk'} sub={p.name} onClose={onClose} actions={<>
      {old && <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} onClick={async () => { onClose(); if (await askConfirm(`Delete ${d.name}?`, 'The walks already made stay.', 'Delete')) docActions.remove(d.id) }} sx={{ mr: 'auto' }}>Delete</Button>}
      <Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!ok} onClick={() => { docActions.put({ ...d, name: d.name.trim() }); onClose() }}>Save</Button></>}>
      <TextField size="small" label="Name" placeholder="Weekly walk" value={d.name} onChange={(e) => set({ ...d, name: e.target.value })} autoFocus />
      <PersonField label="Who walks" value={d.who} onChange={(who) => set({ ...d, who })} />
      <FloorsField p={p} label="Floors and sections" empty="All with a drawing" value={d.levels} onChange={(levels) => set({ ...d, levels })} />
      <DayPicker value={d.days} onChange={(days) => set({ ...d, days })} />
      <Stack direction="row" spacing={1.5}>
        <TextField size="small" type="date" label="From" value={d.from} onChange={(e) => e.target.value && set({ ...d, from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />
        <TextField size="small" type="date" label="Until (optional)" value={d.until ?? ''} onChange={(e) => set({ ...d, until: e.target.value || undefined })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />
      </Stack>
      <Box sx={softBox}><Typography variant="body2">No reminder is sent yet. A missed walk appears in Time Machine, also under Today, with buttons to contact the person.</Typography></Box>
    </Sheet>
  )
}
