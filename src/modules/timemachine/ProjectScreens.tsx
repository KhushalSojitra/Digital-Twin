import { useMemo, useRef, useState, type ReactNode } from 'react'
import { alpha, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, InputAdornment, ListItemIcon, ListItemText, Menu, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import AttachFileRoundedIcon from '@mui/icons-material/AttachFileRounded'
import WorkspacesOutlinedIcon from '@mui/icons-material/WorkspacesOutlined'
import { AiButton } from './aiAssistant'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded'
import ApartmentRoundedIcon from '@mui/icons-material/ApartmentRounded'
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import EventRoundedIcon from '@mui/icons-material/EventRounded'
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined'
import FlagRoundedIcon from '@mui/icons-material/FlagRounded'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import VideoFileOutlinedIcon from '@mui/icons-material/VideoFileOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined'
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
import SendRoundedIcon from '@mui/icons-material/SendRounded'
import { TOKENS, cardShadow, readable, signatureGradient } from '../../theme/graphite'
import { AskHost, askConfirm, askText } from '../../components/AskDialog'
import { IconTabs, type IconTabItem } from '../../components/ui/figma'
import InfoTip from '../tickets/InfoTip'
import { IconBtn } from './tmWizard'
import { TmCard } from './tmUi'
import { fileToPicture } from './SetupScreens'
import { Meta, WalksSetup } from './WalkScreens'
import { useWalks, walkActions, type Walk, type WalkDrawing } from './walkData'
import {
  allLevels, currentVersion, getProjects, MEMBER_ROLES, PHASES, projectActions, projectDrawingIds, useProjects,
  type Building, type CompanyRole, type Level, type MemberRole, type Phase, type Project, type ProjectType,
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

/* ---------- signature picture */
const TYPE_ICON: Record<ProjectType, ReactNode> = { Office: <ApartmentRoundedIcon />, Hotel: <ApartmentRoundedIcon />, Hospital: <ApartmentRoundedIcon />, Residential: <HomeWorkOutlinedIcon />, Mall: <ApartmentRoundedIcon />, Villa: <HomeWorkOutlinedIcon />, Commercial: <ApartmentRoundedIcon /> }
function Signature({ p, h = 150, radius = TOKENS.radius.md }: { p: Project; h?: number; radius?: number }) {
  return (
    <Box sx={{ height: h, borderRadius: `${radius}px`, position: 'relative', overflow: 'hidden', background: p.photo ? `center/cover url(${p.photo})` : signatureGradient(p.hue) }}>
      {!p.photo && (
        <Box sx={{ position: 'absolute', right: -12, bottom: -18, color: 'rgba(255,255,255,0.18)', '& svg': { fontSize: h * 0.9 } }}>{TYPE_ICON[p.type]}</Box>
      )}
      <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(0,0,0,0.45))' }} />
    </Box>
  )
}
/** Orange is kept for real warnings, so no phase uses it. */
const PHASE_COLOR: Record<Phase, string> = { design: TOKENS.light.textSecondary, construction: TOKENS.light.primary, handover: S.info, maintenance: S.success }
function PhaseChip({ phase }: { phase: Phase }) {
  const c = PHASE_COLOR[phase]
  return <Chip size="small" label={PHASES.find((x) => x.id === phase)!.label} sx={{ height: 24, bgcolor: 'background.paper', color: 'text.primary', '&::before': { content: '""', width: 8, height: 8, ml: 1, borderRadius: '50%', bgcolor: c } }} />
}

/* ---------- ask in plain words (UI now; on-premises language model later) */
export function AskBar({ hint }: { hint: string }) {
  const [q, setQ] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  return (
    <Box sx={{ position: 'relative' }}>
      <TextField
        fullWidth value={q} onChange={(e) => setQ(e.target.value)} placeholder={hint}
        onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { setAsked(q.trim()); setQ('') } }}
        slotProps={{ input: {
          startAdornment: <InputAdornment position="start"><AutoAwesomeRoundedIcon sx={{ color: TOKENS.data.path }} /></InputAdornment>,
          endAdornment: <InputAdornment position="end"><IconBtn label="Ask" disabled={!q.trim()} onClick={() => { setAsked(q.trim()); setQ('') }}><SendRoundedIcon /></IconBtn></InputAdornment>,
          sx: { borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', height: 52 },
        } }}
      />
      {asked && (
        <Stack direction="row" spacing={1} sx={(t) => ({ mt: 1, p: 1.5, borderRadius: `${TOKENS.radius.lg}px`, alignItems: 'flex-start', bgcolor: alpha(TOKENS.data.path, t.palette.mode === 'dark' ? 0.18 : 0.08) })}>
          <AutoAwesomeRoundedIcon sx={{ color: TOKENS.data.path, mt: 0.25 }} />
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>“{asked}”</Typography>
            <Typography variant="body2" color="text.secondary">Asking in plain words runs on the on-premises language model. It is not connected in this prototype; it will answer with the walk, ask back when a place is unclear (left or right wing?), and open compare or time-lapse.</Typography>
          </Box>
          <IconBtn label="Close" onClick={() => setAsked(null)}><CloseRoundedIcon /></IconBtn>
        </Stack>
      )}
    </Box>
  )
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
        <AiButton where="All projects" suggestions={['Which projects had no walk this week?', 'Show the basement walk of 15 August in Lakeview Hotel, Tower A', 'Which levels of Villa A are not walked yet?']} />
        <IconBtn label="Reset demo projects" onClick={projectActions.reset}><RestartAltRoundedIcon /></IconBtn>
        <Tooltip title="New project">
          <IconButton aria-label="New project" onClick={() => setNewOpen(true)} sx={(t) => ({ width: 40, height: 40, bgcolor: t.palette.primary.main, color: t.palette.primary.contrastText, '&:hover': { bgcolor: t.palette.primary.dark } })}><AddRoundedIcon /></IconButton>
        </Tooltip>
      </Stack>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
        {shown.map((p) => <ProjectCard key={p.id} p={p} onOpen={() => onOpen(p.id)} />)}
        {!shown.length && <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center', gridColumn: '1 / -1' }}>No projects here.</Typography>}
      </Box>
      <NewProjectDialog open={newOpen} onClose={() => setNewOpen(false)} onCreated={(id) => { setNewOpen(false); onOpen(id) }} />
    </Stack>
  )
}

function ProjectCard({ p, onOpen }: { p: Project; onOpen: () => void }) {
  const st = useProjectStats(p)
  const stale = st.last && daysSince(st.last) > STALE_DAYS && p.phase === 'construction'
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
      <Stack direction="row" spacing={0.75} sx={{ px: 0.75, pt: 1.25, pb: 0.5, alignItems: 'center', flexWrap: 'wrap', rowGap: 0.75 }}>
        <Meta icon={<FlagRoundedIcon />} label={`Our role: ${p.role}`} value={p.role} />
        <Meta icon={<LayersOutlinedIcon />} label={`${st.levels.length} levels in ${p.buildings.length} building${p.buildings.length > 1 ? 's' : ''}; ${st.withDrawing.length} with a drawing`} value={`${st.withDrawing.length}/${st.levels.length}`} />
        <Meta icon={<DirectionsWalkRoundedIcon />} label={`${st.published.length} published walks${st.months ? ` over ${st.months} month${st.months > 1 ? 's' : ''}` : ''}`} value={st.published.length} />
        {st.review > 0 && <Meta icon={<FlagRoundedIcon />} label={`${st.review} walk${st.review > 1 ? 's' : ''} waiting for review`} value={st.review} color={S.warning} />}
        <Box sx={{ flex: 1 }} />
        <Tooltip title={st.last ? `Last walk ${fmtDay(st.last)}${stale ? ` · no walk for ${daysSince(st.last)} days` : ''}` : 'No walk yet'}>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: (t) => (stale ? readable(S.warning, t.palette.mode) : 'text.secondary') }}>
            {stale ? <WarningAmberRoundedIcon sx={{ fontSize: 16 }} /> : <EventRoundedIcon sx={{ fontSize: 16 }} />}
            <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium }}>{st.last ? fmtDay(st.last) : 'No walk'}</Typography>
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
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const create = () => {
    const nb = Math.max(1, Number(f.buildings) || 1), nf = Math.max(1, Number(f.floors) || 1), nbase = Math.max(0, Number(f.basements) || 0)
    const levels = (bi: number) => [
      ...Array.from({ length: nbase }, (_, i) => ({ id: `b${bi}-base-${i}`, name: `Basement ${nbase - i}`, kind: 'basement' as const, versions: [] })),
      ...Array.from({ length: nf }, (_, i) => ({ id: `b${bi}-f-${i}`, name: i === 0 ? 'Ground floor' : `Floor ${i}`, kind: 'floor' as const, versions: [] })),
    ]
    const buildings: Building[] = Array.from({ length: nb }, (_, i) => ({ id: `b${i}-${Date.now()}`, name: nb > 1 ? `Building ${String.fromCharCode(65 + i)}` : 'Main building', levels: levels(i) }))
    onCreated(projectActions.create({ name: f.name.trim(), city: f.city.trim(), country: f.country, type: f.type, role: f.role, phase: f.phase, start: f.start, end: f.end, buildings }))
  }
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>New project</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '1fr 1fr' }}>
          <TextField label="Project name" value={f.name} onChange={set('name')} autoFocus sx={{ gridColumn: '1 / -1' }} />
          <TextField label="City" value={f.city} onChange={set('city')} />
          <TextField label="Country" value={f.country} onChange={set('country')} />
          <TextField select label="Type" value={f.type} onChange={set('type')}>{TYPES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
          <TextField select label="Our role" value={f.role} onChange={set('role')}>{ROLES.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>
          <TextField select label="Phase" value={f.phase} onChange={set('phase')}>{PHASES.map((x) => <MenuItem key={x.id} value={x.id}>{x.label}</MenuItem>)}</TextField>
          <Box />
          <TextField type="date" label="Start" value={f.start} onChange={set('start')} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="date" label="Planned end" value={f.end} onChange={set('end')} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="number" label="Buildings" value={f.buildings} onChange={set('buildings')} />
          <TextField type="number" label="Floors per building" value={f.floors} onChange={set('floors')} />
          <TextField type="number" label="Basements" value={f.basements} onChange={set('basements')} />
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>Buildings and levels can be renamed, added or imported later; outside blocks (sports complex, parking) too.</Typography>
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
            <TextField label="Country" value={v.country} onChange={set('country')} />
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
type PTab = 'overview' | 'walks' | 'team' | 'reports'
const PTABS: IconTabItem<PTab>[] = [
  { value: 'overview', label: 'Overview & site', icon: <DashboardOutlinedIcon /> },
  { value: 'walks', label: 'Walks', icon: <VideoFileOutlinedIcon /> },
  { value: 'team', label: 'Team & access', icon: <GroupOutlinedIcon /> },
  { value: 'reports', label: 'Reports', icon: <AssessmentOutlinedIcon /> },
]

export function ProjectPage({ id, onBack, tab, setTab }: { id: string; onBack: () => void; tab: PTab; setTab: (t: PTab) => void }) {
  const p = useProjects().find((x) => x.id === id)
  const photoRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState(false)
  if (!p) return <TmCard title="Project"><Typography color="text.secondary">This project no longer exists.</Typography><Button onClick={onBack} sx={{ mt: 1 }}>Back to projects</Button></TmCard>
  return (
    <Stack spacing={1.5}>
      <Box sx={{ position: 'relative' }}>
        <Signature p={p} h={132} radius={TOKENS.radius.lg} />
        <Stack direction="row" spacing={1.5} sx={{ position: 'absolute', inset: 0, p: 2, alignItems: 'flex-end', color: '#FFFFFF' }}>
          <Tooltip title="All projects"><IconButton aria-label="All projects" onClick={onBack} sx={{ position: 'absolute', top: 12, left: 12, bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}><ArrowBackRoundedIcon /></IconButton></Tooltip>
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontFamily: TOKENS.font.heading, fontWeight: TOKENS.weight.display, fontSize: TOKENS.size.title1, lineHeight: 1.15 }}>{p.name}</Typography>
            <Typography variant="body2" sx={{ opacity: 0.9 }}>{p.city}, {p.country} · {p.type} · {p.role} · {fmtDay(p.start)} → {fmtDay(p.end)}</Typography>
          </Box>
          <PhaseStepper p={p} />
          <Stack direction="row" spacing={0.5} sx={{ position: 'absolute', top: 12, right: 12, alignItems: 'center' }}>
            <AiButton where={p.name} suggestions={[`Which levels of ${p.name} were not walked in the last two weeks?`, 'Compare the lobby before and after 10 December', 'Show every walk on the ground floor this month']} />
            <Tooltip title="Edit project details"><IconButton aria-label="Edit project details" onClick={() => setEditing(true)} sx={{ bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}><EditOutlinedIcon /></IconButton></Tooltip>
            <Tooltip title="Delete project"><IconButton aria-label="Delete project" onClick={async () => { if (await askConfirm(`Delete ${p.name}?`, 'Its walks and drawings stay in the system but leave this project. This cannot be undone.', 'Delete project')) { projectActions.remove(p.id); onBack() } }} sx={{ bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: S.danger } }}><DeleteOutlineRoundedIcon /></IconButton></Tooltip>
            <Tooltip title="Change signature photo"><IconButton aria-label="Change signature photo" onClick={() => photoRef.current?.click()} sx={{ bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}><AddPhotoAlternateOutlinedIcon /></IconButton></Tooltip>
            <Tooltip title={p.archived ? 'Bring back to active projects' : 'Archive project (stays searchable)'}><IconButton aria-label="Archive" onClick={() => projectActions.archive(p.id, !p.archived)} sx={{ bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}>{p.archived ? <UnarchiveOutlinedIcon /> : <ArchiveOutlinedIcon />}</IconButton></Tooltip>
          </Stack>
          <input ref={photoRef} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) projectActions.update(p.id, { photo: await fileToPicture(f) }) }} />
        </Stack>
      </Box>
      <IconTabs value={tab} onChange={setTab} items={PTABS} />
      {tab === 'overview' && <Overview p={p} />}
      {tab === 'walks' && <WalksSetup scope={projectDrawingIds(p)} onNewDrawing={(d) => projectActions.addUnassigned(p.id, d)} title={`Walks · ${p.name}`} />}
      {tab === 'team' && <Team p={p} />}
      <AskHost />
      <EditProjectDialog p={editing ? p : null} onClose={() => setEditing(false)} />
      {tab === 'reports' && <Reports p={p} />}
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

/* ---------- overview: numbers + the site as a tree (project → buildings → levels, each level with its drawing) */
function Stat({ icon, label, value, sub, color }: { icon: ReactNode; label: string; value: ReactNode; sub?: string; color?: string }) {
  return (
    <Box sx={(t) => ({ p: 2, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode) })}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: (t) => (color ? readable(color, t.palette.mode) : 'text.secondary'), '& svg': { fontSize: 18 } }}>{icon}<Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium }}>{label}</Typography></Stack>
      <Typography sx={{ fontFamily: TOKENS.font.heading, fontSize: TOKENS.size.title1, fontWeight: TOKENS.weight.display, mt: 0.5, color: (t) => (color ? readable(color, t.palette.mode) : 'text.primary') }}>{value}</Typography>
      {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
    </Box>
  )
}

function Overview({ p }: { p: Project }) {
  const st = useProjectStats(p)
  const coverage = st.withDrawing.length ? Math.round((st.recent.length / st.withDrawing.length) * 100) : 0
  return (
    <Stack spacing={2}>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
        <Stat icon={<DirectionsWalkRoundedIcon />} label="Published walks" value={st.published.length} sub={st.months ? `over ${st.months} month${st.months > 1 ? 's' : ''}` : 'none yet'} />
        <Stat icon={<EventRoundedIcon />} label="Last walk" value={st.last ? `${daysSince(st.last)} d` : '—'} sub={st.last ? fmtDay(st.last) : 'no walk yet'} color={st.last && daysSince(st.last) > STALE_DAYS ? S.warning : undefined} />
        <Stat icon={<LayersOutlinedIcon />} label={`Walked in last ${STALE_DAYS} days`} value={`${coverage}%`} sub={`${st.recent.length} of ${st.withDrawing.length} levels with a drawing`} />
        <Stat icon={<FlagRoundedIcon />} label="Waiting for review" value={st.review} sub={st.processing ? `${st.processing} processing` : 'nothing processing'} color={st.review ? S.warning : undefined} />
      </Box>
      <SiteTree p={p} walks={st.walks} />
    </Stack>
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

function SiteTree({ p, walks }: { p: Project; walks: Walk[] }) {
  const s = useWalks()
  const [closed, setClosed] = useState<string[]>([])
  const [compare, setCompare] = useState<Level | null>(null)
  const [addB, setAddB] = useState(false)
  const [menu, setMenu] = useState<{ el: HTMLElement; levelId: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const target = useRef<string | null>(null)
  const byId = (id: string) => s.drawings.find((d) => d.id === id)
  // Drawings that can be attached: not placed in this project, or in no project at all (uploaded before projects existed).
  const free = [...p.unassigned, ...s.drawings.filter((d) => !getProjects().some((x) => projectDrawingIds(x).includes(d.id))).map((d) => d.id)]
  const onFile = async (f: File) => {
    const id = walkActions.addDrawing(f.name.replace(/\.[^.]+$/, ''), await fileToPicture(f))
    if (target.current) projectActions.addVersion(p.id, target.current, id)
  }
  const kindOf = (n: string) => (/basement/i.test(n) ? 'basement' : /roof/i.test(n) ? 'roof' : /foundation/i.test(n) ? 'foundation' : /external|outside|parking/i.test(n) ? 'external' : 'floor') as Level['kind']
  const row = (sx?: object) => ({ alignItems: 'center', minHeight: 52, pr: 1, ...sx })
  return (
    <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Site</Typography><InfoTip label="About: site">The project as a tree: buildings and outside blocks, then their levels. Each level carries its drawing with every version; walks stay on the version they were processed on. A level not walked for {STALE_DAYS} days during construction is marked.</InfoTip></Stack>}
      actions={<IconBtn label="Add a building or outside block" onClick={() => setAddB(true)}><AddRoundedIcon /></IconBtn>}>
      <input ref={fileRef} hidden type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onFile(f) }} />
      <Box>
        <Stack direction="row" spacing={1} sx={row()}>
          <WorkspacesOutlinedIcon color="primary" />
          <Typography variant="body1" sx={{ fontWeight: TOKENS.weight.medium }}>{p.name}</Typography>
          <Typography variant="caption" color="text.secondary">{p.buildings.length} building{p.buildings.length === 1 ? '' : 's'} · {allLevels(p).length} levels</Typography>
        </Stack>
        {p.buildings.map((b, bi) => {
          const isOpen = !closed.includes(b.id)
          const lastB = bi === p.buildings.length - 1
          const placed = b.levels.filter((l) => l.versions.length).length
          return (
            <Box key={b.id}>
              <Stack direction="row" spacing={1} sx={(t) => ({ ...row(), borderRadius: `${TOKENS.radius.lg}px`, '&:hover': { bgcolor: alpha(t.palette.text.primary, 0.04) }, '&:hover .acts': { opacity: 1 } })}>
                <Indent depth={1} last={lastB} />
                <IconButton size="small" aria-label={isOpen ? 'Fold' : 'Open'} onClick={() => setClosed(isOpen ? [...closed, b.id] : closed.filter((x) => x !== b.id))}>{isOpen ? <ExpandMoreRoundedIcon /> : <ChevronRightRoundedIcon />}</IconButton>
                {b.outside ? <HomeWorkOutlinedIcon fontSize="small" /> : <ApartmentRoundedIcon fontSize="small" />}
                <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{b.name}</Typography>
                <Meta icon={<LayersOutlinedIcon />} label={`${placed} of ${b.levels.length} levels have a drawing`} value={`${placed}/${b.levels.length}`} />
                <Box sx={{ flex: 1 }} />
                <Stack className="acts" direction="row" sx={{ opacity: 0.7, transition: 'opacity 120ms' }}>
                  <IconBtn label="Add a level" onClick={async () => { const n = await askText(`Add a level to ${b.name}`, 'Level name (Floor 13, Roof, Basement 3)', '', 'Add level'); if (n) projectActions.addLevel(p.id, b.id, n, kindOf(n)) }}><AddRoundedIcon /></IconBtn>
                  <IconBtn label="Rename" onClick={async () => { const n = await askText('Rename building', 'Building name', b.name); if (n) projectActions.renameBuilding(p.id, b.id, n) }}><EditOutlinedIcon /></IconBtn>
                  <IconBtn label="Delete building (its drawings move to Not placed; walks are kept)" onClick={async () => { if (await askConfirm(`Delete ${b.name}?`, `Its ${b.levels.length} levels go too. Drawings move to "Not placed"; walks are kept.`, 'Delete building')) projectActions.deleteBuilding(p.id, b.id) }}><DeleteOutlineRoundedIcon /></IconBtn>
                </Stack>
              </Stack>
              {isOpen && [...b.levels].reverse().map((l, li, arr) => {
                const v = currentVersion(l)
                const ws = walksOfLevel(l, walks)
                const last = ws[0]?.at
                const state = !v ? 'nodrawing' : !last ? 'never' : daysSince(last) > STALE_DAYS && p.phase === 'construction' ? 'stale' : 'ok'
                const icon = { nodrawing: <RemoveCircleOutlineRoundedIcon sx={{ color: 'text.disabled' }} fontSize="small" />, never: <WarningAmberRoundedIcon sx={{ color: S.warning }} fontSize="small" />, stale: <WarningAmberRoundedIcon sx={{ color: S.warning }} fontSize="small" />, ok: <CheckCircleRoundedIcon sx={{ color: S.success }} fontSize="small" /> }[state]
                const tip = { nodrawing: 'No drawing yet: attach one', never: 'Drawing ready, never walked', stale: `Not walked for ${daysSince(last)} days`, ok: 'Walked recently' }[state]
                return (
                  <Stack key={l.id} direction="row" spacing={1} sx={(t) => ({ ...row(), borderRadius: `${TOKENS.radius.lg}px`, '&:hover': { bgcolor: alpha(t.palette.text.primary, 0.04) }, '&:hover .acts': { opacity: 1 } })}>
                    <Box sx={{ display: 'flex', alignSelf: 'stretch' }}>
                      <Box sx={(t) => ({ width: 24, position: 'relative', '&::before': lastB ? undefined : { content: '""', position: 'absolute', left: 11, top: 0, bottom: 0, borderLeft: `1.5px solid ${t.palette.divider}` } })} />
                      <Indent depth={1} last={li === arr.length - 1} />
                    </Box>
                    <Tooltip title={tip}><Box sx={{ display: 'flex' }}>{icon}</Box></Tooltip>
                    <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium, minWidth: 150 }}>{l.name}</Typography>
                    <DrawingThumb d={v ? byId(v.drawingId) : undefined} h={34} />
                    <Stack direction="row" spacing={0.5} sx={{ minWidth: 0, flexWrap: 'wrap' }}>
                      {[...l.versions].sort((x, y) => x.version - y.version).map((x) => (
                        <Tooltip key={x.drawingId} title={`${byId(x.drawingId)?.name ?? 'Drawing'} · version ${x.version} · ${fmtDay(x.uploadedAt)}`}>
                          <Chip size="small" label={`v${x.version}`} color={x === v ? 'primary' : 'default'} variant={x === v ? 'filled' : 'outlined'} sx={{ height: 24, fontWeight: TOKENS.weight.medium }}
                            onDelete={async () => { if (await askConfirm(`Withdraw version ${x.version}?`, 'It moves to "Not placed"; its walks are kept.', 'Withdraw')) projectActions.withdrawVersion(p.id, l.id, x.drawingId) }} />
                        </Tooltip>
                      ))}
                    </Stack>
                    <Meta icon={<DirectionsWalkRoundedIcon />} label={`${ws.length} walk${ws.length === 1 ? '' : 's'}${last ? ` · last ${fmtDay(last)}` : ''}`} value={ws.length} />
                    <Box sx={{ flex: 1 }} />
                    <Stack className="acts" direction="row" sx={{ opacity: 0.7, transition: 'opacity 120ms' }}>
                      <IconBtn label={v ? `Attach a new version (becomes v${v.version + 1})` : 'Attach the drawing for this level'} onClick={(e) => setMenu({ el: e.currentTarget, levelId: l.id })}><AttachFileRoundedIcon /></IconBtn>
                      <IconBtn label={l.versions.length > 1 ? 'Compare two versions' : 'Compare needs two versions'} disabled={l.versions.length < 2} onClick={() => setCompare(l)}><CompareRoundedIcon /></IconBtn>
                      <IconBtn label="Rename" onClick={async () => { const n = await askText('Rename level', 'Level name', l.name); if (n) projectActions.renameLevel(p.id, l.id, n) }}><EditOutlinedIcon /></IconBtn>
                      <IconBtn label="Delete level (its drawings move to Not placed; walks are kept)" onClick={async () => { if (await askConfirm(`Delete ${l.name}?`, 'Its drawings move to "Not placed"; walks are kept.', 'Delete level')) projectActions.deleteLevel(p.id, l.id) }}><DeleteOutlineRoundedIcon /></IconBtn>
                    </Stack>
                  </Stack>
                )
              })}
            </Box>
          )
        })}
      </Box>
      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => { target.current = menu!.levelId; setMenu(null); fileRef.current?.click() }}><ListItemIcon><UploadFileRoundedIcon fontSize="small" /></ListItemIcon><ListItemText>Upload a drawing (PDF, PNG, JPG)</ListItemText></MenuItem>
        {free.length > 0 && <Divider />}
        {free.map((id) => (
          <MenuItem key={id} onClick={() => { projectActions.addVersion(p.id, menu!.levelId, id); setMenu(null) }}>
            <ListItemIcon><PictureAsPdfOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText primary={byId(id)?.name ?? id} secondary={`${s.walks.filter((w) => w.drawingId === id).length} walks · already uploaded`} />
          </MenuItem>
        ))}
      </Menu>
      {p.unassigned.length > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>{p.unassigned.length} drawing{p.unassigned.length > 1 ? 's' : ''} not placed on a level yet: use the attach icon on a level.</Typography>
      )}
      <CompareVersions level={compare} byId={byId} onClose={() => setCompare(null)} />
      <AddBuildingDialog open={addB} onClose={() => setAddB(false)} onAdd={(n, levels, outside) => { projectActions.addBuilding(p.id, n, levels, outside); setAddB(false) }} />
    </TmCard>
  )
}

/** Two versions of a level: side by side, or one over the other with a slider (walls added / removed show as the slider moves). */
function CompareVersions({ level, byId, onClose }: { level: Level | null; byId: (id: string) => WalkDrawing | undefined; onClose: () => void }) {
  const vs = level ? [...level.versions].sort((a, b) => a.version - b.version) : []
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
            <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium, flex: 1 }}>{level.name}: compare versions</Typography>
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
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Drag across the drawing to swipe between versions. Automatic marking of walls added and removed comes with vector drawings (DWG / vector PDF).</Typography>
          </Box>
        </>
      )}
    </Dialog>
  )
}

function AddBuildingDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (name: string, levels: string[], outside: boolean) => void }) {
  const [name, setName] = useState('')
  const [floors, setFloors] = useState('5')
  const [base, setBase] = useState('0')
  const [outside, setOutside] = useState(false)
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
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!name.trim()} onClick={() => onAdd(name.trim(), levels(), outside)}>Add</Button></DialogActions>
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
                <Typography variant="caption" color="text.secondary">{m.email} · {m.org}</Typography>
              </Box>
              <Tooltip title={MEMBER_ROLES.find((r) => r.id === m.role)?.can ?? ''}><Chip size="small" label={m.role} color={m.role === 'External' ? 'warning' : 'default'} sx={{ fontWeight: TOKENS.weight.medium }} /></Tooltip>
              <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{m.scope}{m.until ? ` · until ${fmtDay(m.until)}` : ''}</Typography>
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
              <Typography variant="caption" color="text.secondary">{r.can}</Typography>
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

/* ---------- reports (UI now) */
const REPORTS = [
  { t: 'Weekly progress', d: 'Walks done, levels covered, levels missed, what changed since last week, with pictures.' },
  { t: 'Coverage', d: 'Which levels and rooms were walked, how often, and which were never reached.' },
  { t: 'Contractor evidence', d: 'For one area and date range: time-lapse of the work, start and finish dates, issues raised.' },
  { t: 'Drawing changes', d: 'Every drawing version, when it arrived, and which walks sit on each version.' },
  { t: 'Handover package', d: 'All drawings, walks, photos and issues packed as a viewer version for the maintenance team.' },
  { t: 'Access log', d: 'Who viewed, changed, downloaded or published what, and when.' },
]
function Reports({ p }: { p: Project }) {
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
      {REPORTS.map((r) => (
        <Box key={r.t} sx={(t) => ({ p: 2, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode), display: 'flex', flexDirection: 'column', gap: 1 })}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><AssessmentOutlinedIcon color="primary" /><Typography variant="body1" sx={{ fontWeight: TOKENS.weight.medium }}>{r.t}</Typography></Stack>
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{r.d}</Typography>
          <Tooltip title={`Reports for ${p.name} are designed but not generated in this prototype`}><Chip size="small" variant="outlined" label="Not available yet" sx={{ alignSelf: 'flex-start' }} /></Tooltip>
        </Box>
      ))}
    </Box>
  )
}
