import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import type { ReactElement, ReactNode } from 'react'
import { IconTabs, PageHeader, closeButtonSx, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { WalkSettings } from './WalkScreens'
import { ProjectPage, ProjectsHome, type PTab } from './ProjectScreens'
import { projectDrawingIds, useProjects, type Project } from './projectData'
import { SiteWalks } from './SiteWalks'
import { ProofScreen, SitesHome, SiteWork, WorkDialog } from './WorkScreens'
import { goTo, useNav, type Nav } from './workNav'
import { ProgressSettings } from './ProgressSettings'
import { AiButton } from './aiAssistant'
import { IconBtn } from './tmWizard'
import { getWalkState } from './walkData'
import { getWork } from './workData'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import TableRowsRoundedIcon from '@mui/icons-material/TableRowsRounded'
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined'
import { AskHost } from '../../components/AskDialog'
import DonutLargeRoundedIcon from '@mui/icons-material/DonutLargeRounded'
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined'
import WorkspacesOutlinedIcon from '@mui/icons-material/WorkspacesOutlined'

/** The feature's own line; the product's line is in the header. */
const TAGLINE = 'Every day of your site, one click away'

function Shell<T extends string>({ title, icon, tabs, tab, setTab, settings, onSettings, back, actions, page, tagline, children }: { /** Last step of the trail, when it is not the open tab. */ page?: string; back?: { label: string; on: () => void }; actions?: ReactNode; /** Opens this screen's own settings instead of the walk settings. */ onSettings?: () => void; title: string; tagline?: string; icon: ReactElement; kind?: string; tabs: IconTabItem<T>[]; tab: T; setTab: (t: T) => void; settings: 'processing' | 'viewing' | null; children: ReactNode }) {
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
          {actions}
          {(settings || onSettings) && <Tooltip title={onSettings ? 'Progress settings' : 'Settings'}>
            <IconButton aria-label={onSettings ? 'Progress settings' : 'Settings'} onClick={() => (onSettings ? onSettings() : setSettingsOpen(true))}><SettingsOutlinedIcon /></IconButton>
          </Tooltip>}
        </Stack>
      </Stack>
      <Dialog open={settingsOpen} onClose={() => setSettingsOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SettingsOutlinedIcon />
          <Typography variant="h6" sx={{ flex: 1 }}>{settings === 'viewing' ? 'Walkthrough settings' : 'Processing settings'}</Typography>
          <IconButton aria-label="Close settings" sx={closeButtonSx} onClick={() => setSettingsOpen(false)}><CloseRoundedIcon /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {settings && <WalkSettings group={settings} />}
        </DialogContent>
      </Dialog>
      {tabs.length > 1 && <IconTabs value={tab} onChange={setTab} items={tabs} />}
      <Box sx={{ mt: 1.5 }}>{children}</Box>
    </Box>
  )
}

/* ---------------------------------------------------------------- Monitoring (everyday use) */

type SiteTab = 'work' | 'levels' | 'photos' | 'walkthrough' | 'proof'
const SITE_TABS: IconTabItem<SiteTab>[] = [
  { value: 'work', label: 'Work so far', icon: <DonutLargeRoundedIcon /> },
  { value: 'levels', label: 'By floor', icon: <TableRowsRoundedIcon /> },
  { value: 'photos', label: 'Seen on site', icon: <PhotoLibraryOutlinedIcon /> },
  { value: 'walkthrough', label: 'Walkthrough', icon: <DirectionsWalkRoundedIcon /> },
  { value: 'proof', label: 'Proof', icon: <VerifiedOutlinedIcon /> },
]

/** The site a move belongs to: named, or found from its walk or its proof (shared links carry only those). */
function siteOf(nav: Nav, sites: Project[]) {
  const drawing = nav.walk && getWalkState().walks.find((w) => w.id === nav.walk!.id)?.drawingId
  if (drawing) return sites.find((p) => projectDrawingIds(p).includes(drawing))
  const item = nav.claim && getWork().claims.find((c) => c.id === nav.claim)?.itemId
  if (item) return sites.find((p) => item.startsWith(`${p.id}|`))
  return sites.find((p) => p.id === nav.project)
}

/** Time Machine (monitoring): all sites; a site holds its progress, photos, walks and proof. */
export default function TimeMachine() {
  const nav = useNav()
  const p = siteOf(nav, useProjects())
  const [config, setConfig] = useState(false)
  if (!p) return (
    <Shell title="Time Machine" tagline={TAGLINE} icon={<HistoryRoundedIcon />} settings={null} tabs={[{ value: 'sites', label: 'Sites', icon: <WorkspacesOutlinedIcon /> }]} tab="sites" setTab={() => {}}>
      <SitesHome />
      <WorkDialog />
      <AskHost />
    </Shell>
  )
  const tab: SiteTab = nav.tab === 'walkthrough' || nav.tab === 'proof' ? nav.tab : nav.view ?? 'work'
  const open = (t: SiteTab) => goTo(t === 'walkthrough' || t === 'proof' ? { tab: t, project: p.id } : { tab: 'progress', project: p.id, view: t })
  return (
    <Shell title="Time Machine · Sites" page={p.name} icon={<HistoryRoundedIcon />} back={{ label: 'All sites', on: () => goTo({ tab: 'progress' }) }} settings={tab === 'walkthrough' ? 'viewing' : null} onSettings={tab === 'walkthrough' || tab === 'proof' ? undefined : () => setConfig(true)}
      actions={tab === 'walkthrough' && nav.walk ? undefined : <AiButton where={p.name} project={p.id} suggestions={['When did the electrical work start and finish?', 'What is behind plan?', 'What changed in the last two weeks?', 'Proof of tiling on the ground floor']} />} tabs={SITE_TABS} tab={tab} setTab={open}>
      {tab === 'walkthrough' ? <SiteWalks key={p.id} p={p} /> : tab === 'proof' ? <ProofScreen p={p} /> : <SiteWork key={p.id} p={p} view={tab} />}
      <ProgressSettings p={p} open={config} onClose={() => setConfig(false)} />
      <WorkDialog />
      <AskHost />
    </Shell>
  )
}

/* ---------------------------------------------------------------- Configuration */

/** Time Machine Setup = the portfolio of projects; a project opens its own page (overview, drawings, walks, team, reports). */
export function TimeMachineSetup() {
  const [openId, setOpenId] = usePreference<string>('tm.project.open', '', (v) => typeof v === 'string')
  const [ptab, setPtab] = usePreference<PTab>('tm.project.tab', 'overview', (v) => ['overview', 'walks', 'team'].includes(v as string))
  const projects = useProjects()
  // A link followed from here (proof, a spot in a walk) belongs to the Time Machine page.
  const nav = useNav()
  const [seen] = useState(nav.go)
  const navigate = useNavigate()
  useEffect(() => { if (nav.go !== seen && nav.tab) navigate('/time-machine') }, [nav, seen, navigate])
  const p = projects.find((x) => x.id === openId)
  const tabs: IconTabItem<'projects'>[] = [{ value: 'projects', label: p ? p.name : 'Sites', icon: <WorkspacesOutlinedIcon /> }]
  return (
    <Shell title={p ? 'Time Machine Setup · Sites' : 'Time Machine Setup'} icon={<SettingsSuggestRoundedIcon />} kind="Configuration" settings="processing" tabs={tabs} tab="projects" setTab={() => {}}>
      {p ? <ProjectPage id={p.id} onBack={() => setOpenId('')} tab={ptab} setTab={setPtab} /> : <ProjectsHome onOpen={(id) => { setOpenId(id); setPtab('overview') }} />}
      <WorkDialog />
    </Shell>
  )
}
