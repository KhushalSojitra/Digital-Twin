import { useMemo, useState } from 'react'
import { Box, Button, Stack, TextField, Tooltip, Typography } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import CallOutlinedIcon from '@mui/icons-material/CallOutlined'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import EventRepeatRoundedIcon from '@mui/icons-material/EventRepeatRounded'
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import { TOKENS } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import InfoTip from '../tickets/InfoTip'
import { DataTable, type Col } from './DataTable'
import { DayPicker, EmptyPage, FloorsField, PersonField, Sheet, softBox, useMe } from './pageParts'
import type { Project } from './projectData'
import { DAYS, docActions, docsOf, dueWalks, newId, person, planLevels, useDocs, type DueWalk, type WalkPlan } from './siteData'
import { IconBtn } from './tmWizard'
import { useTmSetting } from './tmUi'
import { useWalks } from './walkData'
import { Dot } from './WalksTable'
import { fmtDay, PACE_LABEL, today, type PaceKind } from './workData'
import { SetupButton } from './setupLink'

const S = TOKENS.status
export const PACE_COLOR: Record<PaceKind, string> = { late: S.danger, over: S.warning, ahead: TOKENS.data.ahead, ok: S.success, none: TOKENS.data.neutral, done: S.success, slow: S.warning }
export const paceText = (x: { kind: PaceKind; days: number }) => (x.days ? `${PACE_LABEL[x.kind]} · ${x.days} day${x.days === 1 ? '' : 's'}` : PACE_LABEL[x.kind])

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
  const [back] = useTmSetting('plan.backDays', 30)
  const due = useMemo(() => dueWalks(p, docs, walks, back), [p, docs, walks, back])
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
  return <DataTable id="due" title={`Planned walks ${p.name}`} cols={cols} rows={due} rowKey={(d) => `${d.plan.id}${d.date}`} quick={['state', 'who']} sort={[{ col: 'date', dir: 'desc' }]} offset={355} empty={`Nothing was due in the last ${back} days.`}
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
