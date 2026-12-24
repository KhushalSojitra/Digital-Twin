import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined'
import EngineeringOutlinedIcon from '@mui/icons-material/EngineeringOutlined'
import SummarizeOutlinedIcon from '@mui/icons-material/SummarizeOutlined'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import { WalkPlanSetup, WorkListPage } from './PlanPages'
import { ChecklistSetup } from './CheckPages'
import { CamerasPage } from './CamerasPage'
import { ContractorsPage } from './MoneyPages'
import { PapersTable, ReportPage } from './OutPages'
import type { PTab } from './setupLink'
import CallSplitRoundedIcon from '@mui/icons-material/CallSplitRounded'
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded'
import SubdirectoryArrowRightRoundedIcon from '@mui/icons-material/SubdirectoryArrowRightRounded'
import { CopySectionsDialog, SectionsDialog } from './Sections'
import { useMe } from './pageParts'
import { docActions } from './siteData'
import { useStale } from './settings'
import { usePreference } from '../../state/PreferencesContext'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { alpha, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Stack, TextField, Tooltip, Typography, ToggleButton, ToggleButtonGroup } from '@mui/material'
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import TableRowsRoundedIcon from '@mui/icons-material/TableRowsRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import ApartmentRoundedIcon from '@mui/icons-material/ApartmentRounded'
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import EventRoundedIcon from '@mui/icons-material/EventRounded'
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined'
import FlagRoundedIcon from '@mui/icons-material/FlagRounded'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import TimelapseRoundedIcon from '@mui/icons-material/TimelapseRounded'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import VideoFileOutlinedIcon from '@mui/icons-material/VideoFileOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import CompareRoundedIcon from '@mui/icons-material/CompareRounded'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import RemoveCircleOutlineRoundedIcon from '@mui/icons-material/RemoveCircleOutlineRounded'
import PersonAddAltRoundedIcon from '@mui/icons-material/PersonAddAltRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import UnarchiveOutlinedIcon from '@mui/icons-material/UnarchiveOutlined'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { TOKENS, cardShadow, readable } from '../../theme/graphite'
import { AskHost, askConfirm, askText } from '../../components/AskDialog'
import { IconTabs, type IconTabItem } from '../../components/ui/figma'
import InfoTip from '../tickets/InfoTip'
import { IconBtn } from './tmWizard'
import { TmCard } from './tmUi'
import { MoreMenu } from './MoreMenu'
import { DataTable, type Col } from './DataTable'
import { Dot } from './WalksTable'
import DomainAddOutlinedIcon from '@mui/icons-material/DomainAddOutlined'
import { fileToPicture } from './SetupScreens'
import { AddLevelDialog, DrawingFiles, ImportHost, importDrawings } from './DrawingImport'
import { DrawingViewer } from './DrawingViewer'
import { DRAWING_TYPES } from './drawingFiles'
import { Signature } from './projectLook'
import { ProgressBar } from './WorkScreens'
import { projectProgress, useWork, workActions } from './workData'
import { Meta, WalksSetup, type WalkScreen } from './WalkScreens'
import { goTo } from './workNav'
import { fmtAt, useWalks, walkActions, type Walk, type WalkDrawing } from './walkData'
import {
  allLevels, allPlaces, drawingsUnder, floorsOf, leafSections, MAX_DEPTH, PATH, placesDown, sectionsIn, currentVersion, getProjects, kindOf, MEMBER_ROLES, PHASES, projectActions, projectDrawingIds, sheetKindsOf, useProjects, versionsOf,
  type Building, type CompanyRole, type DrawingVersion, type Level, type MemberRole, type Phase, type Project, type ProjectType, type SheetKind,
} from './projectData'

const S = TOKENS.status
const DAY = 864e5
const fmtDay = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const daysSince = (iso?: string) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY) : Infinity)

/* ---------- numbers for a project, from its walks */
function useProjectStats(p: Project) {
  const s = useWalks(), stale = useStale()
  return useMemo(() => {
    const ids = projectDrawingIds(p)
    const walks = s.walks.filter((w) => ids.includes(w.drawingId))
    const published = walks.filter((w) => w.status === 'published')
    const review = walks.filter((w) => w.status === 'review').length
    const processing = walks.filter((w) => w.status === 'queued' || w.status === 'processing').length
    const dates = walks.map((w) => w.at).sort()
    const last = dates.at(-1)
    const months = dates.length ? Math.max(1, Math.round((new Date(dates.at(-1)!).getTime() - new Date(dates[0]).getTime()) / (30 * DAY))) : 0
    const levels = allLevels(p)
    const under = new Map(levels.map(({ l }) => [l.id, drawingsUnder(p, l.id)]))
    const withDrawing = levels.filter(({ l }) => under.get(l.id)!.size > 0)
    const recent = withDrawing.filter(({ l }) => walks.some((w) => under.get(l.id)!.has(w.drawingId) && daysSince(w.at) <= stale))
    return { walks, published, review, processing, last, months, levels, withDrawing, recent }
  }, [p, s.walks, stale])
}
const PHASE_COLOR: Record<Phase, string> = { design: TOKENS.light.textSecondary, construction: TOKENS.light.primary, handover: S.info, maintenance: S.success }
function PhaseChip({ phase }: { phase: Phase }) {
  const c = PHASE_COLOR[phase]
  return <Chip size="small" label={PHASES.find((x) => x.id === phase)!.label} sx={{ height: 24, bgcolor: 'background.paper', color: 'text.primary', '&::before': { content: '""', width: 8, height: 8, ml: 1, borderRadius: '50%', bgcolor: c } }} />
}

/* ================================================================ Portfolio (landing) */
export function ProjectsHome({ onOpen }: { onOpen: (id: string, review?: string) => void }) {
  const [view, setView] = usePreference<'cards' | 'list'>('tm.setup.view', 'cards', (v) => v === 'cards' || v === 'list')
  const { admin } = useMe()
  const projects = useProjects()
  const [phase, setPhase] = useState<Phase | 'all' | 'archived'>('all')
  const [newOpen, setNewOpen] = useState(false)
  const shown = projects.filter((p) => (phase === 'archived' ? p.archived : !p.archived && (phase === 'all' || p.phase === phase)))
  const count = (f: Phase | 'all' | 'archived') => projects.filter((p) => (f === 'archived' ? p.archived : !p.archived && (f === 'all' || p.phase === f))).length
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        {(['all', ...PHASES.map((x) => x.id), 'archived'] as const).map((f) => {
          const on = phase === f
          const label = f === 'all' ? 'All active' : f === 'archived' ? 'Archived' : PHASES.find((x) => x.id === f)!.label
          return <Chip key={f} label={`${label} · ${count(f)}`} onClick={() => setPhase(f)} variant={on ? 'filled' : 'outlined'} color={on ? 'primary' : 'default'} sx={{ fontWeight: TOKENS.weight.medium }} />
        })}
        <Box sx={{ flex: 1 }} />
        {admin && <IconBtn label="Reset demo sites" onClick={async () => { if (await askConfirm('Reset every site?', 'All sites, work, checklists, bills and cameras go back to the demo, for everybody. Added sites are lost.', 'Reset')) { projectActions.reset(); workActions.reset(); docActions.reset() } }}><RestartAltRoundedIcon /></IconBtn>}
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)} aria-label="Show sites as">
          <ToggleButton value="cards" aria-label="Cards"><Tooltip title="Cards"><GridViewRoundedIcon fontSize="small" /></Tooltip></ToggleButton>
          <ToggleButton value="list" aria-label="List"><Tooltip title="List"><TableRowsRoundedIcon fontSize="small" /></Tooltip></ToggleButton>
        </ToggleButtonGroup>
        <Tooltip title="New site">
          <IconButton aria-label="New site" onClick={() => setNewOpen(true)} sx={(t) => ({ width: 40, height: 40, bgcolor: t.palette.primary.main, color: t.palette.primary.contrastText, '&:hover': { bgcolor: t.palette.primary.dark } })}><AddRoundedIcon /></IconButton>
        </Tooltip>
      </Stack>
      <ToReview projects={projects} onOpen={onOpen} />
      {view === 'list' && <SetupList projects={shown} onOpen={onOpen} />}
      <Box sx={{ display: view === 'cards' ? 'grid' : 'none', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
        {shown.map((p) => <ProjectCard key={p.id} p={p} onOpen={() => onOpen(p.id)} />)}
        {!shown.length && <Typography color="textSecondary" sx={{ py: 6, textAlign: 'center', gridColumn: '1 / -1' }}>No sites here.</Typography>}
      </Box>
      <NewProjectDialog open={newOpen} onClose={() => setNewOpen(false)} onCreated={(id) => { setNewOpen(false); onOpen(id) }} />
    </Stack>
  )
}

/** Walks that wait for a person. Reviewing happens in Setup, so the reminder is here and opens the review itself. */
function ToReview({ projects, onOpen }: { projects: Project[]; onOpen: (id: string, review?: string) => void }) {
  const { walks } = useWalks()
  const [all, setAll] = useState(false)
  const list = projects.filter((p) => !p.archived).flatMap((p) => { const name = new Map(allPlaces(p).flatMap(({ b, l }) => l.versions.map((v) => [v.drawingId, `${p.buildings.length > 1 ? `${b.name} · ` : ''}${l.name}`] as const))), ids = new Set(projectDrawingIds(p)); return walks.filter((w) => ids.has(w.drawingId) && (w.status === 'review' || w.status === 'failed')).map((w) => ({ p, w, at: name.get(w.drawingId) ?? 'Not placed' })) }).sort((a, b) => b.w.at.localeCompare(a.w.at))
  if (!list.length) return null
  return (
    <TmCard title={`Walks to review · ${list.length}`}>
      <Box>{(all ? list : list.slice(0, 3)).map(({ p, w, at }) => (
        <Stack key={w.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 0.5 }}>
          <Typography variant="body2" noWrap sx={{ flex: 1 }}><strong>{p.name}</strong> · {at} · {fmtAt(w.at)}{w.status === 'failed' ? ' · processing failed' : ''}</Typography>
          <Button size="small" variant="contained" onClick={() => onOpen(p.id, w.id)}>{w.status === 'failed' ? 'Open' : 'Review'}</Button>
        </Stack>))}</Box>
      {list.length > 3 && <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length}`}</Button>}
    </TmCard>
  )
}

function SetupList({ projects, onOpen }: { projects: Project[]; onOpen: (id: string) => void }) {
  const { walks } = useWalks()
  const rows = projects.map((p) => { const ids = new Set(projectDrawingIds(p)), ws = walks.filter((w) => ids.has(w.drawingId)), floors = allLevels(p); return { p, floors: floors.length, drawn: floors.filter(({ l }) => drawingsUnder(p, l.id).size).length, walks: ws.filter((w) => w.status === 'published').length, review: ws.filter((w) => w.status === 'review').length, last: ws.map((w) => w.at).sort().at(-1) ?? '' } })
  type R = (typeof rows)[number]
  const cols: Col<R>[] = [
    { id: 'name', label: 'Site', width: 210, value: (r) => r.p.name, render: (r) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{r.p.name}</Typography> },
    { id: 'city', label: 'City', width: 120, value: (r) => r.p.city },
    { id: 'type', label: 'Type', width: 110, value: (r) => r.p.type },
    { id: 'phase', label: 'Phase', width: 190, value: (r) => PHASES.find((x) => x.id === r.p.phase)!.label, sort: (r) => PHASES.findIndex((x) => x.id === r.p.phase), render: (r) => <Dot color={PHASE_COLOR[r.p.phase]}>{PHASES.find((x) => x.id === r.p.phase)!.label}</Dot> },
    { id: 'buildings', label: 'Buildings', type: 'number', width: 90, value: (r) => r.p.buildings.length },
    { id: 'drawn', label: 'Floors with a drawing', type: 'number', width: 170, value: (r) => r.drawn, text: (r) => `${r.drawn} of ${r.floors}` },
    { id: 'walks', label: 'Walks', type: 'number', width: 80, value: (r) => r.walks, text: (r) => (r.walks ? String(r.walks) : '') },
    { id: 'review', label: 'To review', type: 'number', width: 90, value: (r) => r.review, text: (r) => (r.review ? String(r.review) : '') },
    { id: 'last', label: 'Last walk', type: 'date', width: 120, value: (r) => r.last, text: (r) => (r.last ? fmtDay(r.last) : '') },
    { id: 'end', label: 'Planned end', type: 'date', width: 120, value: (r) => r.p.end, text: (r) => (r.p.end ? fmtDay(r.p.end) : '') },
  ]
  return <DataTable id="setup-sites" title="Sites" cols={cols} rows={rows} rowKey={(r) => r.p.id} onOpen={(r) => onOpen(r.p.id)} quick={['city', 'type']} offset={330} empty="No sites here." />
}

function ProjectCard({ p, onOpen }: { p: Project; onOpen: () => void }) {
  const st = useProjectStats(p)
  const pr = projectProgress(p.id, useWork().items)
  // Work can have been seen on walks that are not in this demo.
  const last = [st.last?.slice(0, 10), pr.asOf].filter((x) => !!x).sort().at(-1)
  const days = useStale()
  const stale = last && daysSince(last) > days && p.phase === 'construction'
  return (
    <Box role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      sx={(t) => ({ cursor: 'pointer', borderRadius: `${TOKENS.radius.lg}px`, p: 1, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode), transition: 'transform 150ms, box-shadow 150ms', '&:hover': { transform: 'translateY(-2px)', boxShadow: cardShadow(t.palette.mode, true) } })}>
      <Box sx={{ position: 'relative' }}>
        <Signature p={p} />
        <Box sx={{ position: 'absolute', left: 14, bottom: 12, right: 14, color: '#FFFFFF' }}>
          <Typography sx={{ fontFamily: TOKENS.font.heading, fontWeight: TOKENS.weight.regular, fontSize: 20, lineHeight: 1.2 }}>{p.name}</Typography>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', opacity: 0.9 }}>
            <LocationOnOutlinedIcon sx={{ fontSize: 15 }} /><Typography variant="caption">{p.city} · {p.type}</Typography>
          </Stack>
        </Box>
        <Box sx={{ position: 'absolute', top: 10, left: 10 }}><PhaseChip phase={p.phase} /></Box>
      </Box>
      {pr.items.length > 0 && <Box sx={{ px: 0.75, pt: 1.5 }}><ProgressBar done={pr.done} planned={pr.planned} /></Box>}
      <Stack direction="row" spacing={0.75} sx={{ px: 0.75, pt: 1.25, pb: 0.5, alignItems: 'center', flexWrap: 'wrap', rowGap: 0.75 }}>
        <Meta icon={<LayersOutlinedIcon />} label={`${st.levels.length} levels in ${p.buildings.length} building${p.buildings.length > 1 ? 's' : ''}; ${st.withDrawing.length} with a drawing`} value={`${st.withDrawing.length}/${st.levels.length}`} />
        <Meta icon={<DirectionsWalkRoundedIcon />} label={`${st.published.length} published walks${st.months ? ` over ${st.months} month${st.months > 1 ? 's' : ''}` : ''}`} value={st.published.length} />
        {st.review > 0 && <Meta icon={<FlagRoundedIcon />} label={`${st.review} walk${st.review > 1 ? 's' : ''} waiting for review`} value={st.review} color={S.warning} />}
        <Box sx={{ flex: 1 }} />
        <Tooltip title={last ? `Last seen ${fmtDay(last)}${stale ? ` · no walk for ${daysSince(last)} days` : ''}` : 'No walk yet'}>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: (t) => (stale ? readable(S.warning, t.palette.mode) : 'text.secondary') }}>
            {stale ? <WarningAmberRoundedIcon sx={{ fontSize: 16 }} /> : <EventRoundedIcon sx={{ fontSize: 16 }} />}
            <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium }}>{last ? fmtDay(last) : 'No walk'}</Typography>
          </Stack>
        </Tooltip>
      </Stack>
    </Box>
  )
}

const TYPES: ProjectType[] = ['Office', 'Hotel', 'Hospital', 'Residential', 'Mall', 'Villa', 'Commercial']
const ROLES: CompanyRole[] = ['Lead contractor', 'Consultant', 'Subcontractor', 'Owner', 'Facility manager']
function NewProjectDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [f, setF] = useState({ name: '', city: '', country: 'India', type: 'Hotel' as ProjectType, role: 'Lead contractor' as CompanyRole, phase: 'construction' as Phase, start: new Date().toISOString().slice(0, 10), end: '', buildings: '1', floors: '5', basements: '0' })
  const [files, setFiles] = useState<File[]>([])
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const create = () => {
    const nb = Math.max(1, Number(f.buildings) || 1), nf = Math.max(1, Number(f.floors) || 1), nbase = Math.max(0, Number(f.basements) || 0)
    const tag = Date.now().toString(36)
    const levels = (bi: number) => [
      ...Array.from({ length: nbase }, (_, i) => ({ id: `${tag}-b${bi}-base-${i}`, name: `Basement ${nbase - i}`, kind: 'basement' as const, versions: [] })),
      ...Array.from({ length: nf }, (_, i) => ({ id: `${tag}-b${bi}-f-${i}`, name: i === 0 ? 'Ground floor' : `Floor ${i}`, kind: 'floor' as const, versions: [] })),
    ]
    const buildings: Building[] = Array.from({ length: nb }, (_, i) => ({ id: `${tag}-b${i}`, name: nb > 1 ? `Building ${String.fromCharCode(65 + i)}` : 'Main building', levels: levels(i) }))
    const id = projectActions.create({ name: f.name.trim(), city: f.city.trim(), country: f.country, type: f.type, role: f.role, phase: f.phase, start: f.start, end: f.end, buildings })
    // The project page opens next and goes on with these files.
    importDrawings({ projectId: id, files })
    setFiles([])
    onCreated(id)
  }
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>New site</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
          <TextField label="Site name" value={f.name} onChange={set('name')} autoFocus sx={{ gridColumn: '1 / -1' }} />
          <TextField label="City" value={f.city} onChange={set('city')} />
          <TextField select label="Type" value={f.type} onChange={set('type')}>{TYPES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
          <TextField select label="Our role" value={f.role} onChange={set('role')}>{ROLES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
          <TextField select label="Phase" value={f.phase} onChange={set('phase')}>{PHASES.map((x) => <MenuItem key={x.id} value={x.id}>{x.label}</MenuItem>)}</TextField>
          <TextField type="date" label="Start" value={f.start} onChange={set('start')} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="date" label="Planned end" value={f.end} onChange={set('end')} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="number" label="Buildings" value={f.buildings} onChange={set('buildings')} />
          <TextField type="number" label="Floors per building" value={f.floors} onChange={set('floors')} />
          <TextField type="number" label="Basements" value={f.basements} onChange={set('basements')} />
          <Box sx={{ gridColumn: '1 / -1' }}><DrawingFiles label="Add drawings" files={files} onFiles={setFiles} /></Box>
        </Box>
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1.5 }}>Floors found in the drawings are placed on these levels, and missing levels are added. You check them first. Everything can be changed later.</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!f.name.trim() || !f.city.trim()} onClick={create}>Create</Button>
      </DialogActions>
    </Dialog>
  )
}

function EditProjectDialog({ p, onClose }: { p: Project | null; onClose: () => void }) {
  const [f, setF] = useState<Partial<Project>>({})
  const v = { ...p, ...f } as Project
  const set = (k: keyof Project) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <Dialog open={!!p} onClose={() => { setF({}); onClose() }} maxWidth="sm" fullWidth>
      <DialogTitle>Edit site</DialogTitle>
      {p && (
        <DialogContent dividers>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
            <TextField label="Site name" value={v.name} onChange={set('name')} sx={{ gridColumn: '1 / -1' }} />
            <TextField label="City" value={v.city} onChange={set('city')} />
            <TextField select label="Type" value={v.type} onChange={set('type')}>{TYPES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
            <TextField select label="Our role" value={v.role} onChange={set('role')}>{ROLES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
            <TextField type="date" label="Start" value={v.start} onChange={set('start')} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField type="date" label="Planned end" value={v.end} onChange={set('end')} slotProps={{ inputLabel: { shrink: true } }} />
          </Box>
        </DialogContent>
      )}
      <DialogActions><Button onClick={() => { setF({}); onClose() }}>Cancel</Button><Button variant="contained" disabled={!v.name?.trim()} onClick={() => { if (p) projectActions.update(p.id, f); setF({}); onClose() }}>Save</Button></DialogActions>
    </Dialog>
  )
}

/* ================================================================ Project page */
type PGroup = 'overview' | 'walks' | 'work' | 'cameras' | 'contractors' | 'reports' | 'team'
/** Setup of one site. The pages of a tab are the small buttons under it, as in Time Machine. */
const PGROUPS: (IconTabItem<PGroup> & { pages: { id: PTab; label: string }[] })[] = [
  { value: 'overview', label: 'Floor Plans', icon: <AccountTreeOutlinedIcon />, pages: [{ id: 'overview', label: 'Floor Plans' }] },
  { value: 'walks', label: 'Walks', icon: <VideoFileOutlinedIcon />, pages: [{ id: 'walks', label: 'All walks' }, { id: 'plan', label: 'Planned walks' }] },
  { value: 'work', label: 'Work', icon: <EventNoteOutlinedIcon />, pages: [{ id: 'dates', label: 'Work list' }, { id: 'lists', label: 'Checklists' }] },
  { value: 'cameras', label: 'Cameras', icon: <VideocamOutlinedIcon />, pages: [{ id: 'cameras', label: 'Cameras' }] },
  { value: 'contractors', label: 'Contractors', icon: <EngineeringOutlinedIcon />, pages: [{ id: 'contractors', label: 'Contractors' }] },
  { value: 'reports', label: 'Reports', icon: <SummarizeOutlinedIcon />, pages: [{ id: 'report', label: 'Daily report' }, { id: 'papers', label: 'Handover papers' }] },
  { value: 'team', label: 'Team & access', icon: <GroupOutlinedIcon />, pages: [{ id: 'team', label: 'Team & access' }] },
]

export function ProjectPage({ id, review, onBack, tab, setTab }: { id: string; /** Open this walk for review. */ review?: string; onBack: () => void; tab: PTab; setTab: (t: PTab) => void }) {
  const p = useProjects().find((x) => x.id === id)
  const photoRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState(false)
  const [walkScreen, setWalkScreen] = useState<WalkScreen>(review && tab === 'walks' ? { kind: 'review', id: review } : { kind: 'list' })
  const busy = tab === 'walks' && walkScreen.kind !== 'list'
  const group = PGROUPS.find((g) => g.pages.some((x) => x.id === tab)) ?? PGROUPS[0]
  const go = (t: PTab) => { setWalkScreen({ kind: 'list' }); setTab(t) }
  if (!p) return <TmCard title="Site"><Typography color="textSecondary">This site no longer exists.</Typography><Button onClick={onBack} sx={{ mt: 1 }}>Back to sites</Button></TmCard>
  return (
    <Stack spacing={1.5}>
      {/* While adding or reviewing a walk, the drawing and the video get the space. */}
      {!busy && <Box sx={{ position: 'relative' }}>
        <Signature p={p} h={72} radius={TOKENS.radius.lg} />
        <Stack direction="row" spacing={1.5} sx={{ position: 'absolute', inset: 0, px: 1.5, alignItems: 'center', color: '#FFFFFF' }}>
          <Tooltip title="All sites"><IconButton aria-label="All sites" onClick={onBack} sx={{ bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}><ArrowBackRoundedIcon /></IconButton></Tooltip>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontFamily: TOKENS.font.heading, fontWeight: TOKENS.weight.regular, fontSize: 22, lineHeight: 1.2 }}>{p.name}</Typography>
            <Typography variant="caption" noWrap sx={{ display: 'block', opacity: 0.9 }}>{p.city} · {p.type} · {p.role} · {fmtDay(p.start)} → {fmtDay(p.end)}</Typography>
          </Box>
          <PhaseMenu p={p} />
          <MoreMenu label="Site options" onDark items={[
            { label: 'Edit site details', icon: <EditOutlinedIcon />, onClick: () => setEditing(true) },
            { label: 'Change cover photo', icon: <AddPhotoAlternateOutlinedIcon />, onClick: () => photoRef.current?.click() },
            { label: p.archived ? 'Bring back to active' : 'Archive (stays searchable)', icon: p.archived ? <UnarchiveOutlinedIcon /> : <ArchiveOutlinedIcon />, onClick: () => projectActions.archive(p.id, !p.archived) },
            { label: 'Delete site', icon: <DeleteOutlineRoundedIcon />, danger: true, onClick: async () => { if (await askConfirm(`Delete ${p.name}?`, 'Its walks and drawings stay in the system but leave this site. This cannot be undone.', 'Delete site')) { projectActions.remove(p.id); onBack() } } },
          ]} />
          <input ref={photoRef} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) projectActions.update(p.id, { photo: await fileToPicture(f, 900) }) }} />
        </Stack>
      </Box>}
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', borderBottom: 1, borderColor: 'divider', '& .MuiTabs-root': { flex: 1, minWidth: 0, mb: 0 } }}>
        <IconTabs value={group.value} onChange={(g) => go(PGROUPS.find((x) => x.value === g)!.pages[0].id)} items={PGROUPS} />
        {!busy && <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => { setTab('walks'); setWalkScreen({ kind: 'new' }) }} sx={{ flexShrink: 0 }}>Add walk</Button>}
      </Stack>
      {group.pages.length > 1 && !busy && (
        <ToggleButtonGroup size="small" exclusive value={tab} onChange={(_, v: PTab | null) => v && go(v)} aria-label={`${group.label} pages`} sx={{ alignSelf: 'flex-start' }}>
          {group.pages.map((x) => <ToggleButton key={x.id} value={x.id} sx={{ px: 2 }}>{x.label}</ToggleButton>)}
        </ToggleButtonGroup>
      )}
      {tab === 'overview' && <FloorPlans p={p} />}
      {tab === 'plan' && <WalkPlanSetup p={p} />}
      {tab === 'dates' && <WorkListPage p={p} />}
      {tab === 'lists' && <ChecklistSetup p={p} />}
      {tab === 'cameras' && <CamerasPage p={p} setup />}
      {tab === 'contractors' && <ContractorsPage p={p} setup />}
      {tab === 'report' && <ReportPage p={p} />}
      {tab === 'papers' && <PapersTable p={p} setup />}
      {tab === 'walks' && !busy && <WalkStats p={p} />}
      {tab === 'walks' && <WalksSetup project={p} onNewDrawing={(d) => projectActions.addUnassigned(p.id, d)} ctl={[walkScreen, setWalkScreen]} />}
      {tab === 'team' && <Team p={p} />}
      <AskHost />
      <ImportHost p={p} />
      <EditProjectDialog p={editing ? p : null} onClose={() => setEditing(false)} />
    </Stack>
  )
}

/** The phase is a label people change a few times in the life of a site, so only the current one is shown. */
function PhaseMenu({ p }: { p: Project }) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  const { canEdit } = useMe()
  const now = PHASES.find((x) => x.id === p.phase)!
  return (
    <>
      <Tooltip title={canEdit ? 'Change the phase of this site' : 'Phase of this site'}><span><Button aria-label={`Phase: ${now.label}`} disabled={!canEdit} onClick={(e) => setEl(e.currentTarget)} endIcon={canEdit ? <ExpandMoreRoundedIcon /> : undefined} sx={{ height: 36, bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover }, '&.Mui-disabled': { color: '#FFFFFF' } }}>{now.label}</Button></span></Tooltip>
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)}>
        {PHASES.map((x) => <MenuItem key={x.id} selected={x.id === p.phase} onClick={() => { projectActions.update(p.id, { phase: x.id }); setEl(null) }}><ListItemText primary={x.label} secondary={x.id === 'construction' ? 'Warns when a floor is not walked for some days' : undefined} /></MenuItem>)}
      </Menu>
    </>
  )
}

/* ---------- numbers of the walks, and the site as a tree (project → buildings → levels, each level with its drawing) */
function Stat({ icon, label, value, sub, color }: { icon: ReactNode; label: string; value: ReactNode; sub?: string; color?: string }) {
  return (
    <Tooltip title={sub ?? ''}>
      <Stack direction="row" spacing={1} sx={(t) => ({ alignItems: 'center', px: 1.5, height: 48, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode), color: color ? readable(color, t.palette.mode) : 'text.secondary', '& svg': { fontSize: 18 } })}>
        {icon}<Typography variant="body2" noWrap sx={{ flex: 1 }}>{label}</Typography>
        <Typography sx={{ fontFamily: TOKENS.font.heading, fontSize: 20, fontWeight: TOKENS.weight.regular, color: color ? 'inherit' : 'text.primary' }}>{value}</Typography>
      </Stack>
    </Tooltip>
  )
}

function WalkStats({ p }: { p: Project }) {
  const st = useProjectStats(p), days = useStale()
  const coverage = st.withDrawing.length ? Math.round((st.recent.length / st.withDrawing.length) * 100) : 0
  return (
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        <Stat icon={<DirectionsWalkRoundedIcon />} label="Published walks" value={st.published.length} sub={st.months ? `over ${st.months} month${st.months > 1 ? 's' : ''}` : 'none yet'} />
        <Stat icon={<EventRoundedIcon />} label="Last walk" value={st.last ? `${daysSince(st.last)} d` : '—'} sub={st.last ? fmtDay(st.last) : 'no walk yet'} color={st.last && daysSince(st.last) > days ? S.warning : undefined} />
        <Stat icon={<LayersOutlinedIcon />} label={`Walked in last ${days} days`} value={`${coverage}%`} sub={`${st.recent.length} of ${st.withDrawing.length} levels with a drawing`} />
        <Stat icon={<FlagRoundedIcon />} label="Waiting for review" value={st.review} sub={st.processing ? `${st.processing} processing` : 'nothing processing'} color={st.review ? S.warning : undefined} />
      </Box>
  )
}

function DrawingThumb({ d, h = 64 }: { d?: WalkDrawing; h?: number }) {
  return (
    <Box sx={(t) => ({ width: h * 1.6, height: h, borderRadius: `${TOKENS.radius.lg}px`, overflow: 'hidden', flexShrink: 0, border: `1px solid ${t.palette.divider}`, bgcolor: d?.src || d?.rooms ? '#FFFFFF' : 'transparent', display: 'grid', placeItems: 'center' })}>
      {d?.src ? <img src={d.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        : d?.rooms ? <svg viewBox="0 0 1000 600" width="100%" height="100%">{d.rooms.map((r) => <rect key={r.name} x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke={TOKENS.data.ink} strokeWidth={8} />)}</svg>
          : <PictureAsPdfOutlinedIcon sx={{ color: 'text.disabled', fontSize: 18 }} />}
    </Box>
  )
}

interface FloorRow { b: Building; bi: number; l: Level; /** Its own name, and how deep it is: 1 = floor. */ own: string; depth: number; floor: Level; section: string; order: number; v?: DrawingVersion; n: number; drawings: number; latest?: Walk; last?: string; lapse?: Walk[]; two?: SheetKind; state: FloorState }
type FloorState = 'parts' | 'nodrawing' | 'never' | 'stale' | 'ok'
const FLOOR_STATE: Record<FloorState, { label: string; color: string; order: number }> = {
  parts: { label: 'In its sections', color: TOKENS.data.neutral, order: 4 },
  nodrawing: { label: 'No drawing', color: TOKENS.data.neutral, order: 2 },
  never: { label: 'Not walked', color: S.warning, order: 1 },
  stale: { label: 'No recent walk', color: S.warning, order: 0 },
  ok: { label: 'Up to date', color: S.success, order: 3 },
}

/** Every building and floor of a site: its drawings, how recently it was walked, and what can be opened. */
function FloorPlans({ p }: { p: Project }) {
  const s = useWalks(), days = useStale()
  const walks = s.walks.filter((w) => projectDrawingIds(p).includes(w.drawingId))
  const [compare, setCompare] = useState<{ l: Level; kind: SheetKind } | null>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  const [addB, setAddB] = useState(false)
  const [addL, setAddL] = useState<string | null>(null)
  const [parts, setParts] = useState(true)
  const [addS, setAddS] = useState<FloorRow | null>(null)
  const [copyS, setCopyS] = useState<FloorRow | null>(null)
  const [over, setOver] = useState(false)
  const [menu, setMenu] = useState<{ el: HTMLElement; levelId: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const target = useRef<string | null>(null)
  const byId = (id: string) => s.drawings.find((d) => d.id === id)
  // Drawings that can be attached: not placed in this project, or in no project at all (uploaded before projects existed).
  const free = [...p.unassigned, ...s.drawings.filter((d) => !getProjects().some((x) => projectDrawingIds(x).includes(d.id))).map((d) => d.id)]
  const pick = (levelId: string | null) => { target.current = levelId; fileRef.current?.click() }
  const rows = useMemo(() => {
    const by = new Map<string, Walk[]>()
    for (const w of [...s.walks].sort((x, y) => y.at.localeCompare(x.at))) by.set(w.drawingId, [...(by.get(w.drawingId) ?? []), w])
    const list = placesDown(p)
    return list.map(({ b, l, own, depth, floor, section }, i): FloorRow => {
      const ws = l.versions.flatMap((v) => by.get(v.drawingId) ?? []).sort((x, y) => y.at.localeCompare(x.at))
      const v = currentVersion(l) ?? l.versions.at(-1), last = ws[0]?.at
      // Walks line up only on the same drawing, so the time-lapse uses the version with the most of them.
      const lapse = l.versions.map((x) => (by.get(x.drawingId) ?? []).filter((w) => w.status === 'published')).filter((x) => x.length > 1).sort((x, y) => y.length - x.length)[0]
      return { b, bi: p.buildings.indexOf(b), l, own, depth, floor, section, order: list.length - i, v, n: ws.length, drawings: l.versions.length, latest: ws.find((w) => w.status === 'published'), last, lapse, two: sheetKindsOf(l).find((k) => versionsOf(l, k).length > 1), state: !v ? (list.some((x) => x.l.id !== l.id && x.floor === floor && (depth === 1 || x.section.startsWith(section + PATH)) && x.l.versions.length) ? 'parts' : 'nodrawing') : !last ? 'never' : daysSince(last) > days && p.phase === 'construction' ? 'stale' : 'ok' }
    })
  }, [p, s.walks, days])
  const cols: Col<FloorRow>[] = [
    { id: 'building', label: 'Building', width: 150, value: (r) => r.b.name, sort: (r) => r.bi, hidden: true },
    { id: 'floor', label: 'Floor and section', width: 230, value: (r) => r.l.name, sort: (r) => r.order, render: (r) => <Tooltip title={r.depth > 1 ? r.l.name : ''}><Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', pl: (r.depth - 1) * 2.5, minWidth: 0 }}>{r.depth > 1 && <SubdirectoryArrowRightRoundedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}<Typography variant="body2" noWrap sx={{ fontWeight: r.depth === 1 ? TOKENS.weight.medium : undefined }}>{r.own}</Typography></Stack></Tooltip> },
    { id: 'drawing', label: 'Drawing', width: 90, visual: true, value: () => '', render: (r) => <Tooltip title={r.v ? 'Open drawing' : 'Add a drawing'}><Box component="button" aria-label={r.v ? `Open the drawing of ${r.l.name}` : `Add a drawing to ${r.l.name}`} onClick={() => (r.v ? setViewing(r.v.drawingId) : pick(r.l.id))} sx={{ all: 'unset', display: 'inline-flex', cursor: 'pointer', borderRadius: `${TOKENS.radius.sm}px`, '&:hover, &:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}><DrawingThumb d={r.v ? byId(r.v.drawingId) : undefined} h={28} /></Box></Tooltip> },
    { id: 'versions', label: 'Versions', width: 220, value: (r) => r.l.versions.map((x) => `${x.sheet ? `${x.sheet} ` : ''}v${x.version}`).join(', '), render: (r) => (
      <Stack direction="row" spacing={0.5}>
        {sheetKindsOf(r.l).flatMap((k) => versionsOf(r.l, k)).map((x) => {
          const now = currentVersion(r.l, kindOf(x)) === x
          return <Tooltip key={x.drawingId} title={`Open ${byId(x.drawingId)?.name ?? 'drawing'} · ${kindOf(x)} · version ${x.version} · ${fmtDay(x.uploadedAt)}`}><Chip size="small" label={`${x.sheet ? `${x.sheet} ` : ''}v${x.version}`} color={now ? 'primary' : 'default'} variant={now && !x.sheet ? 'filled' : 'outlined'} sx={{ height: 22 }} onClick={() => setViewing(x.drawingId)} /></Tooltip>
        })}
      </Stack>) },
    { id: 'state', label: 'State', width: 160, value: (r) => FLOOR_STATE[r.state].label, sort: (r) => FLOOR_STATE[r.state].order, render: (r) => <Dot color={FLOOR_STATE[r.state].color}>{FLOOR_STATE[r.state].label}</Dot> },
    { id: 'walks', label: 'Walks', type: 'number', width: 80, value: (r) => r.n, text: (r) => (r.n ? String(r.n) : '') },
    { id: 'last', label: 'Last walk', type: 'date', width: 120, value: (r) => r.last ?? '', text: (r) => (r.last ? fmtDay(r.last) : '') },
  ]
  const divided = rows.some((r) => r.depth > 1)
  const levelActions = (r: FloorRow) => { const { l, own, depth, latest, lapse, two, b, floor, section } = r; const what = depth === 1 ? 'level' : 'section'; const before = leafSections(p, floor.id); const fit = () => { const q = getProjects().find((x) => x.id === p.id); if (q) workActions.fitSections(q, floor.id, before) }; return (
    <>
      {latest && <IconBtn label={`Walk through, ${fmtDay(latest.at)}`} onClick={() => goTo({ tab: 'walkthrough', walk: { id: latest.id }, fromSetup: true })}><DirectionsWalkRoundedIcon /></IconBtn>}
      {lapse && <IconBtn label={`Time-lapse: one spot over ${lapse.length} walks`} onClick={() => goTo({ tab: 'walkthrough', walk: { id: lapse[0].id, lapse: true }, fromSetup: true })}><TimelapseRoundedIcon /></IconBtn>}
      {two && <IconBtn label="Compare two versions of the drawing" onClick={() => setCompare({ l, kind: two })}><CompareRoundedIcon /></IconBtn>}
      <MoreMenu label={`Options for ${l.name}`} items={[
        { label: 'Add drawings', icon: <UploadFileRoundedIcon />, onClick: () => pick(l.id) },
        ...(depth < MAX_DEPTH ? [{ label: depth === 1 ? 'Divide into sections' : 'Divide into sub-sections', icon: <CallSplitRoundedIcon />, onClick: () => setAddS(r) }] : []),
        ...(depth === 1 && sectionsIn(b, l.id).length ? [{ label: 'Use these sections on other floors', icon: <ContentCopyRoundedIcon />, onClick: () => setCopyS(r) }] : []),
        ...(free.length ? [{ label: 'Use a drawing already uploaded', icon: <PictureAsPdfOutlinedIcon />, onClick: (el: HTMLElement) => setMenu({ el, levelId: l.id }) }] : []),
        { label: `Rename ${what}`, icon: <EditOutlinedIcon />, onClick: async () => { const n = await askText(`Rename ${what}`, 'Name', own); if (!n || n === own) return; projectActions.renameLevel(p.id, l.id, n); if (depth > 1) workActions.renameSection(p.id, floor.id, section, [...section.split(PATH).slice(0, -1), n].join(PATH)) } },
        ...sheetKindsOf(l).flatMap((k) => versionsOf(l, k)).map((x) => ({ label: `Remove ${kindOf(x).toLowerCase()} v${x.version}`, icon: <RemoveCircleOutlineRoundedIcon />, onClick: async () => { if (await askConfirm(`Remove ${kindOf(x).toLowerCase()} v${x.version} from ${l.name}?`, 'It moves to "Not placed"; its walks are kept.', 'Remove')) projectActions.withdrawVersion(p.id, l.id, x.drawingId) } })),
        { label: `Delete ${what}`, icon: <DeleteOutlineRoundedIcon />, danger: true, onClick: async () => { const inside = sectionsIn(b, l.id).length; if (!await askConfirm(`Delete ${l.name}?`, `${inside ? 'The sections inside it go too. ' : ''}Drawings move to "Not placed"; walks are kept.${depth > 1 ? ' Work marked only in this section no longer counts for the floor.' : ''}`, `Delete ${what}`)) return; projectActions.deleteLevel(p.id, l.id); if (depth > 1) fit() } },
      ]} />
    </>
  ) }
  const buildingMenu = (b: Building) => (
    <MoreMenu label={`Options for ${b.name}`} items={[
      { label: 'Add a level', icon: <AddRoundedIcon />, onClick: () => setAddL(b.id) },
      { label: 'Rename', icon: <EditOutlinedIcon />, onClick: async () => { const n = await askText('Rename building', 'Building name', b.name); if (n) projectActions.renameBuilding(p.id, b.id, n) } },
      { label: 'Delete building', icon: <DeleteOutlineRoundedIcon />, danger: true, onClick: async () => { if (await askConfirm(`Delete ${b.name}?`, `Its ${floorsOf(b).length} levels go too. Drawings move to "Not placed"; walks are kept.`, 'Delete building')) projectActions.deleteBuilding(p.id, b.id) } },
    ]} />
  )
  return (
    <Stack spacing={1.5}>
      <input ref={fileRef} hidden multiple type="file" accept={DRAWING_TYPES} aria-label="Drawings for this site" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; importDrawings({ projectId: p.id, files, levelId: target.current ?? undefined }) }} />
      <Box onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }} onDragLeave={() => setOver(false)} onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setOver(false); importDrawings({ projectId: p.id, files: [...e.dataTransfer.files] }) }}
        sx={{ borderRadius: `${TOKENS.radius.lg}px`, outline: over ? '2px dashed' : 'none', outlineColor: 'primary.main', outlineOffset: 4 }}>
        <DataTable id="floors" title={`Floors ${p.name}`} cols={cols} rows={parts || !divided ? rows : rows.filter((r) => r.depth === 1)} rowKey={(r) => r.l.id} quick={['building', 'state']}
          left={divided ? <Chip label={parts ? 'Hide sections' : 'Show sections'} onClick={() => setParts(!parts)} variant="outlined" /> : undefined} sort={[{ col: 'floor', dir: 'desc' }]} group={['building']} offset={400}
          groupActions={(c, g) => (c === 'building' ? buildingMenu(g[0].b) : null)} actions={levelActions} actionsWidth={170}
          right={<><IconBtn label="Add a building or outside block" onClick={() => setAddB(true)}><DomainAddOutlinedIcon /></IconBtn><Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => pick(null)}>Add drawings</Button></>}
          empty="No floors yet. Add a building, or drop drawings here." />
        {p.buildings.filter((b) => !b.levels.length).map((b) => <Stack key={b.id} direction="row" spacing={1} sx={{ alignItems: 'center', px: 1.25, pt: 1 }}><ApartmentRoundedIcon fontSize="small" /><Typography variant="body2" sx={{ flex: 1 }}>{b.name}: no floors yet</Typography>{buildingMenu(b)}</Stack>)}
      </Box>
      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        {free.map((id) => (
          <MenuItem key={id} onClick={() => { projectActions.addVersion(p.id, menu!.levelId, id); setMenu(null) }}>
            <ListItemIcon><PictureAsPdfOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText primary={byId(id)?.name ?? id} secondary={`${s.walks.filter((w) => w.drawingId === id).length} walks · already uploaded`} />
          </MenuItem>
        ))}
      </Menu>
      {p.unassigned.length > 0 && (
        <Box sx={{ mt: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}><Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>Not placed yet</Typography><InfoTip label="About: not placed">These drawings belong to the site but not to a level. Click one to look at it, then use the ⋮ menu of a level to place it.</InfoTip></Stack>
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {p.unassigned.map((id) => (
              <Stack key={id} spacing={0.25} sx={{ width: 128 }}>
                <Box component="button" aria-label={`Open ${byId(id)?.name ?? 'drawing'}`} onClick={() => setViewing(id)} sx={{ all: 'unset', display: 'flex', cursor: 'pointer', borderRadius: `${TOKENS.radius.lg}px`, '&:hover, &:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}><DrawingThumb d={byId(id)} h={80} /></Box>
                <Stack direction="row" sx={{ alignItems: 'center' }}>
                  <Typography variant="caption" noWrap sx={{ flex: 1 }}>{byId(id)?.name ?? id}</Typography>
                  {!s.walks.some((w) => w.drawingId === id) && <IconBtn label="Delete this drawing" onClick={async () => { if (await askConfirm('Delete this drawing?', `${byId(id)?.name ?? 'It'} is removed for good. No walk uses it.`, 'Delete drawing')) { projectActions.removeUnassigned(p.id, id); walkActions.removeDrawing(id) } }}><DeleteOutlineRoundedIcon /></IconBtn>}
                </Stack>
              </Stack>
            ))}
          </Stack>
        </Box>
      )}
      <DrawingViewer p={p} id={viewing} onOpen={setViewing} onCompare={(l, kind) => setCompare({ l, kind })} />
      <AddLevelDialog p={p} buildingId={addL} onClose={() => setAddL(null)} />
      {addS && <SectionsDialog p={p} b={addS.b} at={addS.l} inside={addS.depth > 1} onClose={() => setAddS(null)} />}
      {copyS && <CopySectionsDialog p={p} b={copyS.b} from={copyS.l} onClose={() => setCopyS(null)} />}
      <CompareVersions level={compare?.l ?? null} kind={compare?.kind ?? 'Floor plan'} byId={byId} walks={walks} onClose={() => setCompare(null)} />
      <AddBuildingDialog open={addB} onClose={() => setAddB(false)} onAdd={(n, levels, outside, files) => { const buildingId = projectActions.addBuilding(p.id, n, levels, outside); importDrawings({ projectId: p.id, files, buildingId }); setAddB(false) }} />
    </Stack>
  )
}

/** Two versions of a level: side by side, or one over the other with a slider (walls added / removed show as the slider moves). */
function CompareVersions({ level, kind, byId, walks, onClose }: { level: Level | null; kind: SheetKind; byId: (id: string) => WalkDrawing | undefined; walks: Walk[]; onClose: () => void }) {
  const vs = level ? versionsOf(level, kind) : []
  const [a, setA] = useState(0)
  const [b, setB] = useState(1)
  const [mode, setMode] = useState<'side' | 'swipe'>('swipe')
  const [cut, setCut] = useState(50)
  const A = vs.at(Math.min(a, vs.length - 1)), B = vs.at(Math.min(b, vs.length - 1))
  const lastWalk = (v?: { drawingId: string }) => walks.filter((w) => w.drawingId === v?.drawingId && w.status === 'published').sort((x, y) => y.at.localeCompare(x.at))[0]
  const wa = lastWalk(A), wb = lastWalk(B), both = !!wa && !!wb && wa.id !== wb.id
  const pic = (id?: string) => { const d = id ? byId(id) : undefined; return d?.src ? <img src={d.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} /> : <Box sx={{ height: '100%', '& > div': { width: '100%', height: '100%', border: 0 } }}><DrawingThumb d={d} h={300} /></Box> }
  return (
    <Dialog open={!!level} onClose={onClose} maxWidth="lg" fullWidth>
      {level && (
        <>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, pt: 1.5 }}>
            <CompareRoundedIcon />
            <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium, flex: 1 }}>{level.name}{kind === 'Floor plan' ? '' : `, ${kind.toLowerCase()}`}: compare versions</Typography>
            <TextField select size="small" value={a} onChange={(e) => setA(Number(e.target.value))}>{vs.map((v, i) => <MenuItem key={v.drawingId} value={i}>v{v.version}</MenuItem>)}</TextField>
            <Typography variant="body2">with</Typography>
            <TextField select size="small" value={b} onChange={(e) => setB(Number(e.target.value))}>{vs.map((v, i) => <MenuItem key={v.drawingId} value={i}>v{v.version}</MenuItem>)}</TextField>
            <Chip label="Swipe" onClick={() => setMode('swipe')} color={mode === 'swipe' ? 'primary' : 'default'} />
            <Chip label="Side by side" onClick={() => setMode('side')} color={mode === 'side' ? 'primary' : 'default'} />
            <Tooltip title={both ? 'Both drawings and both recordings, side by side' : 'Needs a published walk on each of these versions'}><span><Button size="small" variant="contained" startIcon={<DirectionsWalkRoundedIcon />} disabled={!both} onClick={() => goTo({ tab: 'walkthrough', walk: { id: wa!.id, versus: wb!.id }, fromSetup: true })}>Compare walks</Button></span></Tooltip>
            <IconBtn close label="Close" onClick={onClose}><CloseRoundedIcon /></IconBtn>
          </Stack>
          <Box sx={{ p: 2 }}>
            {mode === 'side' ? (
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, height: '65vh' }}>
                <Box sx={{ bgcolor: '#FFFFFF', borderRadius: 2, overflow: 'hidden' }}>{pic(A?.drawingId)}</Box>
                <Box sx={{ bgcolor: '#FFFFFF', borderRadius: 2, overflow: 'hidden' }}>{pic(B?.drawingId)}</Box>
              </Box>
            ) : (
              <Box sx={{ position: 'relative', height: '65vh', bgcolor: '#FFFFFF', borderRadius: 2, overflow: 'hidden' }}
                onPointerMove={(e) => { if (e.buttons !== 1) return; const r = e.currentTarget.getBoundingClientRect(); setCut(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))) }}
                onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); setCut(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))) }}>
                <Box sx={{ position: 'absolute', inset: 0 }}>{pic(B?.drawingId)}</Box>
                <Box sx={{ position: 'absolute', inset: 0, clipPath: `inset(0 ${100 - cut}% 0 0)` }}>{pic(A?.drawingId)}</Box>
                <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${cut}%`, width: 2, bgcolor: TOKENS.data.path, cursor: 'ew-resize' }} />
                <Chip size="small" label={`v${A?.version}`} sx={{ position: 'absolute', top: 8, left: 8 }} />
                <Chip size="small" label={`v${B?.version}`} sx={{ position: 'absolute', top: 8, right: 8 }} />
              </Box>
            )}
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1 }}>Drag across the drawing to swipe between versions. Automatic marking of walls added and removed comes with vector drawings (DWG / vector PDF).</Typography>
          </Box>
        </>
      )}
    </Dialog>
  )
}

function AddBuildingDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (name: string, levels: string[], outside: boolean, files: File[]) => void }) {
  const [name, setName] = useState('')
  const [floors, setFloors] = useState('5')
  const [base, setBase] = useState('0')
  const [outside, setOutside] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const levels = () => [...Array.from({ length: Number(base) || 0 }, (_, i) => `Basement ${(Number(base) || 0) - i}`), ...Array.from({ length: Math.max(1, Number(floors) || 1) }, (_, i) => (i === 0 ? 'Ground floor' : `Floor ${i}`))]
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Add a building or block</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Tower C, Sports complex, Parking" />
          <Stack direction="row" spacing={2}>
            <TextField type="number" label="Floors" value={floors} onChange={(e) => setFloors(e.target.value)} />
            <TextField type="number" label="Basements" value={base} onChange={(e) => setBase(e.target.value)} />
          </Stack>
          <Chip label={outside ? 'Outside block' : 'Main building'} onClick={() => setOutside(!outside)} variant="outlined" sx={{ alignSelf: 'flex-start' }} />
          <DrawingFiles label="Add drawings" files={files} onFiles={setFiles} />
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!name.trim()} onClick={() => { onAdd(name.trim(), levels(), outside, files); setName(''); setFiles([]) }}>Add</Button></DialogActions>
    </Dialog>
  )
}

/* ---------- team & access */
function Team({ p }: { p: Project }) {
  const [add, setAdd] = useState(false)
  const scopes = ['Whole site', ...p.buildings.map((b) => b.name), ...allPlaces(p).map(({ b, l }) => `${b.name} · ${l.name}`)]
  return (
    <Stack spacing={2}>
      <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">People with access</Typography><InfoTip label="About: access">Access is given per site, then narrowed to a building or level, and optionally until a date (for contractors). Lists, search, dashboards, shared links and exports all follow it. Every view, change and download is logged.</InfoTip></Stack>}
        actions={<IconBtn label="Give someone access" onClick={() => setAdd(true)}><PersonAddAltRoundedIcon /></IconBtn>}>
        <Stack divider={<Box sx={(t) => ({ borderTop: `1px solid ${t.palette.divider}` })} />}>
          {p.members.map((m) => (
            <Stack key={m.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 1 }}>
              <Box sx={(t) => ({ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: TOKENS.weight.medium, bgcolor: alpha(t.palette.primary.main, 0.12), color: 'primary.main' })}>{m.name.split(' ').map((x) => x[0]).slice(0, 2).join('')}</Box>
              <Box sx={{ minWidth: 220 }}>
                <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{m.name}</Typography>
                <Typography variant="caption" color="textSecondary">{m.email} · {m.org}</Typography>
              </Box>
              <Tooltip title={MEMBER_ROLES.find((r) => r.id === m.role)?.can ?? ''}><Chip size="small" label={m.role} color={m.role === 'External' ? 'warning' : 'default'} sx={{ fontWeight: TOKENS.weight.medium }} /></Tooltip>
              <Typography variant="body2" color="textSecondary" sx={{ flex: 1 }}>{m.scope}{m.until ? ` · until ${fmtDay(m.until)}` : ''}</Typography>
              <IconBtn label="Remove access" disabled={m.role === 'Admin' && p.members.filter((x) => x.role === 'Admin').length === 1} onClick={() => projectActions.removeMember(p.id, m.id)}><DeleteOutlineRoundedIcon /></IconBtn>
            </Stack>
          ))}
        </Stack>
      </TmCard>
      <TmCard title={<Typography variant="h6">Roles</Typography>}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {MEMBER_ROLES.map((r) => (
            <Box key={r.id} sx={(t) => ({ p: 1.5, borderRadius: `${TOKENS.radius.lg}px`, border: `1px solid ${t.palette.divider}` })}>
              <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{r.id}</Typography>
              <Typography variant="caption" color="textSecondary">{r.can}</Typography>
            </Box>
          ))}
        </Box>
      </TmCard>
      <AddMemberDialog open={add} scopes={scopes} onClose={() => setAdd(false)} onAdd={(m) => { projectActions.addMember(p.id, m); setAdd(false) }} />
    </Stack>
  )
}

function AddMemberDialog({ open, scopes, onClose, onAdd }: { open: boolean; scopes: string[]; onClose: () => void; onAdd: (m: { name: string; email: string; org: string; role: MemberRole; scope: string; until?: string }) => void }) {
  const [f, setF] = useState({ name: '', email: '', org: '', role: 'Viewer' as MemberRole, scope: 'Whole site', until: '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Give access</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
          <TextField label="Name" value={f.name} onChange={set('name')} autoFocus />
          <TextField label="Email" value={f.email} onChange={set('email')} />
          <TextField label="Organisation" value={f.org} onChange={set('org')} />
          <TextField select label="Role" value={f.role} onChange={set('role')}>{MEMBER_ROLES.map((r) => <MenuItem key={r.id} value={r.id}>{r.id}</MenuItem>)}</TextField>
          <TextField select label="Can see" value={f.scope} onChange={set('scope')} sx={{ gridColumn: '1 / -1' }}>{scopes.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
          <TextField type="date" label="Access until (optional)" value={f.until} onChange={set('until')} slotProps={{ inputLabel: { shrink: true } }} />
        </Box>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!f.name.trim() || !/@/.test(f.email)} onClick={() => onAdd({ ...f, until: f.until || undefined })}>Give access</Button></DialogActions>
    </Dialog>
  )
}
