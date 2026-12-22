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
import { getProjects, useProjects } from './projectData'
import { RecordingSearch } from './RecordingSearch'
import { ProgressScreen, ProofScreen, WorkDialog } from './WorkScreens'
import { goTo, useNav } from './workNav'
import { AskHost } from '../../components/AskDialog'
import DonutLargeRoundedIcon from '@mui/icons-material/DonutLargeRounded'
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined'
import WorkspacesOutlinedIcon from '@mui/icons-material/WorkspacesOutlined'

/** The feature's own line; the product's line is in the header. */
const TAGLINE = 'Every day of your site, one click away'

function Shell<T extends string>({ title, icon, tabs, tab, setTab, settings, tagline, children }: { title: string; tagline?: string; icon: ReactElement; kind?: string; tabs: IconTabItem<T>[]; tab: T; setTab: (t: T) => void; settings: 'processing' | 'viewing'; children: ReactNode }) {
  const current = tabs.find((t) => t.value === tab) ?? tabs[0]
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 1.5, md: 2.5 }, py: { xs: 1, md: 1.5 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0 }}>
          <PageHeader icon={icon} trail={[title, current.label]} pageIcon={current.icon} />
          {tagline && <Typography color="textSecondary" noWrap sx={{ display: { xs: 'none', md: 'block' } }}>{tagline}</Typography>}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Tooltip title="Settings">
            <IconButton aria-label="Settings" onClick={() => setSettingsOpen(true)}><SettingsOutlinedIcon /></IconButton>
          </Tooltip>
        </Stack>
      </Stack>
      <Dialog open={settingsOpen} onClose={() => setSettingsOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SettingsOutlinedIcon />
          <Typography variant="h6" sx={{ flex: 1 }}>{settings === 'viewing' ? 'Walkthrough settings' : 'Processing settings'}</Typography>
          <IconButton aria-label="Close settings" sx={closeButtonSx} onClick={() => setSettingsOpen(false)}><CloseRoundedIcon /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <WalkSettings group={settings} />
        </DialogContent>
      </Dialog>
      {tabs.length > 1 && <IconTabs value={tab} onChange={setTab} items={tabs} />}
      <Box sx={{ mt: 1.5 }}>{children}</Box>
    </Box>
  )
}

/* ---------------------------------------------------------------- Monitoring (everyday use) */

type ViewTab = 'progress' | 'walkthrough' | 'proof'
const VIEW_TABS: IconTabItem<ViewTab>[] = [
  { value: 'progress', label: 'Progress', icon: <DonutLargeRoundedIcon /> },
  { value: 'walkthrough', label: 'Walkthrough', icon: <DirectionsWalkRoundedIcon /> },
  { value: 'proof', label: 'Proof', icon: <VerifiedOutlinedIcon /> },
]

/** Time Machine (monitoring): opens on how far the work is; then walk through the site, or prove what was done. */
export default function TimeMachine() {
  const nav = useNav()
  const tab = nav.tab ?? 'progress'
  return (
    <Shell title="Time Machine" tagline={TAGLINE} icon={<HistoryRoundedIcon />} kind="Monitoring" settings="viewing" tabs={VIEW_TABS} tab={tab} setTab={(t) => goTo({ tab: t })}>
      {tab === 'progress' && <ProgressScreen />}
      {tab === 'walkthrough' && <RecordingSearch />}
      {tab === 'proof' && <ProofScreen />}
      <WorkDialog />
      <AskHost />
    </Shell>
  )
}

/* ---------------------------------------------------------------- Configuration */

/** Time Machine Setup = the portfolio of projects; a project opens its own page (overview, drawings, walks, team, reports). */
export function TimeMachineSetup() {
  const [openId, setOpenId] = usePreference<string>('tm.project.open', '', (v) => typeof v === 'string')
  const [ptab, setPtab] = usePreference<PTab>('tm.project.tab', 'walks', (v) => ['overview', 'walks', 'team'].includes(v as string))
  const projects = useProjects()
  // A link followed from here (proof, a spot in a walk) belongs to the Time Machine page.
  const nav = useNav()
  const [seen] = useState(nav.go)
  const navigate = useNavigate()
  useEffect(() => { if (nav.go !== seen && nav.tab) navigate('/time-machine') }, [nav, seen, navigate])
  const p = projects.find((x) => x.id === openId)
  const tabs: IconTabItem<'projects'>[] = [{ value: 'projects', label: p ? p.name : 'Projects', icon: <WorkspacesOutlinedIcon /> }]
  return (
    <Shell title={p ? 'Time Machine Setup · Projects' : 'Time Machine Setup'} icon={<SettingsSuggestRoundedIcon />} kind="Configuration" settings="processing" tabs={tabs} tab="projects" setTab={() => {}}>
      {p ? <ProjectPage id={p.id} onBack={() => setOpenId('')} tab={ptab} setTab={setPtab} /> : <ProjectsHome onOpen={(id) => { setOpenId(id); setPtab(getProjects().find((x) => x.id === id)?.buildings.some((b) => b.levels.some((l) => l.versions.length)) ? 'walks' : 'overview') }} />}
      <WorkDialog />
    </Shell>
  )
}
