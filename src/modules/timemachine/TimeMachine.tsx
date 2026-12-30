import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import type { ReactElement, ReactNode } from 'react'
import { IconTabs, PageHeader, closeButtonSx, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { monitoringSettings, setupSettings, type ScreenSet } from './ScreenSettings'
import { ProjectPage, ProjectsHome } from './ProjectScreens'
import { projectDrawingIds, useProjects, type Project } from './projectData'
import { SiteWalks } from './SiteWalks'
import { ProofScreen, SitesHome, SiteWork, WorkDialog } from './WorkScreens'
import { goTo, useNav, type Nav, type SiteView } from './workNav'
import { PTABS, type PTab } from './setupLink'
import { AiButton } from './aiAssistant'
import { IconBtn } from './tmWizard'
import { getWalkState } from './walkData'
import { getWork, useWork } from './workData'
import { useDocs } from './siteData'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import ChecklistRoundedIcon from '@mui/icons-material/ChecklistRounded'
import EngineeringOutlinedIcon from '@mui/icons-material/EngineeringOutlined'
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined'
import SummarizeOutlinedIcon from '@mui/icons-material/SummarizeOutlined'
import TodayRoundedIcon from '@mui/icons-material/TodayRounded'
import { SharedChip, SharedData } from './SharedBar'
import { TodayPage } from './TodayPage'
import { configOf, phaseOf } from './siteConfig'
import { TicketsButton } from './SiteTickets'
import { CamerasPage } from './CamerasPage'
import { ChecksPage } from './CheckPages'
import { BillsPage, ContractorsPage } from './MoneyPages'
import { HandoverPage } from './OutPages'
import { AskHost } from '../../components/AskDialog'
import DonutLargeRoundedIcon from '@mui/icons-material/DonutLargeRounded'
import WorkspacesOutlinedIcon from '@mui/icons-material/WorkspacesOutlined'

/** The feature's own line; the product's line is in the header. */
const TAGLINE = 'Every day of your site, one click away'

function Shell<T extends string>({ title, icon, tabs, tab, setTab, settings, back, ai, page, tagline, tickets, children }: { tickets?: ReactNode;  /** Last step of the trail, when it is not the open tab. */ page?: string; back?: { label: string; on: () => void }; /** What the assistant is asked about. */ ai: { where: string; project?: string }; title: string; tagline?: string; icon: ReactElement; tabs: IconTabItem<T>[]; tab: T; setTab: (t: T) => void; /** The settings of the screen that is open. */ settings?: ScreenSet; children: ReactNode }) {
  const current = tabs.find((t) => t.value === tab) ?? tabs[0]
  const [open, setOpen] = useState(false)
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 1.5, md: 2.5 }, py: { xs: 1, md: 1.5 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0 }}>
          {back && <IconBtn label={back.label} onClick={back.on}><ArrowBackRoundedIcon /></IconBtn>}
          <PageHeader icon={icon} trail={[title, page ?? current.label]} pageIcon={page ? undefined : current.icon} />
          {tagline && <Typography color="textSecondary" noWrap sx={{ display: { xs: 'none', md: 'block' } }}>{tagline}</Typography>}
        </Stack>
        {/* The assistant is always the last button, so it never moves; the gear stands before it. */}
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
          <SharedChip />
          {tickets}
          {settings && <Tooltip title={settings.title}><IconButton aria-label="Settings" onClick={() => setOpen(true)}><SettingsOutlinedIcon /></IconButton></Tooltip>}
          <AiButton where={ai.where} project={ai.project} suggestions={ai.project ? ASK_SITE : ASK_ALL} />
        </Stack>
      </Stack>
      <Dialog open={open && !!settings} onClose={() => setOpen(false)} maxWidth={settings?.wide ? 'lg' : 'md'} fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SettingsOutlinedIcon />
          <Typography variant="h6" sx={{ flex: 1 }}>{settings?.title}</Typography>
          <IconButton aria-label="Close settings" sx={closeButtonSx} onClick={() => setOpen(false)}><CloseRoundedIcon /></IconButton>
        </DialogTitle>
        <DialogContent dividers>{settings?.body}</DialogContent>
      </Dialog>
      {tabs.length > 1 && <IconTabs value={tab} onChange={setTab} items={tabs} />}
      <Box sx={{ mt: 1.5 }}>{children}</Box>
    </Box>
  )
}
const ASK_SITE = ['When did the electrical work start and finish?', 'What is behind plan?', 'What changed in the last two weeks?', 'Proof of tiling on the ground floor']
const ASK_ALL = ['When did the electrical work start and finish in Villa A?', 'What is behind plan?', 'What changed in the last two weeks?', 'बिजली का काम कब शुरू हुआ और कब खत्म हुआ?']

/* ---------------------------------------------------------------- Monitoring (everyday use) */

type Page = SiteView | 'walkthrough' | 'proof'
type Group = 'progress' | 'walks' | 'checks' | 'contractors' | 'money' | 'reports'
/** Six tabs; the pages of a tab are the small buttons under it. */
const GROUPS: (IconTabItem<Group> & { pages: { id: Page; label: string }[] })[] = [
  { value: 'progress', label: 'Progress', icon: <DonutLargeRoundedIcon />, pages: [{ id: 'work', label: 'Work' }, { id: 'photos', label: 'Seen on site' }] },
  { value: 'walks', label: 'Walks', icon: <DirectionsWalkRoundedIcon />, pages: [{ id: 'walkthrough', label: 'All walks' }, { id: 'cameras', label: 'Cameras' }] },
  { value: 'checks', label: 'Checklists', icon: <ChecklistRoundedIcon />, pages: [{ id: 'checks', label: 'Checklists' }] },
  { value: 'contractors', label: 'Contractors', icon: <EngineeringOutlinedIcon />, pages: [{ id: 'contractors', label: 'Contractors' }] },
  { value: 'money', label: 'Bills & proof', icon: <ReceiptLongOutlinedIcon />, pages: [{ id: 'bills', label: 'Bills' }, { id: 'proof', label: 'Proof' }] },
  { value: 'reports', label: 'Handover', icon: <SummarizeOutlinedIcon />, pages: [{ id: 'handover', label: 'Handover' }] },
]

/** The site a move belongs to: named, or found from its walk or its proof (shared links carry only those). */
function siteOf(nav: Nav, sites: Project[]) {
  const drawing = nav.walk && getWalkState().walks.find((w) => w.id === nav.walk!.id)?.drawingId
  if (drawing) return sites.find((p) => projectDrawingIds(p).includes(drawing))
  const item = nav.claim && getWork().claims.find((c) => c.id === nav.claim)?.itemId
  if (item) return sites.find((p) => item.startsWith(`${p.id}|`))
  return sites.find((p) => p.id === nav.project)
}

/** Time Machine (monitoring): all sites, or what needs attention today; a site holds everything about it. */
export default function TimeMachine() {
  return <SharedData><Monitoring /></SharedData>
}
function Monitoring() {
  const nav = useNav()
  const p = siteOf(nav, useProjects())
  const docs = useDocs(), conf = configOf(docs), { claims, items } = useWork()
  const [home, setHome] = usePreference<'sites' | 'today'>('tm.home.tab', 'sites', (v) => v === 'sites' || v === 'today')
  if (!p) return (
    <Shell title="Time Machine" tagline={TAGLINE} icon={<HistoryRoundedIcon />} ai={{ where: 'All sites' }} tickets={<TicketsButton />} settings={monitoringSettings(home)} tabs={[{ value: 'sites', label: 'Sites', icon: <WorkspacesOutlinedIcon /> }, { value: 'today', label: 'Today', icon: <TodayRoundedIcon /> }]} tab={home} setTab={setHome}>
      {home === 'today' && !nav.walk && !nav.claim ? <TodayPage /> : <SitesHome />}
      <WorkDialog />
      <AskHost />
    </Shell>
  )
  const phase = phaseOf(conf, p.phase)
  const cameras = phase.show.includes('cameras') && docs.some((d) => d.kind === 'cam' && d.siteId === p.id)
  const page: Page = nav.tab === 'walkthrough' || nav.tab === 'proof' ? nav.tab : nav.view === 'cameras' && !cameras ? 'walkthrough' : nav.view ?? phase.first
  const open = (t: Page) => goTo(t === 'walkthrough' || t === 'proof' ? { tab: t, project: p.id } : { tab: 'progress', project: p.id, view: t })
  // Without listed work there is no progress to count; what the walks saw is still there.
  const worked = items.some((i) => i.projectId === p.id)
  const group = GROUPS.find((g) => g.pages.some((x) => x.id === page))!
  const pages = group.pages.filter((x) => x.id !== 'cameras' || cameras)
  // The phase hides tabs, but never one that is open or that holds a bill or proof nobody decided yet.
  const undecided = docs.some((d) => d.kind === 'bill' && d.siteId === p.id && d.decision === 'open') || claims.some((c) => c.verdict === 'open' && c.itemId.startsWith(`${p.id}|`))
  const tabs = GROUPS.filter((g) => g === group || g.value === 'progress' || g.value === 'walks' || phase.show.includes(g.value) || (g.value === 'money' && undecided))
  const inside = page === 'walkthrough' && !!nav.walk // the picture needs the height
  const key = `${p.id}${nav.open ?? ''}`
  const body = page === 'walkthrough' ? <SiteWalks key={p.id} p={p} /> : page === 'proof' ? <ProofScreen p={p} /> : page === 'cameras' ? <CamerasPage key={key} p={p} /> : page === 'checks' ? <ChecksPage key={key} p={p} /> : page === 'contractors' ? <ContractorsPage key={key} p={p} /> : page === 'bills' ? <BillsPage key={key} p={p} />
      : page === 'handover' ? <HandoverPage key={key} p={p} /> : <SiteWork key={p.id} p={p} view={page} />
  return (
    <Shell title="Time Machine · Sites" page={p.name} icon={<HistoryRoundedIcon />} back={{ label: 'All sites', on: () => goTo({ tab: 'progress' }) }} tickets={<TicketsButton key={p.id} p={p} />} settings={monitoringSettings(page, p, inside)} ai={{ where: p.name, project: p.id }} tabs={tabs} tab={group.value} setTab={(g) => open(g === 'progress' && !worked ? 'photos' : GROUPS.find((x) => x.value === g)!.pages[0].id)}>
      {pages.length > 1 && !inside && (
        <ToggleButtonGroup size="small" exclusive value={page} onChange={(_, v: Page | null) => v && open(v)} aria-label={`${group.label} pages`} sx={{ mb: 1.5, mt: -1 }}>
          {pages.map((x) => <ToggleButton key={x.id} value={x.id} sx={{ px: 2 }}>{x.label}</ToggleButton>)}
        </ToggleButtonGroup>
      )}
      {body}
      <WorkDialog />
      <AskHost />
    </Shell>
  )
}

/* ---------------------------------------------------------------- Configuration */

/** Time Machine Setup = the portfolio of projects; a project opens its own page (overview, drawings, walks, team, reports). */
export function TimeMachineSetup() {
  return <SharedData><Setup /></SharedData>
}
function Setup() {
  const [openId, setOpenId] = usePreference<string>('tm.project.open', '', (v) => typeof v === 'string')
  const [ptab, setPtab] = usePreference<PTab>('tm.project.tab', 'overview', (v) => PTABS.includes(v))
  const projects = useProjects()
  // A link followed from here (proof, a spot in a walk) belongs to the Time Machine page.
  const nav = useNav()
  const [seen] = useState(nav.go)
  const navigate = useNavigate()
  useEffect(() => { if (nav.go !== seen && nav.tab) navigate('/time-machine') }, [nav, seen, navigate])
  const [review, setReview] = useState<string>()
  const p = projects.find((x) => x.id === openId)
  const tabs: IconTabItem<'projects'>[] = [{ value: 'projects', label: p ? p.name : 'Sites', icon: <WorkspacesOutlinedIcon /> }]
  return (
    <Shell title={p ? 'Time Machine Setup · Sites' : 'Time Machine Setup'} icon={<SettingsSuggestRoundedIcon />} ai={p ? { where: p.name, project: p.id } : { where: 'All sites' }} settings={p ? setupSettings(ptab) : setupSettings('sites')} tabs={tabs} tab="projects" setTab={() => {}}>
      {p ? <ProjectPage key={p.id} id={p.id} review={review} onBack={() => setOpenId('')} tab={ptab} setTab={setPtab} />
        : <ProjectsHome onOpen={(id, walk) => { setReview(walk); setOpenId(id); setPtab(walk ? 'walks' : 'overview') }} />}
      <WorkDialog />
      <AskHost />
    </Shell>
  )
}
