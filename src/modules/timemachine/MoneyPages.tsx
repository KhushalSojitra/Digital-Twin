import { useMemo, useState } from 'react'
import { alpha, Autocomplete, Box, Button, Chip, Stack, TextField, Tooltip, Typography } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import EngineeringOutlinedIcon from '@mui/icons-material/EngineeringOutlined'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import CallOutlinedIcon from '@mui/icons-material/CallOutlined'
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded'
import { TOKENS, readable } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import InfoTip from '../tickets/InfoTip'
import { askable, basisOf, billSays, checkBill, checkWork, lineText, newSince, unsure, type Line } from './billCheck'
import { AskCheck, LINE_COLOR, LineResult, NextStep, useCheckWith } from './ClaimCheck'
import { DataTable, type Col } from './DataTable'
import { MarkCheck } from './MarkCheck'
import { EmptyPage, Sheet, softBox, useMe } from './pageParts'
import { allLevels, type Project } from './projectData'
import { BILL_LABEL, contractorsOf, docActions, docsOf, newId, unchecked, useDocs, type Bill, type BillState } from './siteData'
import { IconBtn } from './tmWizard'
import { Dot } from './WalksTable'
import { fmtDay, itemPlace, itemShare, itemStage, pace, today, tradeLabel, tradesOf, useWork, workActions, type WorkItem } from './workData'
import { SetupButton } from './setupLink'
import { goTo, openItem, useNav } from './workNav'
import { PACE_COLOR, paceText } from './PlanPages'

const S = TOKENS.status
export const BILL_COLOR: Record<BillState, string> = { open: TOKENS.data.neutral, pay: S.success, hold: S.warning, reject: S.danger }
const workName = (i: WorkItem) => `${tradeLabel(i.trade)} · ${itemPlace(i).level}`

/* ================================================================ contractors */
/** Works said briefly: "Tiling: all floors", "Painting: Floor 1, Floor 2". */
function given(p: Project, its: { levelId: string; trade: string }[]) {
  const levels = allLevels(p)
  const name = ({ b, l }: (typeof levels)[number]) => (p.buildings.length > 1 ? `${b.name} ${l.name}` : l.name)
  return [...new Set(its.map((i) => i.trade))].map((trade) => { const on = new Set(its.filter((i) => i.trade === trade).map((i) => i.levelId)), names = levels.filter((x) => on.has(x.l.id)).map(name); return { trade, names, t: `${tradeLabel(trade)}: ${names.length === levels.length && names.length > 1 ? 'all floors' : names.length > 3 ? `${names.length} floors` : names.join(', ')}` } })
}
/** Time Machine: how each contractor is doing. They are set up with the work list (WorkSetup). */
export function ContractorsPage({ p }: { p: Project }) {
  const docs = useDocs(), w = useWork()
  const all = useMemo(() => contractorsOf(p, docs, w.items), [p, docs, w])
  const [open, setOpen] = useState<string | null>(null)
  const rows = all.map((c) => ({ ...c, done: c.its.length ? Math.round((c.its.reduce((n, i) => n + itemShare(i), 0) / c.its.length) * 100) : null, now: c.its.filter((i) => itemStage(i) === 'active').length, late: c.its.filter((i) => ['late', 'over'].includes(pace(i).kind)).length }))
  type Row = (typeof rows)[number]
  const cols: Col<Row>[] = [
    { id: 'name', label: 'Contractor', width: 200, value: (r) => r.name, render: (r) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{r.name}</Typography> },
    { id: 'works', label: 'Works', type: 'number', width: 80, value: (r) => r.its.length },
    { id: 'done', label: 'Done %', type: 'number', width: 90, value: (r) => r.done, text: (r) => (r.done === null ? '' : `${r.done}%`) },
    { id: 'now', label: 'In progress', type: 'number', width: 100, value: (r) => r.now, text: (r) => (r.now ? String(r.now) : '') },
    { id: 'late', label: 'Late', type: 'number', width: 90, value: (r) => r.late, text: (r) => (r.late ? String(r.late) : ''), render: (r) => (r.late ? <Dot color={S.danger}>{r.late}</Dot> : '—') },
    { id: 'person', label: 'Contact person', width: 160, value: (r) => r.doc?.person ?? '', hidden: !all.some((c) => c.doc?.person) },
    { id: 'phone', label: 'Phone', width: 150, value: (r) => r.doc?.phone ?? '', hidden: !all.some((c) => c.doc?.phone) },
    { id: 'email', label: 'Email', width: 220, value: (r) => r.doc?.email ?? '', hidden: !all.some((c) => c.doc?.email) },
  ]
  const row = all.find((c) => c.name === open)
  return (
    <>
      {all.length ? <DataTable id="contractors" title={`Contractors ${p.name}`} cols={cols} rows={rows} rowKey={(r) => r.name} onOpen={(r) => setOpen(r.name)} sort={[{ col: 'late', dir: 'desc' }]} offset={355} empty="" what="Contractors" />
        : <EmptyPage icon={<EngineeringOutlinedIcon />} title="No contractors yet" text="The works and delays of each contractor are shown here." action={<SetupButton site={p.id} page="dates" label="Add contractors in Setup" main />} />}
      {row && <ContractorSheet p={p} c={row} onClose={() => setOpen(null)} />}
    </>
  )
}
export function ContractorSheet({ setup, p, c, onClose, onSaved }: { onSaved?: (name: string | null) => void; setup?: boolean; p: Project; c?: ReturnType<typeof contractorsOf>[number]; onClose: () => void }) {
  const { canEdit } = useMe()
  const docs = useDocs()
  const taken = contractorsOf(p, docs, useWork().items).map((x) => x.name.toLowerCase()).filter((x) => x !== c?.name.toLowerCase())
  const [name, setName] = useState(c?.name ?? ''), [person, setPerson] = useState(c?.doc?.person ?? ''), [phone, setPhone] = useState(c?.doc?.phone ?? ''), [email, setEmail] = useState(c?.doc?.email ?? '')
  const w = useWork()
  const key = (i: { levelId: string; trade: string }) => `${i.levelId}|${i.trade}`
  const [works, setWorks] = useState(() => (c?.its ?? []).map((i) => ({ levelId: i.levelId, trade: i.trade })))
  const [kinds, setKinds] = useState<string[]>([]), [floors, setFloors] = useState<string[]>([])
  const levels = allLevels(p)
  const now = new Map(w.items.filter((i) => i.projectId === p.id).map((i) => [key(i), i.contractor]))
  const taking = works.filter((i) => { const o = now.get(key(i)); return !!o && o.toLowerCase() !== (c?.name ?? '').toLowerCase() })
  const from = [...new Set(taking.map((i) => now.get(key(i))!))]
  const give = () => { const add = kinds.flatMap((trade) => levels.filter(({ l }) => !floors.length || floors.includes(l.id)).map(({ l }) => ({ levelId: l.id, trade }))); setWorks([...works, ...add.filter((x) => !works.some((y) => key(y) === key(x)))]); setKinds([]); setFloors([]) }
  const save = () => {
    docActions.put({ kind: 'contractor', id: c?.doc?.id ?? newId('con'), siteId: p.id, name: name.trim(), person: person.trim(), phone: phone.trim(), email: email.trim() })
    const old = c?.its ?? []
    const renamed = !!c && c.name !== name.trim()
    if (renamed) for (const b of docsOf(docs, p.id, 'bill')) if (b.contractor.toLowerCase() === c.name.toLowerCase()) docActions.put({ ...b, contractor: name.trim() })
    const changes = [...works.filter((x) => renamed || !old.some((y) => key(y) === key(x))).map((x) => ({ ...x, patch: { contractor: name.trim() } })), ...old.filter((x) => !works.some((y) => key(y) === key(x))).map((x) => ({ levelId: x.levelId, trade: x.trade, patch: { contractor: '' } }))]
    if (changes.length) workActions.setMany(p, changes)
    onSaved?.(name.trim())
    onClose()
  }
  const twin = taken.includes(name.trim().toLowerCase())
  return (
    <Sheet open wide={setup || !!c?.its.length} title={c?.name ?? 'New contractor'} sub={p.name} onClose={onClose} actions={<>
      {setup && c && !c.its.length && c.doc && canEdit && <Button color="error" sx={{ mr: 'auto' }} onClick={() => { docActions.remove(c.doc!.id); onSaved?.(null); onClose() }}>Delete</Button>}
      {!setup && <Button variant="contained" onClick={onClose}>Close</Button>}
      {setup && <Button variant="contained" disabled={!canEdit || !name.trim() || twin || kinds.length > 0} onClick={save}>Save</Button>}</>}>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        {setup && <TextField size="small" label="Company" value={name} error={twin} helperText={twin ? 'Already in the list' : undefined} onChange={(e) => setName(e.target.value)}  sx={c ? undefined : { flex: 1 }} />}
        {!setup && <Typography variant="body2" sx={{ flex: 1 }}>{[c?.doc?.person, c?.doc?.phone, c?.doc?.email].filter(Boolean).join(' · ') || 'No contact details yet'}</Typography>}
        {setup && c && <><TextField size="small" label="Contact person" value={person} onChange={(e) => setPerson(e.target.value)} />
        <TextField size="small" label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <TextField size="small" label="Email" value={email} onChange={(e) => setEmail(e.target.value)} /></>}
        {c?.doc?.phone && <IconBtn label={`Call ${c.name}`} onClick={() => { window.location.href = `tel:${c.doc!.phone.replace(/[^\d+]/g, '')}` }}><CallOutlinedIcon /></IconBtn>}
        {c?.doc?.email && <IconBtn label={`Email ${c.name}`} onClick={() => { window.location.href = `mailto:${c.doc!.email}` }}><MailOutlineRoundedIcon /></IconBtn>}
      </Stack>
      {setup && (
        <Box sx={softBox}>
          <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium, mb: 1 }}>Works given to them</Typography>
          <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
            {given(p, works).map((g) => <Tooltip key={g.trade} title={g.names.join(', ')}><Chip label={g.t} onDelete={canEdit ? () => setWorks(works.filter((x) => x.trade !== g.trade)) : undefined} /></Tooltip>)}
            {!works.length && <Typography variant="body2" color="textSecondary">None yet. Choose the work and the floors, then press Give.</Typography>}
          </Stack>
          {canEdit && <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Autocomplete multiple disableCloseOnSelect size="small" limitTags={2} sx={{ flex: 1 }} options={tradesOf(p.id).map((t) => t.id)} value={kinds} getOptionLabel={tradeLabel} onChange={(_, v) => setKinds(v)} renderInput={(q) => <TextField {...q} label="Work" />} />
            <Autocomplete multiple disableCloseOnSelect size="small" limitTags={2} sx={{ flex: 1 }} options={levels} groupBy={p.buildings.length > 1 ? (o) => o.b.name : undefined} value={levels.filter(({ l }) => floors.includes(l.id))} getOptionKey={(o) => o.l.id} getOptionLabel={(o) => o.l.name} isOptionEqualToValue={(x, y) => x.l.id === y.l.id} onChange={(_, v) => setFloors(v.map((x) => x.l.id))} renderInput={(q) => <TextField {...q} label="Floors" placeholder={floors.length ? '' : 'All floors'} slotProps={{ ...q.slotProps, inputLabel: { ...q.slotProps?.inputLabel, shrink: true } }} />} />
            <Button variant="outlined" disabled={!kinds.length} onClick={give} sx={{ height: 40 }}>Give</Button>
          </Stack>}
          {taking.length > 0 && <Typography variant="body2" sx={{ mt: 1, color: (t) => readable(S.warning, t.palette.mode) }}>{taking.length} of these work{taking.length === 1 ? '' : 's'} now belong{taking.length === 1 ? 's' : ''} to {from.join(', ')}. Saving moves {taking.length === 1 ? 'it' : 'them'}.</Typography>}
        </Box>
      )}
      {!setup && c && <Box>{[...c.its].sort((a, b) => pace(b).days - pace(a).days).map((i) => (
        <Stack key={i.id} direction="row" spacing={2} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openItem(i.id)} onClick={() => openItem(i.id)} sx={{ py: 1, borderBottom: 1, borderColor: 'divider', cursor: 'pointer', alignItems: 'center' }}>
          <Typography variant="body2" sx={{ flex: 1, fontWeight: TOKENS.weight.medium }}>{workName(i)}</Typography>
          <Typography variant="body2" sx={{ width: 60, textAlign: 'right' }}>{Math.round(itemShare(i) * 100)}%</Typography>
          <Typography variant="body2" color="textSecondary" sx={{ width: 230 }}>{i.plannedStart ? `${fmtDay(i.plannedStart)} to ${fmtDay(i.plannedEnd)}` : 'No dates'}</Typography>
          <Box sx={{ width: 210 }}><Dot color={PACE_COLOR[pace(i).kind]}>{paceText(pace(i))}</Dot></Box>
        </Stack>))}</Box>}
    </Sheet>
  )
}

/* ================================================================ bill check */
export function BillsPage({ p }: { p: Project }) {
  const { canEdit } = useMe()
  const docs = useDocs(), nav = useNav(), c = useCheckWith(p)
  const bills = docsOf(docs, p.id, 'bill')
  const [open, setOpen] = useState<string | null>(nav.open ?? null)
  const [adding, setAdding] = useState(false)
  const rows = useMemo(() => docsOf(c.docs, p.id, 'bill').map((b) => { const lines = checkBill(b, c); return { b, says: billSays(lines), again: newSince(b, lines).length > 0 } }), [c, p.id])
  type Row = (typeof rows)[number]
  const cols: Col<Row>[] = [
    { id: 'no', label: 'Bill', width: 120, value: (r) => r.b.no, render: (r) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{r.b.no}</Typography> },
    { id: 'contractor', label: 'Contractor', width: 190, value: (r) => r.b.contractor },
    { id: 'date', label: 'Date', type: 'date', width: 120, value: (r) => r.b.date, text: (r) => fmtDay(r.b.date) },
    { id: 'works', label: 'Works', type: 'number', width: 80, value: (r) => r.b.lines.length },
    { id: 'check', label: 'Against the walks', width: 300, value: (r) => r.says.text, render: (r) => <Dot color={{ bad: S.danger, unsure: S.warning, ok: S.success }[r.says.kind]}>{r.says.text}</Dot> },
    { id: 'decision', label: 'Decision', width: 170, value: (r) => BILL_LABEL[r.b.decision], render: (r) => <Dot color={BILL_COLOR[r.b.decision]}>{BILL_LABEL[r.b.decision]}{r.again ? ' · look again' : ''}</Dot> },
  ]
  const add = canEdit && <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setAdding(true)}>Bill</Button>
  const bill = bills.find((b) => b.id === open)
  return (
    <>
      {bills.length ? <DataTable id="bills" title={`Bills ${p.name}`} cols={cols} rows={rows} rowKey={(r) => r.b.id} onOpen={(r) => setOpen(r.b.id)} quick={['contractor', 'decision']} sort={[{ col: 'date', dir: 'desc' }]} offset={355} empty="" what="Bills" info={<InfoTip label="About: bill check">Compares what a bill says is done with what was seen done on the walks. "Not sure yet" means the record cannot answer: the last walk is too old, or a newer one was not checked. A person decides. No money is paid from here.</InfoTip>} right={add} />
        : <EmptyPage icon={<ReceiptLongOutlinedIcon />} title="No bills yet" text="Enter what a bill claims. You then see, work by work, how much was really seen done on the walks before anyone pays." action={add} />}
      {bill && <BillSheet p={p} b={bill} onClose={() => setOpen(null)} />}
      {adding && <NewBill p={p} onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); setOpen(id) }} />}
    </>
  )
}
function NewBill({ p, onClose, onSaved }: { p: Project; onClose: () => void; onSaved: (id: string) => void }) {
  const w = useWork(), docs = useDocs(), c = useCheckWith(p)
  const names = contractorsOf(p, docs, w.items).map((c) => c.name)
  const [who, setWho] = useState(''), [no, setNo] = useState(''), [date, setDate] = useState(today())
  const [lines, setLines] = useState<{ itemId: string; claimed: number }[]>([])
  const mine = w.items.filter((i) => i.projectId === p.id), theirs = mine.filter((i) => i.contractor.toLowerCase() === who.toLowerCase())
  const pick = theirs.length ? theirs : mine
  const twin = docsOf(docs, p.id, 'bill').some((b) => b.no.toLowerCase() === no.trim().toLowerCase() && b.contractor.toLowerCase() === who.trim().toLowerCase())
  return (
    <Sheet open title="New bill" sub={p.name} onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!who.trim() || !no.trim() || !lines.length || twin} onClick={() => { const id = newId('bill'); docActions.put({ kind: 'bill', id, siteId: p.id, contractor: who.trim(), no: no.trim(), date, amount: '', lines, decision: 'open' }); onSaved(id) }}>Check this bill</Button></>}>
      <Autocomplete freeSolo size="small" options={names} inputValue={who} onInputChange={(_, v) => { setWho(v); setLines([]) }} renderInput={(q) => <TextField {...q} label="Contractor" />} />
      <Stack direction="row" spacing={1.5}>
        <TextField size="small" label="Bill number" value={no} error={twin} helperText={twin ? 'This bill is already here' : undefined} onChange={(e) => setNo(e.target.value)} sx={{ flex: 1 }} />
        <TextField size="small" type="date" label="Date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />
      </Stack>
      <Autocomplete multiple disableCloseOnSelect size="small" limitTags={2} options={pick} value={lines.flatMap((l) => pick.find((i) => i.id === l.itemId) ?? [])} getOptionLabel={workName} getOptionKey={(i) => i.id} isOptionEqualToValue={(a, b) => a.id === b.id} onChange={(_, v) => setLines(v.map((i) => lines.find((l) => l.itemId === i.id) ?? { itemId: i.id, claimed: 100 }))} renderInput={(q) => <TextField {...q} label="Works on this bill" />} />
      {lines.map((l) => { const it = pick.find((i) => i.id === l.itemId)!, x = checkWork(it, l.claimed, date, c, { kind: 'bill', id: '', siteId: p.id, contractor: who, no, date, amount: '', lines, decision: 'open' }), t = lineText(x); return <Stack key={l.itemId} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}><Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2">{workName(it)}</Typography><Typography variant="caption" component="div" sx={{ color: (th) => readable(LINE_COLOR[x.state], th.palette.mode) }}>{x.last && x.state !== 'paid' ? `Seen ${x.seen}% · ` : ''}{t.head}. {t.why}</Typography></Box><TextField size="small" type="number" label="Says done %" value={l.claimed} onChange={(e) => setLines(lines.map((x) => (x.itemId === l.itemId ? { ...x, claimed: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } : x)))} sx={{ width: 130 }} /></Stack> })}
    </Sheet>
  )
}
function BillSheet({ p, b, onClose }: { p: Project; b: Bill; onClose: () => void }) {
  const { name, canEdit } = useMe()
  const w = useWork()
  const [note, setNote] = useState(b.note ?? '')
  const c = useCheckWith(p)
  const lines = useMemo(() => checkBill(b, c), [b, c])
  const [ask, setAsk] = useState<Line[] | null>(null)
  const doubt = lines.filter(unsure), toAsk = lines.filter((l) => ['never', 'part', 'old'].includes(l.state) && askable(l) && (!l.asked || l.asked.state === 'walked')), again = newSince(b, lines)
  const wait = lines.flatMap((l) => (l.item && unchecked(l.item).length ? [l.item] : []))
  const over = lines.some((l) => l.state !== 'ok')
  const decide = async (d: BillState) => {
    if (d === 'pay' && over && !note.trim()) return
    if (d !== b.decision) docActions.put({ ...b, decision: d, note: note.trim() || undefined, by: name, decidedAt: today(), basis: basisOf(lines) })
  }
  const prove = (it: WorkItem) => { const c = w.claims.find((x) => x.itemId === it.id); goTo({ tab: 'proof', project: p.id, open: b.id, claim: c?.id ?? workActions.addClaim({ itemId: it.id, title: `Bill ${b.no}: ${workName(it)}`, raisedBy: name, date: today(), says: 'done', verdict: 'open' }) }) }
  const why = (d: BillState) => (!canEdit ? 'Viewers cannot decide' : d !== 'open' && wait.length ? 'First say yes or no to the AI marks' : d === 'pay' && over && !note.trim() ? doubt.length ? 'Not everything is proven yet: check first, or write a note why you approve it' : 'The bill claims more than was seen: write a note first' : '')
  return (
    <Sheet open wide title={`Bill ${b.no}`} sub={`${b.contractor} · ${fmtDay(b.date)}`} onClose={onClose} actions={<>
      {canEdit && <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} sx={{ mr: 'auto' }} onClick={async () => { onClose(); if (await askConfirm(`Delete bill ${b.no}?`, 'The work record and proof stay.', 'Delete')) docActions.remove(b.id) }}>Delete</Button>}
      {(['reject', 'hold', 'pay'] as BillState[]).map((d) => <Tooltip key={d} title={why(d)}><span><Button variant={b.decision === d ? 'contained' : 'outlined'} disabled={!!why(d)} onClick={() => void decide(d)}>{BILL_LABEL[d]}</Button></span></Tooltip>)}</>}>
      {(doubt.length > 0 || again.length > 0) && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', px: 2, py: 1.25, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: (t) => alpha(S.warning, t.palette.mode === 'dark' ? 0.18 : 0.1) }}>
          <Typography variant="body2" sx={{ flex: 1 }}>{again.length > 0 && b.decision !== 'open' ? `Something new was seen since this bill was ${b.decision === 'hold' ? 'put on hold' : 'refused'}. Look again.` : `${doubt.length === lines.length ? (lines.length === 1 ? 'This work is' : 'These works are') : `${doubt.length} of ${lines.length} works ${doubt.length === 1 ? 'is' : 'are'}`} not sure yet. Check again before you decide.`}</Typography>
          {canEdit && toAsk.length > 1 && <Button variant="contained" size="small" onClick={() => setAsk(toAsk)}>Ask to check {toAsk.length}</Button>}
        </Stack>
      )}
      <Box>
        <Stack direction="row" spacing={2} sx={{ pb: 0.5, typography: 'caption', color: 'text.secondary' }}><Box sx={{ flex: 1 }}>Work</Box><Box sx={{ width: 70, textAlign: 'right' }}>Bill says</Box><Box sx={{ width: 70, textAlign: 'right' }}>Seen done</Box><Box sx={{ width: 320 }}>Result</Box><Box sx={{ width: 210 }} /></Stack>
        {lines.map((l, n) => (
          <Stack key={n} direction="row" spacing={2} sx={{ py: 1, borderTop: 1, borderColor: 'divider', alignItems: 'center' }}>
            <Typography variant="body2" sx={{ flex: 1, fontWeight: TOKENS.weight.medium }}>{l.item ? workName(l.item) : 'Work was removed'}</Typography>
            <Typography variant="body2" sx={{ width: 70, textAlign: 'right' }}>{l.claimed}%</Typography>
            <Typography variant="body2" sx={{ width: 70, textAlign: 'right' }}>{l.last ? `${l.seen}%` : '—'}</Typography>
            <Box sx={{ width: 320 }}><LineResult p={p} l={l} /></Box>
            <Stack direction="row" spacing={1} sx={{ width: 210, justifyContent: 'flex-end' }}><NextStep p={p} l={l} onAsk={() => setAsk([l])} />{l.item && <Button size="small" variant="outlined" onClick={() => prove(l.item!)}>Proof</Button>}</Stack>
          </Stack>
        ))}
      </Box>
      {wait.length > 0 && <Box sx={softBox}><Typography variant="body2" sx={{ mb: 1, fontWeight: TOKENS.weight.medium }}>AI marked this work. A person must say yes or no before a decision.</Typography><MarkCheck items={wait} /></Box>}
      <TextField size="small" label="Note" value={note} disabled={!canEdit} onChange={(e) => setNote(e.target.value)} onBlur={() => note.trim() !== (b.note ?? '') && docActions.put({ ...b, note: note.trim() || undefined })} />
      <Typography variant="body2" color="textSecondary">{b.decision === 'open' ? 'Not decided yet. ' : `${BILL_LABEL[b.decision]}: ${b.by}, ${fmtDay(b.decidedAt)}. `}A room in progress counts as half, so "Seen done" is a guide.</Typography>
      {ask && <AskCheck p={p} lines={ask} bill={b} onClose={() => setAsk(null)} />}
    </Sheet>
  )
}
