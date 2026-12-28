import { useState } from 'react'
import { Box, Button, Checkbox, Chip, MenuItem, Select, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Tooltip, Typography } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { askConfirm, askText } from '../../components/AskDialog'
import { TOKENS } from '../../theme/graphite'
import { ContractorSheet } from './MoneyPages'
import { Sheet, useMe } from './pageParts'
import { KindsOfWork } from './ProgressSettings'
import { useProjects, type Project } from './projectData'
import { configActions, FIRST_PAGES, PHASE_TABS, useSiteConfig } from './siteConfig'
import { contractorsOf, docActions, useDocs, type PhaseConf } from './siteData'
import { IconBtn } from './tmWizard'
import { useWork, workActions } from './workData'

const bold = { fontWeight: TOKENS.weight.medium }
const Head = ({ children }: { children: string }) => <Typography variant="body2" sx={bold}>{children}</Typography>

/** A name typed into a small field; Enter or Add. */
function AddName({ label, taken, onAdd }: { label: string; taken: string[]; onAdd: (name: string) => void }) {
  const [v, setV] = useState('')
  const twin = taken.some((x) => x.toLowerCase() === v.trim().toLowerCase())
  const add = () => { if (v.trim() && !twin) { onAdd(v.trim()); setV('') } }
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start', maxWidth: 420, pt: 1 }}>
      <TextField size="small" label={label} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} error={twin} helperText={twin ? 'Already in the list' : undefined} sx={{ flex: 1 }} />
      <Button variant="outlined" disabled={!v.trim() || twin} onClick={add} sx={{ height: 40 }}>Add</Button>
    </Stack>
  )
}

/** Types of site and what each phase shows. One record for all sites, so only an Administrator changes it. */
export function SiteKinds() {
  const c = useSiteConfig(), sites = useProjects()
  const { admin } = useMe()
  const n = (f: (p: Project) => boolean) => sites.filter(f).length
  const inUse = (k: number) => `Used by ${k} site${k === 1 ? '' : 's'}`
  const rename = async (what: string, old: string, taken: string[], save: (v: string) => void) => { const v = (await askText(`Rename ${what}`, 'Name', old))?.trim(); if (v && v !== old && !taken.some((x) => x !== old && x.toLowerCase() === v.toLowerCase())) save(v) }
  const tick = (x: PhaseConf, label: string, on: boolean, patch: Partial<PhaseConf>) => <TableCell key={label} align="center" sx={{ px: 0.5 }}><Checkbox size="small" checked={on} disabled={!admin} onChange={() => configActions.setPhase(x.id, patch)} slotProps={{ input: { 'aria-label': `${x.label}: ${label}` } }} /></TableCell>
  return (
    <Stack spacing={2}>
      {!admin && <Typography variant="body2" color="textSecondary">Only an Administrator can change this, because it applies to all sites.</Typography>}
      <Stack spacing={1}>
        <Head>Types</Head>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {c.types.map((t) => { const k = n((p) => p.type === t); return (
            <Tooltip key={t} title={`${admin ? 'Click to rename' : ''}${k ? `${admin ? '. ' : ''}${inUse(k)}` : ''}`}>
              <Chip label={k ? `${t} · ${k}` : t} onClick={admin ? () => void rename('type', t, c.types, (v) => configActions.renameType(t, v)) : undefined} onDelete={admin && !k && c.types.length > 1 ? () => configActions.removeType(t) : undefined} />
            </Tooltip>) })}
        </Stack>
        {admin && <AddName label="Add a type" taken={c.types} onAdd={configActions.addType} />}
      </Stack>
      <Stack spacing={1}>
        <Head>Phases</Head>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 980, '& th': { lineHeight: 1.25, px: 0.5 }, '& td': { py: 0.25 } }}>
            <TableHead>
              <TableRow><TableCell rowSpan={2} sx={{ pl: '12px !important' }}>Phase</TableCell><TableCell align="center" colSpan={PHASE_TABS.length}>Shows these tabs</TableCell><TableCell rowSpan={2}>Opens on</TableCell><TableCell align="center" colSpan={2}>Warns about</TableCell><TableCell rowSpan={2} /></TableRow>
              <TableRow>{PHASE_TABS.map((t) => <TableCell key={t.id} align="center">{t.label}</TableCell>)}<TableCell align="center">Late work</TableCell><TableCell align="center">Floors not walked</TableCell></TableRow>
            </TableHead>
            <TableBody>
              {c.phases.map((x, i) => { const k = n((p) => p.phase === x.id); return (
                <TableRow key={x.id}>
                  <TableCell sx={{ minWidth: 170 }}><Typography variant="body2" sx={bold}>{x.label}</Typography>{k > 0 && <Typography variant="caption" color="textSecondary">{inUse(k)}</Typography>}</TableCell>
                  {PHASE_TABS.map((t) => tick(x, t.label, x.show.includes(t.id), { show: x.show.includes(t.id) ? x.show.filter((s) => s !== t.id) : [...x.show, t.id] }))}
                  <TableCell sx={{ px: 0.5 }}><Select size="small" fullWidth disabled={!admin} value={x.first} onChange={(e) => configActions.setPhase(x.id, { first: e.target.value })} inputProps={{ 'aria-label': `${x.label}: opens on` }} sx={{ minWidth: 130, fontSize: 13 }}>{FIRST_PAGES.filter((f) => !f.tab || x.show.includes(f.tab)).map((f) => <MenuItem key={f.id} value={f.id}>{f.label}</MenuItem>)}</Select></TableCell>
                  {tick(x, 'late work', x.late, { late: !x.late })}
                  {tick(x, 'floors not walked', x.stale, { stale: !x.stale })}
                  <TableCell sx={{ px: 0.5 }}>{admin && <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
                    <IconBtn label={`Move ${x.label} up`} disabled={!i} onClick={() => configActions.movePhase(x.id)}><ArrowUpwardRoundedIcon /></IconBtn>
                    <IconBtn label={`Rename ${x.label}`} onClick={() => void rename('phase', x.label, c.phases.map((q) => q.label), (label) => configActions.setPhase(x.id, { label }))}><EditOutlinedIcon /></IconBtn>
                    <IconBtn label={k ? `${inUse(k)}, so it cannot be deleted` : `Delete ${x.label}`} disabled={k > 0 || c.phases.length < 2} onClick={() => configActions.removePhase(x.id)}><DeleteOutlineRoundedIcon /></IconBtn>
                  </Stack>}</TableCell>
                </TableRow>) })}
            </TableBody>
          </Table>
        </Box>
        <Typography variant="caption" color="textSecondary">Applies to every site in that phase. Hiding a tab deletes nothing. Cameras shows in Time Machine once a camera is added.</Typography>
        {admin && <AddName label="Add a phase" taken={c.phases.map((x) => x.label)} onAdd={configActions.addPhase} />}
      </Stack>
    </Stack>
  )
}
export function SiteKindsSheet({ onClose }: { onClose: () => void }) {
  return <Sheet open wide title="Types and phases" sub="For all sites" onClose={onClose} actions={<Button variant="contained" onClick={onClose}>Done</Button>}><SiteKinds /></Sheet>
}

/** Only the types of work, for windows that need nothing else. */
export function WorkTypesSheet({ p, onClose }: { p: Project; onClose: () => void }) {
  return <Sheet open title="Types of work" sub={p.name} onClose={onClose} actions={<Button variant="contained" onClick={onClose}>Done</Button>}><KindsOfWork p={p} /></Sheet>
}

/** Behind the gear of the work list: who works here, and which types of work there are. */
export function WorkSettingsSheet({ p, onClose }: { p: Project; onClose: () => void }) {
  const [tab, setTab] = useState<'people' | 'types'>('people')
  return (
    <Sheet open title="Work settings" sub={p.name} onClose={onClose} actions={<Button variant="contained" onClick={onClose}>Done</Button>}>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mt: -1 }}><Tab value="people" label="Contractors" /><Tab value="types" label="Types of work" /></Tabs>
      {tab === 'people' ? <Contractors p={p} /> : <KindsOfWork p={p} />}
    </Sheet>
  )
}
function Contractors({ p }: { p: Project }) {
  const { canEdit } = useMe()
  const people = contractorsOf(p, useDocs(), useWork().items)
  const [open, setOpen] = useState<{ name?: string } | null>(null)
  const remove = async (c: (typeof people)[number]) => {
    if (!await askConfirm(`Delete ${c.name}?`, c.its.length ? `Their ${c.its.length} work${c.its.length === 1 ? '' : 's'} stay${c.its.length === 1 ? 's' : ''}, without a contractor. Bills stay too.` : 'Their contact details are deleted.', 'Delete')) return
    if (c.its.length) workActions.setMany(p, c.its.map((i) => ({ levelId: i.levelId, trade: i.trade, patch: { contractor: '' } })))
    if (c.doc) docActions.remove(c.doc.id)
  }
  return (
    <Stack spacing={1}>
      <Box sx={{ maxHeight: 340, overflow: 'auto' }}>
        {people.map((c) => (
          <Stack key={c.name} direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.75, borderBottom: 1, borderColor: 'divider' }}>
            <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" noWrap sx={bold}>{c.name}</Typography><Typography variant="caption" color="textSecondary" noWrap component="div">{[`${c.its.length} work${c.its.length === 1 ? '' : 's'}`, c.doc?.person, c.doc?.phone, c.doc?.email].filter(Boolean).join(' · ')}</Typography></Box>
            {canEdit && <><IconBtn label={`Edit ${c.name}`} onClick={() => setOpen({ name: c.name })}><EditOutlinedIcon /></IconBtn><IconBtn label={`Delete ${c.name}`} onClick={() => void remove(c)}><DeleteOutlineRoundedIcon /></IconBtn></>}
          </Stack>
        ))}
        {!people.length && <Typography variant="body2" color="textSecondary" sx={{ py: 1 }}>No contractors yet.</Typography>}
      </Box>
      {canEdit && <Button startIcon={<AddRoundedIcon />} onClick={() => setOpen({})} sx={{ alignSelf: 'flex-start' }}>Add contractor</Button>}
      {open && <ContractorSheet key={open.name ?? 'new'} setup p={p} c={people.find((c) => c.name === open.name)} onClose={() => setOpen(null)} />}
    </Stack>
  )
}
