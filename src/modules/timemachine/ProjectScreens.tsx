import { useMemo, useRef, useState, type ReactNode } from 'react'
import { alpha, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import WorkspacesOutlinedIcon from '@mui/icons-material/WorkspacesOutlined'
import { AiButton } from './aiAssistant'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import ApartmentRoundedIcon from '@mui/icons-material/ApartmentRounded'
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import EventRoundedIcon from '@mui/icons-material/EventRounded'
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined'
import FlagRoundedIcon from '@mui/icons-material/FlagRounded'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded'
import TimelapseRoundedIcon from '@mui/icons-material/TimelapseRounded'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import VideoFileOutlinedIcon from '@mui/icons-material/VideoFileOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import CompareRoundedIcon from '@mui/icons-material/CompareRounded'
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded'
import RemoveCircleOutlineRoundedIcon from '@mui/icons-material/RemoveCircleOutlineRounded'
import PersonAddAltRoundedIcon from '@mui/icons-material/PersonAddAltRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined'
import UnarchiveOutlinedIcon from '@mui/icons-material/UnarchiveOutlined'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import HomeWorkOutlinedIcon from '@mui/icons-material/HomeWorkOutlined'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { TOKENS, cardShadow, readable } from '../../theme/graphite'
import { AskHost, askConfirm, askText } from '../../components/AskDialog'
import { IconTabs, type IconTabItem } from '../../components/ui/figma'
import InfoTip from '../tickets/InfoTip'
import { IconBtn } from './tmWizard'
import { TmCard } from './tmUi'
import { fileToPicture } from './SetupScreens'
import { AddLevelDialog, DrawingFiles, ImportHost, importDrawings } from './DrawingImport'
import { DrawingViewer } from './DrawingViewer'
import { DRAWING_TYPES } from './drawingFiles'
import { Signature } from './projectLook'
import { ProgressBar } from './WorkScreens'
import { projectProgress, useWork, workActions } from './workData'
import { Meta, WalksSetup, type WalkScreen } from './WalkScreens'
import { goTo } from './workNav'
import { useWalks, walkActions, type Walk, type WalkDrawing } from './walkData'
import {
  allLevels, currentVersion, getProjects, kindOf, MEMBER_ROLES, PHASES, projectActions, projectDrawingIds, sheetKindsOf, useProjects, versionsOf,
  type Building, type CompanyRole, type Level, type MemberRole, type Phase, type Project, type ProjectType, type SheetKind,
} from './projectData'

const S = TOKENS.status
const DAY = 864e5
const fmtDay = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const daysSince = (iso?: string) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY) : Infinity)
const STALE_DAYS = 14

/* ---------- numbers for a project, from its walks */
function useProjectStats(p: Project) {
  const s = useWalks()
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
    const withDrawing = levels.filter(({ l }) => l.versions.length > 0)
    const recent = withDrawing.filter(({ l }) => walks.some((w) => l.versions.some((v) => v.drawingId === w.drawingId) && daysSince(w.at) <= STALE_DAYS))
    return { walks, published, review, processing, last, months, levels, withDrawing, recent }
  }, [p, s.walks])
}
const walksOfLevel = (l: Level, walks: Walk[]) => walks.filter((w) => l.versions.some((v) => v.drawingId === w.drawingId)).sort((a, b) => b.at.localeCompare(a.at))

const PHASE_COLOR: Record<Phase, string> = { design: TOKENS.light.textSecondary, construction: TOKENS.light.primary, handover: S.info, maintenance: S.success }
function PhaseChip({ phase }: { phase: Phase }) {
  const c = PHASE_COLOR[phase]
  return <Chip size="small" label={PHASES.find((x) => x.id === phase)!.label} sx={{ height: 24, bgcolor: 'background.paper', color: 'text.primary', '&::before': { content: '""', width: 8, height: 8, ml: 1, borderRadius: '50%', bgcolor: c } }} />
}

/* ================================================================ Portfolio (landing) */
export function ProjectsHome({ onOpen }: { onOpen: (id: string) => void }) {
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
        <AiButton where="All projects" suggestions={['What is behind plan?', 'When did the electrical work start and finish in Villa A?', 'What changed in the last two weeks?']} />
        <IconBtn label="Reset demo projects" onClick={() => { projectActions.reset(); workActions.reset() }}><RestartAltRoundedIcon /></IconBtn>
        <Tooltip title="New project">
          <IconButton aria-label="New project" onClick={() => setNewOpen(true)} sx={(t) => ({ width: 40, height: 40, bgcolor: t.palette.primary.main, color: t.palette.primary.contrastText, '&:hover': { bgcolor: t.palette.primary.dark } })}><AddRoundedIcon /></IconButton>
        </Tooltip>
      </Stack>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
        {shown.map((p) => <ProjectCard key={p.id} p={p} onOpen={() => onOpen(p.id)} />)}
        {!shown.length && <Typography color="textSecondary" sx={{ py: 6, textAlign: 'center', gridColumn: '1 / -1' }}>No projects here.</Typography>}
      </Box>
      <NewProjectDialog open={newOpen} onClose={() => setNewOpen(false)} onCreated={(id) => { setNewOpen(false); onOpen(id) }} />
    </Stack>
  )
}

function ProjectCard({ p, onOpen }: { p: Project; onOpen: () => void }) {
  const st = useProjectStats(p)
  const pr = projectProgress(p.id, useWork().items)
  // Work can have been seen on walks that are not in this demo.
  const last = [st.last?.slice(0, 10), pr.asOf].filter((x) => !!x).sort().at(-1)
  const stale = last && daysSince(last) > STALE_DAYS && p.phase === 'construction'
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
      <DialogTitle>New project</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
          <TextField label="Project name" value={f.name} onChange={set('name')} autoFocus sx={{ gridColumn: '1 / -1' }} />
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
      <DialogTitle>Edit project</DialogTitle>
      {p && (
        <DialogContent dividers>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
            <TextField label="Project name" value={v.name} onChange={set('name')} sx={{ gridColumn: '1 / -1' }} />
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
type PTab = 'overview' | 'walks' | 'team'
const PTABS: IconTabItem<PTab>[] = [
  { value: 'walks', label: 'Walks', icon: <VideoFileOutlinedIcon /> },
  { value: 'overview', label: 'Site configuration', icon: <AccountTreeOutlinedIcon /> },
  { value: 'team', label: 'Team & access', icon: <GroupOutlinedIcon /> },
]

export function ProjectPage({ id, onBack, tab, setTab }: { id: string; onBack: () => void; tab: PTab; setTab: (t: PTab) => void }) {
  const p = useProjects().find((x) => x.id === id)
  const photoRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState(false)
  const [walkScreen, setWalkScreen] = useState<WalkScreen>({ kind: 'list' })
  const busy = tab === 'walks' && walkScreen.kind !== 'list'
  if (!p) return <TmCard title="Project"><Typography color="textSecondary">This project no longer exists.</Typography><Button onClick={onBack} sx={{ mt: 1 }}>Back to projects</Button></TmCard>
  return (
    <Stack spacing={1.5}>
      <Box sx={{ position: 'relative' }}>
        <Signature p={p} h={132} radius={TOKENS.radius.lg} />
        <Stack direction="row" spacing={1.5} sx={{ position: 'absolute', inset: 0, p: 2, alignItems: 'flex-end', color: '#FFFFFF' }}>
          <Tooltip title="All projects"><IconButton aria-label="All projects" onClick={onBack} sx={{ position: 'absolute', top: 12, left: 12, bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}><ArrowBackRoundedIcon /></IconButton></Tooltip>
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontFamily: TOKENS.font.heading, fontWeight: TOKENS.weight.display, fontSize: TOKENS.size.title1, lineHeight: 1.15 }}>{p.name}</Typography>
            <Typography variant="body2" sx={{ opacity: 0.9 }}>{p.city} · {p.type} · {p.role} · {fmtDay(p.start)} → {fmtDay(p.end)}</Typography>
          </Box>
          <PhaseStepper p={p} />
          <Stack direction="row" spacing={0.5} sx={{ position: 'absolute', top: 12, right: 12, alignItems: 'center' }}>
            <AiButton where={p.name} project={p.id} suggestions={['What is behind plan?', 'When did the electrical work start and finish?', 'What changed in the last two weeks?']} />
            <MoreMenu label="Project options" onDark items={[
              { label: 'Edit project details', icon: <EditOutlinedIcon />, onClick: () => setEditing(true) },
              { label: 'Change cover photo', icon: <AddPhotoAlternateOutlinedIcon />, onClick: () => photoRef.current?.click() },
              { label: p.archived ? 'Bring back to active' : 'Archive (stays searchable)', icon: p.archived ? <UnarchiveOutlinedIcon /> : <ArchiveOutlinedIcon />, onClick: () => projectActions.archive(p.id, !p.archived) },
              { label: 'Delete project', icon: <DeleteOutlineRoundedIcon />, danger: true, onClick: async () => { if (await askConfirm(`Delete ${p.name}?`, 'Its walks and drawings stay in the system but leave this project. This cannot be undone.', 'Delete project')) { projectActions.remove(p.id); onBack() } } },
            ]} />
            {!busy && <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => { setTab('walks'); setWalkScreen({ kind: 'new' }) }} sx={{ ml: 0.5, bgcolor: '#FFFFFF', color: TOKENS.light.text, '&:hover': { bgcolor: '#ECEFF1' } }}>Add walk</Button>}
          </Stack>
          <input ref={photoRef} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) projectActions.update(p.id, { photo: await fileToPicture(f, 900) }) }} />
        </Stack>
      </Box>
      <IconTabs value={tab} onChange={(t) => { setWalkScreen({ kind: 'list' }); setTab(t) }} items={PTABS} />
      {tab === 'overview' && <SiteTree p={p} />}
      {tab === 'walks' && !busy && <WalkStats p={p} />}
      {tab === 'walks' && <WalksSetup scope={projectDrawingIds(p)} onNewDrawing={(d) => projectActions.addUnassigned(p.id, d)} title={`Walks · ${p.name}`} ctl={[walkScreen, setWalkScreen]} />}
      {tab === 'team' && <Team p={p} />}
      <AskHost />
      <ImportHost p={p} />
      <EditProjectDialog p={editing ? p : null} onClose={() => setEditing(false)} />
    </Stack>
  )
}
export type { PTab }

function PhaseStepper({ p }: { p: Project }) {
  const at = PHASES.findIndex((x) => x.id === p.phase)
  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', bgcolor: TOKENS.overlay.bg, borderRadius: `${TOKENS.radius.pill}px`, p: 0.5, backdropFilter: 'blur(8px)' }}>
      {PHASES.map((ph, i) => (
        <Tooltip key={ph.id} title={i === at ? `Current phase: ${ph.label}` : `Set phase: ${ph.label}`}>
          <Box role="button" tabIndex={0} onClick={() => projectActions.update(p.id, { phase: ph.id })}
            sx={{ cursor: 'pointer', px: 1.25, height: 28, display: 'flex', alignItems: 'center', borderRadius: `${TOKENS.radius.pill}px`, fontSize: TOKENS.size.footnote, fontWeight: TOKENS.weight.medium, color: i <= at ? '#FFFFFF' : 'rgba(255,255,255,0.55)', bgcolor: i === at ? TOKENS.overlay.controlHover : 'transparent' }}>
            {ph.label.split(' ')[0]}
          </Box>
        </Tooltip>
      ))}
    </Stack>
  )
}

/* ---------- numbers of the walks, and the site as a tree (project → buildings → levels, each level with its drawing) */
function Stat({ icon, label, value, sub, color }: { icon: ReactNode; label: string; value: ReactNode; sub?: string; color?: string }) {
  return (
    <Box sx={(t) => ({ p: 2, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode) })}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: (t) => (color ? readable(color, t.palette.mode) : 'text.secondary'), '& svg': { fontSize: 18 } }}>{icon}<Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium }}>{label}</Typography></Stack>
      <Typography sx={{ fontFamily: TOKENS.font.heading, fontSize: TOKENS.size.title1, fontWeight: TOKENS.weight.display, mt: 0.5, color: (t) => (color ? readable(color, t.palette.mode) : 'text.primary') }}>{value}</Typography>
      {sub && <Typography variant="caption" color="textSecondary">{sub}</Typography>}
    </Box>
  )
}

function WalkStats({ p }: { p: Project }) {
  const st = useProjectStats(p)
  const coverage = st.withDrawing.length ? Math.round((st.recent.length / st.withDrawing.length) * 100) : 0
  return (
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        <Stat icon={<DirectionsWalkRoundedIcon />} label="Published walks" value={st.published.length} sub={st.months ? `over ${st.months} month${st.months > 1 ? 's' : ''}` : 'none yet'} />
        <Stat icon={<EventRoundedIcon />} label="Last walk" value={st.last ? `${daysSince(st.last)} d` : '—'} sub={st.last ? fmtDay(st.last) : 'no walk yet'} color={st.last && daysSince(st.last) > STALE_DAYS ? S.warning : undefined} />
        <Stat icon={<LayersOutlinedIcon />} label={`Walked in last ${STALE_DAYS} days`} value={`${coverage}%`} sub={`${st.recent.length} of ${st.withDrawing.length} levels with a drawing`} />
        <Stat icon={<FlagRoundedIcon />} label="Waiting for review" value={st.review} sub={st.processing ? `${st.processing} processing` : 'nothing processing'} color={st.review ? S.warning : undefined} />
      </Box>
  )
}

function DrawingThumb({ d, h = 64 }: { d?: WalkDrawing; h?: number }) {
  return (
    <Box sx={(t) => ({ width: h * 1.6, height: h, borderRadius: `${TOKENS.radius.lg}px`, overflow: 'hidden', flexShrink: 0, border: `1px solid ${t.palette.divider}`, bgcolor: '#FFFFFF', display: 'grid', placeItems: 'center' })}>
      {d?.src ? <img src={d.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        : d?.rooms ? <svg viewBox="0 0 1000 600" width="100%" height="100%">{d.rooms.map((r) => <rect key={r.name} x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke={TOKENS.data.ink} strokeWidth={8} />)}</svg>
          : <PictureAsPdfOutlinedIcon sx={{ color: 'text.disabled', fontSize: 18 }} />}
    </Box>
  )
}

interface MoreItem { label: string; icon: ReactNode; onClick: (el: HTMLElement) => void; danger?: boolean }
/** Everything that changes a thing sits behind one ⋮ button; what people open every day stays outside it. */
function MoreMenu({ label, items, onDark }: { label: string; items: MoreItem[]; onDark?: boolean }) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  return (
    <>
      {onDark
        ? <Tooltip title={label}><IconButton aria-label={label} onClick={(e) => setEl(e.currentTarget)} sx={{ bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}><MoreVertRoundedIcon /></IconButton></Tooltip>
        : <IconBtn label={label} onClick={(e) => setEl(e.currentTarget)}><MoreVertRoundedIcon /></IconBtn>}
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)}>
        {items.map((x) => (
          <MenuItem key={x.label} onClick={() => { const at = el!; setEl(null); x.onClick(at) }} sx={{ color: (t) => (x.danger ? readable(S.danger, t.palette.mode) : undefined), '& .MuiListItemIcon-root': { color: 'inherit' } }}>
            <ListItemIcon>{x.icon}</ListItemIcon><ListItemText>{x.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

/** Tree lines: a vertical rule per depth and an elbow into the row. */
function Indent({ depth, last }: { depth: number; last: boolean }) {
  return (
    <Box sx={{ display: 'flex', alignSelf: 'stretch', flexShrink: 0 }}>
      {Array.from({ length: depth }, (_, i) => (
        <Box key={i} sx={(t) => ({ width: 24, position: 'relative', '&::before': i === depth - 1 ? { content: '""', position: 'absolute', left: 11, top: 0, bottom: last ? '50%' : 0, borderLeft: `1.5px solid ${t.palette.divider}` } : { content: '""', position: 'absolute', left: 11, top: 0, bottom: 0, borderLeft: `1.5px solid ${t.palette.divider}` }, '&::after': i === depth - 1 ? { content: '""', position: 'absolute', left: 11, top: '50%', width: 12, borderTop: `1.5px solid ${t.palette.divider}` } : undefined })} />
      ))}
    </Box>
  )
}

function SiteTree({ p }: { p: Project }) {
  const s = useWalks()
  const walks = s.walks.filter((w) => projectDrawingIds(p).includes(w.drawingId))
  const [closed, setClosed] = useState<string[]>([])
  const [compare, setCompare] = useState<{ l: Level; kind: SheetKind } | null>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  const [addB, setAddB] = useState(false)
  const [addL, setAddL] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const [menu, setMenu] = useState<{ el: HTMLElement; levelId: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const target = useRef<string | null>(null)
  const byId = (id: string) => s.drawings.find((d) => d.id === id)
  // Drawings that can be attached: not placed in this project, or in no project at all (uploaded before projects existed).
  const free = [...p.unassigned, ...s.drawings.filter((d) => !getProjects().some((x) => projectDrawingIds(x).includes(d.id))).map((d) => d.id)]
  const pick = (levelId: string | null) => { target.current = levelId; fileRef.current?.click() }
  const row = (sx?: object) => ({ alignItems: 'center', minHeight: 52, pr: 1, ...sx })
  return (
    <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Site</Typography><InfoTip label="About: site">The project as a tree: buildings and outside blocks, then their levels. Each level carries its drawing with every version; walks stay on the version they were processed on. A level not walked for {STALE_DAYS} days during construction is marked.</InfoTip></Stack>}
      actions={<><Button variant="contained" startIcon={<UploadFileRoundedIcon />} onClick={() => pick(null)}>Add drawings</Button><IconBtn label="Add a building or outside block" onClick={() => setAddB(true)}><AddRoundedIcon /></IconBtn></>}>
      <input ref={fileRef} hidden multiple type="file" accept={DRAWING_TYPES} aria-label="Drawings for this project" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; importDrawings({ projectId: p.id, files, levelId: target.current ?? undefined }) }} />
      <Box onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }} onDragLeave={() => setOver(false)} onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setOver(false); importDrawings({ projectId: p.id, files: [...e.dataTransfer.files] }) }}
        sx={{ borderRadius: `${TOKENS.radius.lg}px`, outline: over ? '2px dashed' : 'none', outlineColor: 'primary.main', outlineOffset: 4 }}>
        <Stack direction="row" spacing={1} sx={row()}>
          <WorkspacesOutlinedIcon color="primary" />
          <Typography variant="body1" sx={{ fontWeight: TOKENS.weight.medium }}>{p.name}</Typography>
          <Typography variant="caption" color="textSecondary">{p.buildings.length} building{p.buildings.length === 1 ? '' : 's'} · {allLevels(p).length} levels</Typography>
        </Stack>
        {p.buildings.map((b, bi) => {
          const isOpen = !closed.includes(b.id)
          const lastB = bi === p.buildings.length - 1
          const placed = b.levels.filter((l) => l.versions.length).length
          return (
            <Box key={b.id}>
              <Stack direction="row" spacing={1} sx={(t) => ({ ...row(), borderRadius: `${TOKENS.radius.lg}px`, '&:hover': { bgcolor: alpha(t.palette.text.primary, 0.04) } })}>
                <Indent depth={1} last={lastB} />
                <IconButton size="small" aria-label={isOpen ? 'Fold' : 'Open'} onClick={() => setClosed(isOpen ? [...closed, b.id] : closed.filter((x) => x !== b.id))}>{isOpen ? <ExpandMoreRoundedIcon /> : <ChevronRightRoundedIcon />}</IconButton>
                {b.outside ? <HomeWorkOutlinedIcon fontSize="small" /> : <ApartmentRoundedIcon fontSize="small" />}
                <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{b.name}</Typography>
                <Meta icon={<LayersOutlinedIcon />} label={`${placed} of ${b.levels.length} levels have a drawing`} value={`${placed}/${b.levels.length}`} />
                <Box sx={{ flex: 1 }} />
                <MoreMenu label={`Options for ${b.name}`} items={[
                  { label: 'Add a level', icon: <AddRoundedIcon />, onClick: () => setAddL(b.id) },
                  { label: 'Rename', icon: <EditOutlinedIcon />, onClick: async () => { const n = await askText('Rename building', 'Building name', b.name); if (n) projectActions.renameBuilding(p.id, b.id, n) } },
                  { label: 'Delete building', icon: <DeleteOutlineRoundedIcon />, danger: true, onClick: async () => { if (await askConfirm(`Delete ${b.name}?`, `Its ${b.levels.length} levels go too. Drawings move to "Not placed"; walks are kept.`, 'Delete building')) projectActions.deleteBuilding(p.id, b.id) } },
                ]} />
              </Stack>
              {isOpen && [...b.levels].reverse().map((l, li, arr) => {
                const v = currentVersion(l)
                const ws = walksOfLevel(l, walks)
                const two = sheetKindsOf(l).find((k) => versionsOf(l, k).length > 1)
                const last = ws[0]?.at
                const seen = ws.filter((w) => w.status === 'published')
                const latest = seen[0]
                // Walks line up only on the same drawing, so the time-lapse uses the version with the most of them.
                const lapse = l.versions.map((x) => seen.filter((w) => w.drawingId === x.drawingId)).filter((x) => x.length > 1).sort((x, y) => y.length - x.length)[0]
                const state = !v ? 'nodrawing' : !last ? 'never' : daysSince(last) > STALE_DAYS && p.phase === 'construction' ? 'stale' : 'ok'
                const icon = { nodrawing: <RemoveCircleOutlineRoundedIcon sx={{ color: 'text.disabled' }} fontSize="small" />, never: <WarningAmberRoundedIcon sx={{ color: S.warning }} fontSize="small" />, stale: <WarningAmberRoundedIcon sx={{ color: S.warning }} fontSize="small" />, ok: <CheckCircleRoundedIcon sx={{ color: S.success }} fontSize="small" /> }[state]
                const tip = { nodrawing: 'No drawing yet: attach one', never: 'Drawing ready, never walked', stale: `Not walked for ${daysSince(last)} days`, ok: 'Walked recently' }[state]
                return (
                  <Stack key={l.id} direction="row" spacing={1} sx={(t) => ({ ...row(), borderRadius: `${TOKENS.radius.lg}px`, '&:hover': { bgcolor: alpha(t.palette.text.primary, 0.04) } })}>
                    <Box sx={{ display: 'flex', alignSelf: 'stretch' }}>
                      <Box sx={(t) => ({ width: 24, position: 'relative', '&::before': lastB ? undefined : { content: '""', position: 'absolute', left: 11, top: 0, bottom: 0, borderLeft: `1.5px solid ${t.palette.divider}` } })} />
                      <Indent depth={1} last={li === arr.length - 1} />
                    </Box>
                    <Tooltip title={tip}><Box sx={{ display: 'flex' }}>{icon}</Box></Tooltip>
                    <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium, minWidth: 150 }}>{l.name}</Typography>
                    {(() => {
                      const open = v ?? l.versions.at(-1)
                      return <Tooltip title={open ? 'Open drawing' : 'Add a drawing'}><Box component="button" aria-label={open ? `Open the drawing of ${l.name}` : `Add a drawing to ${l.name}`} onClick={() => (open ? setViewing(open.drawingId) : pick(l.id))} sx={{ all: 'unset', display: 'flex', cursor: 'pointer', borderRadius: `${TOKENS.radius.lg}px`, '&:hover, &:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}><DrawingThumb d={open ? byId(open.drawingId) : undefined} h={34} /></Box></Tooltip>
                    })()}
                    <Stack direction="row" spacing={0.5} sx={{ minWidth: 0, flexWrap: 'wrap' }}>
                      {sheetKindsOf(l).flatMap((k) => versionsOf(l, k)).map((x) => {
                        const now = currentVersion(l, kindOf(x)) === x
                        return (
                          <Tooltip key={x.drawingId} title={`Open ${byId(x.drawingId)?.name ?? 'drawing'} · ${kindOf(x)} · version ${x.version} · ${fmtDay(x.uploadedAt)}`}>
                            <Chip size="small" label={`${x.sheet ? `${x.sheet} ` : ''}v${x.version}`} color={now ? 'primary' : 'default'} variant={now && !x.sheet ? 'filled' : 'outlined'} sx={{ height: 24, fontWeight: TOKENS.weight.medium }} onClick={() => setViewing(x.drawingId)} />
                          </Tooltip>
                        )
                      })}
                    </Stack>
                    <Meta icon={<DirectionsWalkRoundedIcon />} label={`${ws.length} walk${ws.length === 1 ? '' : 's'}${last ? ` · last ${fmtDay(last)}` : ''}`} value={ws.length} />
                    <Box sx={{ flex: 1 }} />
                    <Tooltip title={latest ? `Open the walk of ${fmtDay(latest.at)}` : 'No published walk here yet'}><span><Button size="small" variant="outlined" startIcon={<DirectionsWalkRoundedIcon />} disabled={!latest} onClick={() => latest && goTo({ tab: 'walkthrough', walk: { id: latest.id }, fromSetup: true })} sx={{ whiteSpace: 'nowrap' }}>Walk through</Button></span></Tooltip>
                    <IconBtn label={lapse ? `Time-lapse: one spot over ${lapse.length} walks` : 'Time-lapse needs two published walks on the same drawing'} disabled={!lapse} onClick={() => lapse && goTo({ tab: 'walkthrough', walk: { id: lapse[0].id, lapse: true }, fromSetup: true })}><TimelapseRoundedIcon /></IconBtn>
                    <IconBtn label={two ? 'Compare two versions of the drawing' : 'Compare needs two versions of a drawing'} disabled={!two} onClick={() => two && setCompare({ l, kind: two })}><CompareRoundedIcon /></IconBtn>
                    <MoreMenu label={`Options for ${l.name}`} items={[
                      { label: 'Add drawings', icon: <UploadFileRoundedIcon />, onClick: () => pick(l.id) },
                      ...(free.length ? [{ label: 'Use a drawing already uploaded', icon: <PictureAsPdfOutlinedIcon />, onClick: (el: HTMLElement) => setMenu({ el, levelId: l.id }) }] : []),
                      { label: 'Rename level', icon: <EditOutlinedIcon />, onClick: async () => { const n = await askText('Rename level', 'Level name', l.name); if (n) projectActions.renameLevel(p.id, l.id, n) } },
                      ...sheetKindsOf(l).flatMap((k) => versionsOf(l, k)).map((x) => ({ label: `Remove ${kindOf(x).toLowerCase()} v${x.version}`, icon: <RemoveCircleOutlineRoundedIcon />, onClick: async () => { if (await askConfirm(`Remove ${kindOf(x).toLowerCase()} v${x.version} from ${l.name}?`, 'It moves to "Not placed"; its walks are kept.', 'Remove')) projectActions.withdrawVersion(p.id, l.id, x.drawingId) } })),
                      { label: 'Delete level', icon: <DeleteOutlineRoundedIcon />, danger: true, onClick: async () => { if (await askConfirm(`Delete ${l.name}?`, 'Its drawings move to "Not placed"; walks are kept.', 'Delete level')) projectActions.deleteLevel(p.id, l.id) } },
                    ]} />
                  </Stack>
                )
              })}
            </Box>
          )
        })}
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
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}><Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>Not placed yet</Typography><InfoTip label="About: not placed">These drawings belong to the project but not to a level. Click one to look at it, then use the ⋮ menu of a level to place it.</InfoTip></Stack>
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
      <CompareVersions level={compare?.l ?? null} kind={compare?.kind ?? 'Floor plan'} byId={byId} onClose={() => setCompare(null)} />
      <AddBuildingDialog open={addB} onClose={() => setAddB(false)} onAdd={(n, levels, outside, files) => { const buildingId = projectActions.addBuilding(p.id, n, levels, outside); importDrawings({ projectId: p.id, files, buildingId }); setAddB(false) }} />
    </TmCard>
  )
}

/** Two versions of a level: side by side, or one over the other with a slider (walls added / removed show as the slider moves). */
function CompareVersions({ level, kind, byId, onClose }: { level: Level | null; kind: SheetKind; byId: (id: string) => WalkDrawing | undefined; onClose: () => void }) {
  const vs = level ? versionsOf(level, kind) : []
  const [a, setA] = useState(0)
  const [b, setB] = useState(1)
  const [mode, setMode] = useState<'side' | 'swipe'>('swipe')
  const [cut, setCut] = useState(50)
  const A = vs.at(Math.min(a, vs.length - 1)), B = vs.at(Math.min(b, vs.length - 1))
  const pic = (id?: string) => { const d = id ? byId(id) : undefined; return d?.src ? <img src={d.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} /> : <DrawingThumb d={d} h={300} /> }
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
  const scopes = ['Whole project', ...p.buildings.map((b) => b.name), ...allLevels(p).map(({ b, l }) => `${b.name} · ${l.name}`)]
  return (
    <Stack spacing={2}>
      <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">People with access</Typography><InfoTip label="About: access">Access is given per project, then narrowed to a building or level, and optionally until a date (for contractors). Lists, search, dashboards, shared links and exports all follow it. Every view, change and download is logged.</InfoTip></Stack>}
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
  const [f, setF] = useState({ name: '', email: '', org: '', role: 'Viewer' as MemberRole, scope: 'Whole project', until: '' })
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
