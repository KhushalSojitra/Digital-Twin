import { useMemo, useRef, useState, type ReactNode } from 'react'
import { alpha, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material'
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
import { TOKENS } from '../../theme/theme'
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
function Signature({ p, h = 150, radius = 16 }: { p: Project; h?: number; radius?: number }) {
  return (
    <Box sx={{ height: h, borderRadius: `${radius}px`, position: 'relative', overflow: 'hidden', background: p.photo ? `center/cover url(${p.photo})` : `linear-gradient(135deg, hsl(${p.hue} 55% 42%), hsl(${(p.hue + 40) % 360} 60% 22%))` }}>
      {!p.photo && (
        <Box sx={{ position: 'absolute', right: -12, bottom: -18, color: 'rgba(255,255,255,0.18)', '& svg': { fontSize: h * 0.9 } }}>{TYPE_ICON[p.type]}</Box>
      )}
      <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 45%, rgba(0,0,0,0.45))' }} />
    </Box>
  )
}
const PHASE_COLOR: Record<Phase, string> = { design: '#5E5CE6', construction: '#FF9F0A', handover: '#30D158', maintenance: '#0A84FF' }
function PhaseChip({ phase }: { phase: Phase }) {
  const c = PHASE_COLOR[phase]
  return <Chip size="small" label={PHASES.find((x) => x.id === phase)!.label} sx={{ height: 22, fontWeight: 600, bgcolor: alpha(c, 0.14), color: c, border: `1px solid ${alpha(c, 0.35)}` }} />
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
          startAdornment: <InputAdornment position="start"><AutoAwesomeRoundedIcon sx={{ color: '#5E5CE6' }} /></InputAdornment>,
          endAdornment: <InputAdornment position="end"><IconBtn label="Ask" disabled={!q.trim()} onClick={() => { setAsked(q.trim()); setQ('') }}><SendRoundedIcon /></IconBtn></InputAdornment>,
          sx: { borderRadius: '14px', bgcolor: 'background.paper', height: 52 },
        } }}
      />
      {asked && (
        <Stack direction="row" spacing={1} sx={(t) => ({ mt: 1, p: 1.5, borderRadius: '12px', alignItems: 'flex-start', bgcolor: alpha('#5E5CE6', t.palette.mode === 'dark' ? 0.18 : 0.08) })}>
          <AutoAwesomeRoundedIcon sx={{ color: '#5E5CE6', mt: 0.25 }} />
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>“{asked}”</Typography>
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
      <AskBar hint="Ask: show the basement walk of 15 August in Lakeview Hotel, Tower A" />
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
        {(['all', ...PHASES.map((x) => x.id), 'archived'] as const).map((f) => {
          const on = phase === f
          const label = f === 'all' ? 'All active' : f === 'archived' ? 'Archived' : PHASES.find((x) => x.id === f)!.label
          return <Chip key={f} label={`${label} · ${count(f)}`} onClick={() => setPhase(f)} variant={on ? 'filled' : 'outlined'} color={on ? 'primary' : 'default'} sx={{ fontWeight: 600 }} />
        })}
        <Box sx={{ flex: 1 }} />
        <IconBtn label="Reset demo projects" onClick={projectActions.reset}><RestartAltRoundedIcon /></IconBtn>
        <Tooltip title="New project">
          <IconButton aria-label="New project" onClick={() => setNewOpen(true)} sx={(t) => ({ width: 40, height: 40, bgcolor: t.palette.primary.main, color: '#FFFFFF', '&:hover': { bgcolor: t.palette.primary.dark } })}><AddRoundedIcon /></IconButton>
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
      sx={(t) => ({ cursor: 'pointer', borderRadius: '20px', p: 1, bgcolor: 'background.paper', border: `1px solid ${t.palette.divider}`, transition: 'transform 150ms, box-shadow 150ms', '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 10px 30px rgba(0,0,0,0.12)' } })}>
      <Box sx={{ position: 'relative' }}>
        <Signature p={p} />
        <Box sx={{ position: 'absolute', left: 14, bottom: 12, right: 14, color: '#FFFFFF' }}>
          <Typography sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.2 }}>{p.name}</Typography>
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
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: stale ? S.warning : 'text.secondary' }}>
            {stale ? <WarningAmberRoundedIcon sx={{ fontSize: 16 }} /> : <EventRoundedIcon sx={{ fontSize: 16 }} />}
            <Typography variant="caption" sx={{ fontWeight: 600 }}>{st.last ? fmtDay(st.last) : 'No walk'}</Typography>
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

/* ================================================================ Project page */
type PTab = 'overview' | 'drawings' | 'walks' | 'team' | 'reports'
const PTABS: IconTabItem<PTab>[] = [
  { value: 'overview', label: 'Overview', icon: <DashboardOutlinedIcon /> },
  { value: 'drawings', label: 'Drawings', icon: <PictureAsPdfOutlinedIcon /> },
  { value: 'walks', label: 'Walks', icon: <VideoFileOutlinedIcon /> },
  { value: 'team', label: 'Team & access', icon: <GroupOutlinedIcon /> },
  { value: 'reports', label: 'Reports', icon: <AssessmentOutlinedIcon /> },
]

export function ProjectPage({ id, onBack, tab, setTab }: { id: string; onBack: () => void; tab: PTab; setTab: (t: PTab) => void }) {
  const p = useProjects().find((x) => x.id === id)
  const photoRef = useRef<HTMLInputElement>(null)
  if (!p) return <TmCard title="Project"><Typography color="text.secondary">This project no longer exists.</Typography><Button onClick={onBack} sx={{ mt: 1 }}>Back to projects</Button></TmCard>
  return (
    <Stack spacing={1.5}>
      <Box sx={{ position: 'relative' }}>
        <Signature p={p} h={132} radius={20} />
        <Stack direction="row" spacing={1.5} sx={{ position: 'absolute', inset: 0, p: 2, alignItems: 'flex-end', color: '#FFFFFF' }}>
          <Tooltip title="All projects"><IconButton aria-label="All projects" onClick={onBack} sx={{ position: 'absolute', top: 12, left: 12, bgcolor: 'rgba(0,0,0,0.35)', color: '#FFFFFF', '&:hover': { bgcolor: 'rgba(0,0,0,0.55)' } }}><ArrowBackRoundedIcon /></IconButton></Tooltip>
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontWeight: 700, fontSize: 26, lineHeight: 1.15 }}>{p.name}</Typography>
            <Typography variant="body2" sx={{ opacity: 0.9 }}>{p.city}, {p.country} · {p.type} · {p.role} · {fmtDay(p.start)} → {fmtDay(p.end)}</Typography>
          </Box>
          <PhaseStepper p={p} />
          <Stack direction="row" spacing={0.5} sx={{ position: 'absolute', top: 12, right: 12 }}>
            <Tooltip title="Change signature photo"><IconButton aria-label="Change signature photo" onClick={() => photoRef.current?.click()} sx={{ bgcolor: 'rgba(0,0,0,0.35)', color: '#FFFFFF', '&:hover': { bgcolor: 'rgba(0,0,0,0.55)' } }}><AddPhotoAlternateOutlinedIcon /></IconButton></Tooltip>
            <Tooltip title={p.archived ? 'Bring back to active projects' : 'Archive project (stays searchable)'}><IconButton aria-label="Archive" onClick={() => projectActions.archive(p.id, !p.archived)} sx={{ bgcolor: 'rgba(0,0,0,0.35)', color: '#FFFFFF', '&:hover': { bgcolor: 'rgba(0,0,0,0.55)' } }}>{p.archived ? <UnarchiveOutlinedIcon /> : <ArchiveOutlinedIcon />}</IconButton></Tooltip>
          </Stack>
          <input ref={photoRef} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) projectActions.update(p.id, { photo: await fileToPicture(f) }) }} />
        </Stack>
      </Box>
      <IconTabs value={tab} onChange={setTab} items={PTABS} />
      {tab === 'overview' && <Overview p={p} goTo={setTab} />}
      {tab === 'drawings' && <Drawings p={p} />}
      {tab === 'walks' && <WalksSetup scope={projectDrawingIds(p)} onNewDrawing={(d) => projectActions.addUnassigned(p.id, d)} title={`Walks · ${p.name}`} />}
      {tab === 'team' && <Team p={p} />}
      {tab === 'reports' && <Reports p={p} />}
    </Stack>
  )
}
export type { PTab }

function PhaseStepper({ p }: { p: Project }) {
  const at = PHASES.findIndex((x) => x.id === p.phase)
  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', bgcolor: 'rgba(0,0,0,0.35)', borderRadius: '999px', p: 0.5, backdropFilter: 'blur(8px)' }}>
      {PHASES.map((ph, i) => (
        <Tooltip key={ph.id} title={i === at ? `Current phase: ${ph.label}` : `Set phase: ${ph.label}`}>
          <Box role="button" tabIndex={0} onClick={() => projectActions.update(p.id, { phase: ph.id })}
            sx={{ cursor: 'pointer', px: 1.25, height: 28, display: 'flex', alignItems: 'center', borderRadius: '999px', fontSize: 12.5, fontWeight: 600, color: i <= at ? '#FFFFFF' : 'rgba(255,255,255,0.55)', bgcolor: i === at ? PHASE_COLOR[ph.id] : 'transparent' }}>
            {ph.label.split(' ')[0]}
          </Box>
        </Tooltip>
      ))}
    </Stack>
  )
}

/* ---------- overview */
function Stat({ icon, label, value, sub, color }: { icon: ReactNode; label: string; value: ReactNode; sub?: string; color?: string }) {
  return (
    <Box sx={(t) => ({ p: 2, borderRadius: '16px', bgcolor: 'background.paper', border: `1px solid ${t.palette.divider}` })}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: color ?? 'text.secondary', '& svg': { fontSize: 18 } }}>{icon}<Typography variant="caption" sx={{ fontWeight: 600 }}>{label}</Typography></Stack>
      <Typography sx={{ fontSize: 28, fontWeight: 700, mt: 0.5, color: color ?? 'text.primary' }}>{value}</Typography>
      {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
    </Box>
  )
}

function Overview({ p, goTo }: { p: Project; goTo: (t: PTab) => void }) {
  const st = useProjectStats(p)
  const coverage = st.withDrawing.length ? Math.round((st.recent.length / st.withDrawing.length) * 100) : 0
  return (
    <Stack spacing={2}>
      <AskBar hint={`Ask about ${p.name}: compare the lobby before and after 10 December`} />
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
        <Stat icon={<DirectionsWalkRoundedIcon />} label="Published walks" value={st.published.length} sub={st.months ? `over ${st.months} month${st.months > 1 ? 's' : ''}` : 'none yet'} />
        <Stat icon={<EventRoundedIcon />} label="Last walk" value={st.last ? `${daysSince(st.last)} d` : '—'} sub={st.last ? fmtDay(st.last) : 'no walk yet'} color={st.last && daysSince(st.last) > STALE_DAYS ? S.warning : undefined} />
        <Stat icon={<LayersOutlinedIcon />} label={`Walked in last ${STALE_DAYS} days`} value={`${coverage}%`} sub={`${st.recent.length} of ${st.withDrawing.length} levels with a drawing`} />
        <Stat icon={<FlagRoundedIcon />} label="Waiting for review" value={st.review} sub={st.processing ? `${st.processing} processing` : 'nothing processing'} color={st.review ? S.warning : undefined} />
      </Box>
      <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Levels</Typography><InfoTip label="About: levels">Every level of every building, with its current drawing and how recently it was walked. A level not walked for {STALE_DAYS} days during construction is marked.</InfoTip></Stack>}
        actions={<IconBtn label="Open drawings" onClick={() => goTo('drawings')}><PictureAsPdfOutlinedIcon /></IconBtn>}>
        <Stack divider={<Box sx={(t) => ({ borderTop: `1px solid ${t.palette.divider}` })} />}>
          {st.levels.map(({ b, l }) => {
            const ws = walksOfLevel(l, st.walks)
            const v = currentVersion(l)
            const last = ws[0]?.at
            const state = !v ? 'nodrawing' : !last ? 'never' : daysSince(last) > STALE_DAYS && p.phase === 'construction' ? 'stale' : 'ok'
            const icon = { nodrawing: <RemoveCircleOutlineRoundedIcon sx={{ color: 'text.disabled' }} />, never: <WarningAmberRoundedIcon sx={{ color: S.warning }} />, stale: <WarningAmberRoundedIcon sx={{ color: S.warning }} />, ok: <CheckCircleRoundedIcon sx={{ color: S.success }} /> }[state]
            const tip = { nodrawing: 'No drawing yet', never: 'Drawing ready, never walked', stale: `Not walked for ${daysSince(last)} days`, ok: 'Walked recently' }[state]
            return (
              <Stack key={l.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 1 }}>
                <Tooltip title={tip}><Box sx={{ display: 'flex' }}>{icon}</Box></Tooltip>
                <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 220 }}>{p.buildings.length > 1 ? `${b.name} · ` : ''}{l.name}</Typography>
                {v ? <Meta icon={<PictureAsPdfOutlinedIcon />} label={`Drawing version ${v.version}, uploaded ${fmtDay(v.uploadedAt)}`} value={`v${v.version}`} /> : <Typography variant="caption" color="text.secondary">No drawing</Typography>}
                <Meta icon={<DirectionsWalkRoundedIcon />} label={`${ws.length} walk${ws.length === 1 ? '' : 's'}`} value={ws.length} />
                <Box sx={{ flex: 1 }} />
                <Typography variant="caption" color="text.secondary">{last ? `Last walk ${fmtDay(last)}` : '—'}</Typography>
              </Stack>
            )
          })}
        </Stack>
      </TmCard>
    </Stack>
  )
}

/* ---------- drawings: buildings → levels → versions */
function DrawingThumb({ d, h = 64 }: { d?: WalkDrawing; h?: number }) {
  return (
    <Box sx={(t) => ({ width: h * 1.6, height: h, borderRadius: '10px', overflow: 'hidden', flexShrink: 0, border: `1px solid ${t.palette.divider}`, bgcolor: '#FFFFFF', display: 'grid', placeItems: 'center' })}>
      {d?.src ? <img src={d.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        : d?.rooms ? <svg viewBox="0 0 1000 600" width="100%" height="100%">{d.rooms.map((r) => <rect key={r.name} x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke="#1D1D1F" strokeWidth={8} />)}</svg>
          : <PictureAsPdfOutlinedIcon sx={{ color: 'text.disabled' }} />}
    </Box>
  )
}

function Drawings({ p }: { p: Project }) {
  const s = useWalks()
  const [open, setOpen] = useState<string[]>(p.buildings.slice(0, 1).map((b) => b.id))
  const [compare, setCompare] = useState<Level | null>(null)
  const [addB, setAddB] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const target = useRef<{ levelId?: string }>({})
  const byId = (id: string) => s.drawings.find((d) => d.id === id)
  // Drawings uploaded before projects existed (or in no project): offered here so they can be placed.
  const orphans = s.drawings.filter((d) => !getProjects().some((x) => projectDrawingIds(x).includes(d.id)))
  const upload = (levelId?: string) => { target.current = { levelId }; fileRef.current?.click() }
  const onFile = async (f: File) => {
    const id = walkActions.addDrawing(f.name.replace(/\.[^.]+$/, ''), await fileToPicture(f))
    if (target.current.levelId) projectActions.addVersion(p.id, target.current.levelId, id)
    else projectActions.addUnassigned(p.id, id)
  }
  return (
    <Stack spacing={2}>
      <input ref={fileRef} hidden type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void onFile(f) }} />
      {orphans.length > 0 && (
        <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Drawings in no project</Typography><InfoTip label="About: drawings in no project">Uploaded before projects existed, or outside any project. Add one to this project to place it on a level; its walks come with it.</InfoTip></Stack>}>
          <Stack spacing={1}>
            {orphans.map((d) => (
              <Stack key={d.id} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <DrawingThumb d={d} h={48} />
                <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>{d.name}</Typography>
                <Meta icon={<DirectionsWalkRoundedIcon />} label={`${s.walks.filter((w) => w.drawingId === d.id).length} walks`} value={s.walks.filter((w) => w.drawingId === d.id).length} />
                <Button size="small" variant="outlined" onClick={() => projectActions.addUnassigned(p.id, d.id)}>Add to {p.name}</Button>
              </Stack>
            ))}
          </Stack>
        </TmCard>
      )}
      {p.unassigned.length > 0 && (
        <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Not placed yet</Typography><InfoTip label="About: not placed">Drawings uploaded to this project that are not on a level yet. Place each one on its level: it becomes that level's next version.</InfoTip></Stack>}>
          <Stack spacing={1}>
            {p.unassigned.map((did) => (
              <Stack key={did} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <DrawingThumb d={byId(did)} h={48} />
                <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>{byId(did)?.name ?? did}</Typography>
                <TextField select size="small" label="Place on level" value="" onChange={(e) => projectActions.addVersion(p.id, e.target.value, did)} sx={{ minWidth: 260 }}>
                  {allLevels(p).map(({ b, l }) => <MenuItem key={l.id} value={l.id}>{p.buildings.length > 1 ? `${b.name} · ` : ''}{l.name}{currentVersion(l) ? ` (becomes v${currentVersion(l)!.version + 1})` : ''}</MenuItem>)}
                </TextField>
              </Stack>
            ))}
          </Stack>
        </TmCard>
      )}
      <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Buildings and levels</Typography><InfoTip label="About: drawings">One drawing per level, with every version kept. Walks stay on the version they were processed on, and can be shown on newer versions. Compare two versions to see which walls changed.</InfoTip></Stack>}
        actions={<><IconBtn label="Upload a drawing (place it on a level after)" onClick={() => upload()}><UploadFileRoundedIcon /></IconBtn><IconBtn label="Add a building or outside block" onClick={() => setAddB(true)}><AddRoundedIcon /></IconBtn></>}>
        <Stack spacing={1}>
          {p.buildings.map((b) => {
            const isOpen = open.includes(b.id)
            const placed = b.levels.filter((l) => l.versions.length).length
            return (
              <Box key={b.id} sx={(t) => ({ borderRadius: '14px', border: `1px solid ${t.palette.divider}`, overflow: 'hidden' })}>
                <Stack direction="row" spacing={1} role="button" tabIndex={0} onClick={() => setOpen(isOpen ? open.filter((x) => x !== b.id) : [...open, b.id])}
                  sx={(t) => ({ alignItems: 'center', px: 1.5, height: 48, cursor: 'pointer', bgcolor: alpha(t.palette.text.primary, 0.03) })}>
                  {isOpen ? <ExpandMoreRoundedIcon /> : <ChevronRightRoundedIcon />}
                  {b.outside ? <HomeWorkOutlinedIcon fontSize="small" /> : <ApartmentRoundedIcon fontSize="small" />}
                  <Typography variant="body2" sx={{ fontWeight: 700, flex: 1 }}>{b.name}</Typography>
                  <Meta icon={<LayersOutlinedIcon />} label={`${placed} of ${b.levels.length} levels have a drawing`} value={`${placed}/${b.levels.length}`} />
                  <IconBtn label="Add a level" onClick={(e) => { e.stopPropagation(); const n = window.prompt('Level name (e.g. Floor 13, Roof, Basement 3)'); if (n?.trim()) projectActions.addLevel(p.id, b.id, n.trim(), /basement/i.test(n) ? 'basement' : /roof/i.test(n) ? 'roof' : 'floor') }}><AddRoundedIcon /></IconBtn>
                </Stack>
                {isOpen && (
                  <Stack divider={<Box sx={(t) => ({ borderTop: `1px solid ${t.palette.divider}` })} />} sx={{ px: 1.5 }}>
                    {[...b.levels].reverse().map((l) => {
                      const v = currentVersion(l)
                      return (
                        <Stack key={l.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 1 }}>
                          <DrawingThumb d={v ? byId(v.drawingId) : undefined} h={44} />
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{l.name}</Typography>
                            <Typography variant="caption" color="text.secondary">{v ? `${byId(v.drawingId)?.name ?? ''} · uploaded ${fmtDay(v.uploadedAt)}` : 'No drawing yet'}</Typography>
                          </Box>
                          <Stack direction="row" spacing={0.5}>
                            {[...l.versions].sort((a, b2) => a.version - b2.version).map((x) => (
                              <Tooltip key={x.drawingId} title={`Version ${x.version} · ${fmtDay(x.uploadedAt)}${x.note ? ` · ${x.note}` : ''}`}>
                                <Chip size="small" label={`v${x.version}`} color={x === v ? 'primary' : 'default'} variant={x === v ? 'filled' : 'outlined'} sx={{ height: 24, fontWeight: 600 }}
                                  onDelete={l.versions.length > 1 || true ? () => { if (window.confirm(`Withdraw version ${x.version}? It moves to "Not placed yet"; its walks are kept.`)) projectActions.withdrawVersion(p.id, l.id, x.drawingId) } : undefined} />
                              </Tooltip>
                            ))}
                          </Stack>
                          <IconBtn label={l.versions.length > 1 ? 'Compare two versions' : 'Compare needs two versions'} disabled={l.versions.length < 2} onClick={() => setCompare(l)}><CompareRoundedIcon /></IconBtn>
                          <IconBtn label={v ? `Upload a new version (becomes v${v.version + 1})` : 'Upload the drawing for this level'} onClick={() => upload(l.id)}><UploadFileRoundedIcon /></IconBtn>
                        </Stack>
                      )
                    })}
                  </Stack>
                )}
              </Box>
            )
          })}
        </Stack>
      </TmCard>
      <CompareVersions level={compare} byId={byId} onClose={() => setCompare(null)} />
      <AddBuildingDialog open={addB} onClose={() => setAddB(false)} onAdd={(n, levels, outside) => { projectActions.addBuilding(p.id, n, levels, outside); setAddB(false) }} />
    </Stack>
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
            <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>{level.name}: compare versions</Typography>
            <TextField select size="small" value={a} onChange={(e) => setA(Number(e.target.value))}>{vs.map((v, i) => <MenuItem key={v.drawingId} value={i}>v{v.version}</MenuItem>)}</TextField>
            <Typography variant="body2">with</Typography>
            <TextField select size="small" value={b} onChange={(e) => setB(Number(e.target.value))}>{vs.map((v, i) => <MenuItem key={v.drawingId} value={i}>v{v.version}</MenuItem>)}</TextField>
            <Chip label="Swipe" onClick={() => setMode('swipe')} color={mode === 'swipe' ? 'primary' : 'default'} />
            <Chip label="Side by side" onClick={() => setMode('side')} color={mode === 'side' ? 'primary' : 'default'} />
            <IconBtn label="Close" onClick={onClose}><CloseRoundedIcon /></IconBtn>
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
                <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${cut}%`, width: 2, bgcolor: '#0A84FF', cursor: 'ew-resize' }} />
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
              <Box sx={(t) => ({ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 700, bgcolor: alpha(t.palette.primary.main, 0.12), color: 'primary.main' })}>{m.name.split(' ').map((x) => x[0]).slice(0, 2).join('')}</Box>
              <Box sx={{ minWidth: 220 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{m.name}</Typography>
                <Typography variant="caption" color="text.secondary">{m.email} · {m.org}</Typography>
              </Box>
              <Tooltip title={MEMBER_ROLES.find((r) => r.id === m.role)?.can ?? ''}><Chip size="small" label={m.role} color={m.role === 'External' ? 'warning' : 'default'} sx={{ fontWeight: 600 }} /></Tooltip>
              <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{m.scope}{m.until ? ` · until ${fmtDay(m.until)}` : ''}</Typography>
              <IconBtn label="Remove access" disabled={m.role === 'Admin' && p.members.filter((x) => x.role === 'Admin').length === 1} onClick={() => projectActions.removeMember(p.id, m.id)}><DeleteOutlineRoundedIcon /></IconBtn>
            </Stack>
          ))}
        </Stack>
      </TmCard>
      <TmCard title={<Typography variant="h6">Roles</Typography>}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {MEMBER_ROLES.map((r) => (
            <Box key={r.id} sx={(t) => ({ p: 1.5, borderRadius: '12px', border: `1px solid ${t.palette.divider}` })}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.id}</Typography>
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
        <Box key={r.t} sx={(t) => ({ p: 2, borderRadius: '16px', bgcolor: 'background.paper', border: `1px solid ${t.palette.divider}`, display: 'flex', flexDirection: 'column', gap: 1 })}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><AssessmentOutlinedIcon color="primary" /><Typography variant="body1" sx={{ fontWeight: 700 }}>{r.t}</Typography></Stack>
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{r.d}</Typography>
          <Tooltip title={`Reports for ${p.name} are designed but not generated in this prototype`}><span><Button variant="outlined" size="small" disabled>Generate</Button></span></Tooltip>
        </Box>
      ))}
    </Box>
  )
}
