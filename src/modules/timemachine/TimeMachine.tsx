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
import { WalkSettings } from './WalkScreens'
import { ProjectPage, ProjectsHome } from './ProjectScreens'
import { projectDrawingIds, useProjects, type Project } from './projectData'
import { SiteWalks } from './SiteWalks'
import { ProofScreen, SitesHome, SiteWork, WorkDialog } from './WorkScreens'
import { goTo, useNav, type Nav, type SiteView } from './workNav'
import { PTABS, useOpenSetup, type PTab } from './setupLink'
import { useMe } from './pageParts'
import { AiButton } from './aiAssistant'
import { IconBtn } from './tmWizard'
import { getWalkState } from './walkData'
import { getWork } from './workData'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import ChecklistRoundedIcon from '@mui/icons-material/ChecklistRounded'
import EngineeringOutlinedIcon from '@mui/icons-material/EngineeringOutlined'
import SummarizeOutlinedIcon from '@mui/icons-material/SummarizeOutlined'
import TodayRoundedIcon from '@mui/icons-material/TodayRounded'
import { SharedChip, SharedData } from './SharedBar'
import { TodayPage } from './TodayPage'
import { WalkPlanPage } from './PlanPages'
import { CamerasPage } from './CamerasPage'
import { ChecksPage } from './CheckPages'
import { BillsPage, ContractorsPage } from './MoneyPages'
import { HandoverPage } from './OutPages'
import { AskHost } from '../../components/AskDialog'
import DonutLargeRoundedIcon from '@mui/icons-material/DonutLargeRounded'
import WorkspacesOutlinedIcon from '@mui/icons-material/WorkspacesOutlined'

/** The feature's own line; the product's line is in the header. */
const TAGLINE = 'Every day of your site, one click away'

function Shell<T extends string>({ title, icon, tabs, tab, setTab, settings, onSettings, back, actions, page, tagline, children }: { /** Last step of the trail, when it is not the open tab. */ page?: string; back?: { label: string; on: () => void }; actions?: ReactNode; /** Opens this screen's own settings instead of the walk settings. */ onSettings?: () => void; title: string; tagline?: string; icon: ReactElement; kind?: string; tabs: IconTabItem<T>[]; tab: T; setTab: (t: T) => void; settings: boolean; children: ReactNode }) {
  const current = tabs.find((t) => t.value === tab) ?? tabs[0]
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 1.5, md: 2.5 }, py: { xs: 1, md: 1.5 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0 }}>
          {back && <IconBtn label={back.label} onClick={back.on}><ArrowBackRoundedIcon /></IconBtn>}
          <PageHeader icon={icon} trail={[title, page ?? current.label]} pageIcon={page ? undefined : current.icon} />
          {tagline && <Typography color="textSecondary" noWrap sx={{ display: { xs: 'none', md: 'block' } }}>{tagline}</Typography>}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <SharedChip />
          {actions}
          {(settings || onSettings) && <Tooltip title={onSettings ? 'Set up this site' : 'Settings'}>
            <IconButton aria-label={onSettings ? 'Set up this site' : 'Settings'} onClick={() => (onSettings ? onSettings() : setSettingsOpen(true))}><SettingsOutlinedIcon /></IconButton>
          </Tooltip>}
        </Stack>
      </Stack>
      <Dialog open={settingsOpen} onClose={() => setSettingsOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SettingsOutlinedIcon />
          <Typography variant="h6" sx={{ flex: 1 }}>{'Settings'}</Typography>
          <IconButton aria-label="Close settings" sx={closeButtonSx} onClick={() => setSettingsOpen(false)}><CloseRoundedIcon /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>Processing</Typography>
          <WalkSettings group="processing" />
          <Typography variant="subtitle1" sx={{ fontWeight: 500, mt: 3, mb: 1 }}>Walkthrough in Time Machine</Typography>
          <WalkSettings group="viewing" />
        </DialogContent>
      </Dialog>
      {tabs.length > 1 && <IconTabs value={tab} onChange={setTab} items={tabs} />}
      <Box sx={{ mt: 1.5 }}>{children}</Box>
    </Box>
  )
}

/* ---------------------------------------------------------------- Monitoring (everyday use) */

type Page = SiteView | 'walkthrough' | 'proof'
type Group = 'progress' | 'walks' | 'checks' | 'contractors' | 'reports'
/** Five tabs; the pages of a tab are the small buttons under it. */
const GROUPS: (IconTabItem<Group> & { pages: { id: Page; label: string }[] })[] = [
  { value: 'progress', label: 'Progress', icon: <DonutLargeRoundedIcon />, pages: [{ id: 'work', label: 'Work so far' }, { id: 'levels', label: 'By floor' }, { id: 'photos', label: 'Seen on site' }] },
  { value: 'walks', label: 'Walks', icon: <DirectionsWalkRoundedIcon />, pages: [{ id: 'walkthrough', label: 'Walkthrough' }, { id: 'plan', label: 'Planned walks' }, { id: 'cameras', label: 'Cameras' }] },
  { value: 'checks', label: 'Checklists', icon: <ChecklistRoundedIcon />, pages: [{ id: 'checks', label: 'Checklists' }] },
  { value: 'contractors', label: 'Contractors', icon: <EngineeringOutlinedIcon />, pages: [{ id: 'contractors', label: 'Contractors' }, { id: 'bills', label: 'Bills' }, { id: 'proof', label: 'Proof' }] },
  { value: 'reports', label: 'Handover', icon: <SummarizeOutlinedIcon />, pages: [{ id: 'handover', label: 'Handover' }] },
]

/** The Setup page behind a page here. */
const SETUP_OF: Partial<Record<Page, PTab>> = { work: 'progress', levels: 'dates', photos: 'progress', walkthrough: 'walks', plan: 'plan', cameras: 'cameras', checks: 'lists', contractors: 'contractors', bills: 'contractors', proof: 'progress', handover: 'papers' }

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
  const openSetup = useOpenSetup()
  const { canEdit } = useMe()
  const [home, setHome] = usePreference<'sites' | 'today'>('tm.home.tab', 'sites', (v) => v === 'sites' || v === 'today')
  if (!p) return (
    <Shell title="Time Machine" tagline={TAGLINE} icon={<HistoryRoundedIcon />} settings={false} tabs={[{ value: 'sites', label: 'Sites', icon: <WorkspacesOutlinedIcon /> }, { value: 'today', label: 'Today', icon: <TodayRoundedIcon /> }]} tab={home} setTab={setHome}>
      {home === 'today' && !nav.walk && !nav.claim ? <TodayPage /> : <SitesHome />}
      <WorkDialog />
      <AskHost />
    </Shell>
  )
  const page: Page = nav.tab === 'walkthrough' || nav.tab === 'proof' ? nav.tab : nav.view ?? 'work'
  const open = (t: Page) => goTo(t === 'walkthrough' || t === 'proof' ? { tab: t, project: p.id } : { tab: 'progress', project: p.id, view: t })
  const group = GROUPS.find((g) => g.pages.some((x) => x.id === page))!
  const inside = page === 'walkthrough' && !!nav.walk // the picture needs the height
  const key = `${p.id}${nav.open ?? ''}`
  const body = page === 'walkthrough' ? <SiteWalks key={p.id} p={p} /> : page === 'proof' ? <ProofScreen p={p} /> : page === 'plan' ? <WalkPlanPage key={key} p={p} />
    : page === 'cameras' ? <CamerasPage key={key} p={p} /> : page === 'checks' ? <ChecksPage key={key} p={p} /> : page === 'contractors' ? <ContractorsPage key={key} p={p} /> : page === 'bills' ? <BillsPage key={key} p={p} />
      : page === 'handover' ? <HandoverPage key={key} p={p} /> : <SiteWork key={p.id} p={p} view={page} />
  return (
    <Shell title="Time Machine · Sites" page={p.name} icon={<HistoryRoundedIcon />} back={{ label: 'All sites', on: () => goTo({ tab: 'progress' }) }} settings={false} onSettings={canEdit && !inside ? () => openSetup(p.id, SETUP_OF[page] ?? 'overview') : undefined}
      actions={inside ? undefined : <AiButton where={p.name} project={p.id} suggestions={['When did the electrical work start and finish?', 'What is behind plan?', 'What changed in the last two weeks?', 'Proof of tiling on the ground floor']} />} tabs={GROUPS} tab={group.value} setTab={(g) => open(GROUPS.find((x) => x.value === g)!.pages[0].id)}>
      {group.pages.length > 1 && !inside && (
        <ToggleButtonGroup size="small" exclusive value={page} onChange={(_, v: Page | null) => v && open(v)} aria-label={`${group.label} pages`} sx={{ mb: 1.5, mt: -1 }}>
          {group.pages.map((x) => <ToggleButton key={x.id} value={x.id} sx={{ px: 2 }}>{x.label}</ToggleButton>)}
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
  const p = projects.find((x) => x.id === openId)
  const tabs: IconTabItem<'projects'>[] = [{ value: 'projects', label: p ? p.name : 'Sites', icon: <WorkspacesOutlinedIcon /> }]
  return (
    <Shell title={p ? 'Time Machine Setup · Sites' : 'Time Machine Setup'} icon={<SettingsSuggestRoundedIcon />} kind="Configuration" settings tabs={tabs} tab="projects" setTab={() => {}}>
      {p ? <ProjectPage id={p.id} onBack={() => setOpenId('')} tab={ptab} setTab={setPtab} /> : <ProjectsHome onOpen={(id) => { setOpenId(id); setPtab('overview') }} />}
      <WorkDialog />
    </Shell>
  )
}
