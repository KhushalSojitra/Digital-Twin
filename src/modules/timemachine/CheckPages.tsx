import { useMemo, useState } from 'react'
import { Box, Button, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ChecklistRoundedIcon from '@mui/icons-material/ChecklistRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import { TOKENS } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import InfoTip from '../tickets/InfoTip'
import { DataTable, type Col } from './DataTable'
import { EmptyPage, Sheet, softBox, useMe } from './pageParts'
import type { Project } from './projectData'
import { checkRows, pointsLeft, docActions, docsOf, newId, STARTERS, useDocs, type Answer, type Check, type Checklist, type CheckRow } from './siteData'
import { IconBtn } from './tmWizard'
import { WorkTypesSheet } from './SetupSheets'
import { Dot } from './WalksTable'
import { fmtDay, tradeLabel, tradesOf, useWork } from './workData'
import { SetupButton } from './setupLink'
import { openItem, useNav } from './workNav'

const S = TOKENS.status
export const CHECK_STATE: Record<CheckRow['state'], { t: string; c: string; o: number }> = { gap: { t: 'Started without all checks', c: S.danger, o: 0 }, bad: { t: 'Checked: not OK', c: S.warning, o: 1 }, open: { t: 'To be checked', c: TOKENS.data.neutral, o: 2 }, ok: { t: 'Checked: all OK', c: S.success, o: 3 } }
const whenText = (r: { list: Checklist }) => (r.list.when === 'before' ? `Before ${tradeLabel(r.list.trade).toLowerCase()} starts` : `When ${tradeLabel(r.list.trade).toLowerCase()} is done`)
const key = (r: CheckRow) => `${r.list.id}|${r.levelId}`

/** Setup: the lists themselves. */
export function ChecklistSetup({ p }: { p: Project }) {
  const { canEdit } = useMe()
  const lists = docsOf(useDocs(), p.id, 'list')
  const [edit, setEdit] = useState<Checklist | null>(null)
  const [gear, setGear] = useState(false)
  const fresh = () => setEdit({ kind: 'list', id: newId('list'), siteId: p.id, name: '', trade: tradesOf(p.id)[0].id, when: 'before', items: [{ id: newId('i'), text: '' }] })
  const starters = () => STARTERS.forEach((s) => { const id = newId('list'); docActions.put({ kind: 'list', id, siteId: p.id, name: s.name, trade: s.trade, when: s.when, items: s.items.map((text, i) => ({ id: `${id}-${i}`, text })) }) })
  const cols: Col<Checklist>[] = [
    { id: 'name', label: 'Checklist', width: 220, value: (l) => l.name, render: (l) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{l.name}</Typography> },
    { id: 'work', label: 'Work', width: 150, value: (l) => tradeLabel(l.trade) },
    { id: 'when', label: 'When', width: 180, value: (l) => (l.when === 'before' ? 'Before the work starts' : 'When the work is done') },
    { id: 'points', label: 'What is checked', width: 520, value: (l) => l.items.map((i) => i.text).join(' · ') },
  ]
  return (
    <>
      {lists.length ? <DataTable id="lists" title={`Checklists ${p.name}`} cols={cols} rows={lists} rowKey={(l) => l.id} onOpen={canEdit ? setEdit : undefined} offset={400} empty="" what="Checklists" quick={['work', 'when']} gear={{ label: 'Types of work', onClick: () => setGear(true) }} right={canEdit && <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={fresh}>Checklist</Button>} />
        : <EmptyPage icon={<ChecklistRoundedIcon />} title="No checklists yet" text="A checklist says what must be ticked before a work starts, for example before plaster. It is then filled in Time Machine, on every floor." action={canEdit && <Stack direction="row" spacing={1}><Button variant="contained" onClick={starters}>Use 3 ready lists</Button><Button onClick={fresh}>Make my own</Button></Stack>} />}
      {gear && <WorkTypesSheet p={p} onClose={() => setGear(false)} />}
      {edit && <ListSheet p={p} first={edit} onClose={() => setEdit(null)} />}
    </>
  )
}

/** Time Machine: checklists per floor, filled and watched. A gap = the walks show work moving on although its list is not finished. */
export function ChecksPage({ p }: { p: Project }) {
  const docs = useDocs(), w = useWork(), nav = useNav()
  const rows = useMemo(() => checkRows(p, docs, w.items), [p, docs, w])
  const [open, setOpen] = useState<string | null>(nav.open ?? null)
  const row = rows.find((r) => key(r) === open)
  if (!docsOf(docs, p.id, 'list').length) return <EmptyPage icon={<ChecklistRoundedIcon />} title="No checklists yet" text="With checklists, this page shows what is ticked on every floor, and warns when a walk shows work that went ahead without its check." action={<SetupButton site={p.id} page="lists" label="Make checklists in Setup" main />} />
  const gaps = rows.filter((r) => r.state === 'gap').length
  const cols: Col<CheckRow>[] = [
    { id: 'building', label: 'Building', width: 130, value: (r) => r.building, sort: (r) => r.order, hidden: p.buildings.length < 2 },
    { id: 'floor', label: 'Floor', width: 140, value: (r) => r.level, sort: (r) => r.order },
    { id: 'list', label: 'Checklist', width: 180, value: (r) => r.list.name, render: (r) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{r.list.name}</Typography> },
    { id: 'state', label: 'Status', width: 210, value: (r) => CHECK_STATE[r.state].t, sort: (r) => CHECK_STATE[r.state].o, render: (r) => <Dot color={CHECK_STATE[r.state].c}>{CHECK_STATE[r.state].t}</Dot> },
    { id: 'done', label: 'Points checked', type: 'number', width: 130, value: (r) => r.done, text: (r) => `${r.done} of ${r.list.items.length}` },
    { id: 'left', label: 'Still open', width: 420, value: pointsLeft },
  ]
  return (
    <Stack spacing={1}>
      <Typography variant="body2">Before a work hides something (plaster covers pipes and wires), a person on site checks a few points. Click a floor to tick them. Red: work started, but not all points are OK. <InfoTip label="About: started without all checks">Found by comparing the checklist with what the walks show. No AI is used yet. Once a vision model is connected, its marks go through the same comparison, so this appears without a person marking the work.</InfoTip></Typography>
      <DataTable id="checks" title={`Checklists ${p.name}`} cols={cols} rows={rows} rowKey={key} onOpen={(r) => setOpen(key(r))} quick={['building', 'list', 'state']} sort={[{ col: 'state', dir: 'asc' }]} offset={340} empty="No floors here."
        what="Checklists" below={() => (gaps ? <Dot color={S.danger}>{gaps} started without all checks</Dot> : null)} />
      {row && <CheckSheet p={p} row={row} check={docsOf(docs, p.id, 'check').find((c) => c.listId === row.list.id && c.levelId === row.levelId)} onClose={() => setOpen(null)} />}
    </Stack>
  )
}

const ANSWERS: { v: Answer; t: string }[] = [{ v: 'yes', t: 'OK' }, { v: 'no', t: 'Not OK' }, { v: 'na', t: 'Not needed' }]
function CheckSheet({ p, row, check, onClose }: { p: Project; row: CheckRow; check?: Check; onClose: () => void }) {
  const { name, canEdit } = useMe()
  return (
    <Sheet open title={`${row.list.name} · ${row.level}`} sub={whenText(row)} onClose={onClose} actions={<><Button onClick={() => { onClose(); openItem(`${p.id}|${row.levelId}|${row.list.trade}`) }}>See the work in pictures</Button><Button variant="contained" onClick={onClose}>Done</Button></>}>
      {row.state === 'gap' && <Box sx={softBox}><Typography variant="body2"><strong>{tradeLabel(row.list.trade)} {row.list.when === 'before' ? 'has already started' : 'is already done'} here</strong> (seen on a walk). Please check the points that are still open or not OK.</Typography></Box>}
      {row.list.items.map((i) => {
        const a = check?.answers[i.id]
        const put = (v: Partial<{ a: Answer; note: string }>) => { const next = { a: v.a ?? a?.a, note: v.note ?? a?.note }; if (next.a) docActions.answer(p.id, row.list.id, row.levelId, i.id, { a: next.a, note: next.note || undefined, by: name }) }
        return (
          <Box key={i.id}>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="body2" sx={{ flex: 1, minWidth: 180 }}>{i.text}</Typography>
              <ToggleButtonGroup size="small" exclusive disabled={!canEdit} value={a?.a ?? null} aria-label={i.text} onChange={(_, v: Answer | null) => (v ? put({ a: v }) : docActions.answer(p.id, row.list.id, row.levelId, i.id, null))}>
                {ANSWERS.map((x) => <ToggleButton key={x.v} value={x.v} sx={{ px: 1.25 }}>{x.t}</ToggleButton>)}
              </ToggleButtonGroup>
            </Stack>
            {a && <Typography variant="caption" color="textSecondary">{a.by}, {fmtDay(a.at)}</Typography>}
            {a?.a === 'no' && <TextField key={a.note ?? ''} fullWidth size="small" variant="standard" placeholder="What is wrong?" defaultValue={a.note ?? ''} disabled={!canEdit} onBlur={(e) => e.target.value.trim() !== (a.note ?? '') && put({ note: e.target.value.trim() })} slotProps={{ htmlInput: { 'aria-label': `What is wrong: ${i.text}` } }} />}
          </Box>
        )
      })}
    </Sheet>
  )
}

/** "Before plaster": the name says when and which work, so nobody types it. */
const autoName = (d: Checklist) => `${d.when === 'before' ? 'Before' : 'After'} ${tradeLabel(d.trade).toLowerCase()}`
function ListSheet({ p, first, onClose }: { p: Project; first: Checklist; onClose: () => void }) {
  const [d, set] = useState(first)
  const [gear, setGear] = useState(false)
  useWork() // a type added behind the gear can be chosen at once
  const old = useDocs().some((x) => x.id === first.id)
  const items = d.items.filter((i) => i.text.trim())
  return (
    <Sheet open title={old ? first.name : 'New checklist'} sub={`Used on every floor of ${p.name}`} gear={{ label: 'Types of work', onClick: () => setGear(true) }} onClose={onClose} actions={<>
      {old && <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} sx={{ mr: 'auto' }} onClick={async () => { onClose(); if (await askConfirm(`Delete ${d.name}?`, 'Its answers on every floor are deleted too.', 'Delete')) docActions.remove(d.id) }}>Delete</Button>}
      <Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!items.length || !tradesOf(p.id).some((t) => t.id === d.trade)} onClick={() => { docActions.put({ ...d, name: !first.name || first.name === autoName(first) ? autoName(d) : first.name, items }); onClose() }}>Save</Button></>}>
      <Stack direction="row" spacing={1.5}>
        <TextField select size="small" label="When" value={d.when} onChange={(e) => set({ ...d, when: e.target.value as Checklist['when'] })} sx={{ flex: 1 }}><MenuItem value="before">Before the work starts</MenuItem><MenuItem value="after">When the work is done</MenuItem></TextField>
        <TextField select size="small" label="Type of work" value={tradesOf(p.id).some((t) => t.id === d.trade) ? d.trade : ''} onChange={(e) => set({ ...d, trade: e.target.value })} sx={{ flex: 1 }}>{tradesOf(p.id).map((t) => <MenuItem key={t.id} value={t.id}>{t.label}</MenuItem>)}</TextField>
      </Stack>
      <Stack spacing={1}>
        {d.items.map((i, n) => (
          <Stack key={i.id} direction="row" spacing={1}>
            <TextField size="small" fullWidth placeholder="What must be checked" value={i.text} onChange={(e) => set({ ...d, items: d.items.map((x) => (x.id === i.id ? { ...x, text: e.target.value } : x)) })} slotProps={{ htmlInput: { 'aria-label': `Check ${n + 1}` } }} />
            <IconBtn label="Remove this line" onClick={() => set({ ...d, items: d.items.filter((x) => x.id !== i.id) })}><DeleteOutlineRoundedIcon /></IconBtn>
          </Stack>
        ))}
        <Button size="small" startIcon={<AddRoundedIcon />} sx={{ alignSelf: 'flex-start' }} onClick={() => set({ ...d, items: [...d.items, { id: newId('i'), text: '' }] })}>Add a line</Button>
      </Stack>
      {gear && <WorkTypesSheet p={p} onClose={() => setGear(false)} />}
    </Sheet>
  )
}
