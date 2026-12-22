import { useState } from 'react'
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import type { ReactElement, ReactNode } from 'react'
import { IconTabs, PageHeader, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { WalkSettings, WalkthroughScreen } from './WalkScreens'
import { AskBar, ProjectPage, ProjectsHome, type PTab } from './ProjectScreens'
import { allLevels, projectDrawingIds, useProjects } from './projectData'
import { useWalks } from './walkData'
import { MenuItem, TextField } from '@mui/material'
import WorkspacesOutlinedIcon from '@mui/icons-material/WorkspacesOutlined'

function Shell<T extends string>({ title, icon, tabs, tab, setTab, settings, children }: { title: string; icon: ReactElement; kind?: string; tabs: IconTabItem<T>[]; tab: T; setTab: (t: T) => void; settings: 'processing' | 'viewing'; children: ReactNode }) {
  const current = tabs.find((t) => t.value === tab) ?? tabs[0]
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 1.5, md: 2.5 }, py: { xs: 1, md: 1.5 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader icon={icon} trail={[title, current.label]} pageIcon={current.icon} />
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
          <IconButton aria-label="Close settings" onClick={() => setSettingsOpen(false)}><CloseRoundedIcon /></IconButton>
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

type ViewTab = 'walkthrough'
const VIEW_TABS: IconTabItem<ViewTab>[] = [{ value: 'walkthrough', label: 'Walkthrough', icon: <DirectionsWalkRoundedIcon /> }]
const isViewTab = (v: ViewTab) => VIEW_TABS.some((t) => t.value === v)

/** Time Machine (monitoring): walk through published site walks, Street View style. */
export default function TimeMachine() {
  const [tab, setTab] = usePreference<ViewTab>('tm.walk.view.tab2', 'walkthrough', isViewTab)
  return (
    <Shell title="Time Machine" icon={<HistoryRoundedIcon />} kind="Monitoring" settings="viewing" tabs={VIEW_TABS} tab={tab} setTab={setTab}>
      {tab === 'walkthrough' && <ScopedWalkthrough />}
    </Shell>
  )
}

/** Pick project → level, then walk through. Only projects and levels with published walks are offered. */
function ScopedWalkthrough() {
  const projects = useProjects()
  const s = useWalks()
  const pub = s.walks.filter((w) => w.status === 'published')
  const withWalks = projects.filter((p) => pub.some((w) => projectDrawingIds(p).includes(w.drawingId)))
  const [pid, setPid] = usePreference<string>('tm.view.project', '', (v) => typeof v === 'string')
  const [lid, setLid] = usePreference<string>('tm.view.level', 'all', (v) => typeof v === 'string')
  const p = withWalks.find((x) => x.id === pid) ?? withWalks[0]
  const levels = p ? allLevels(p).filter(({ l }) => pub.some((w) => l.versions.some((v) => v.drawingId === w.drawingId))) : []
  const lvl = levels.find(({ l }) => l.id === lid)
  const scope = p ? (lvl ? lvl.l.versions.map((v) => v.drawingId) : projectDrawingIds(p)) : undefined
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <TextField select size="small" label="Project" value={p?.id ?? ''} onChange={(e) => { setPid(e.target.value); setLid('all') }} sx={{ minWidth: 220 }}>
          {withWalks.map((x) => <MenuItem key={x.id} value={x.id}>{x.name} · {x.city}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Level" value={lvl ? lvl.l.id : 'all'} onChange={(e) => setLid(e.target.value)} sx={{ minWidth: 220 }}>
          <MenuItem value="all">All levels</MenuItem>
          {levels.map(({ b, l }) => <MenuItem key={l.id} value={l.id}>{p && p.buildings.length > 1 ? `${b.name} · ` : ''}{l.name}</MenuItem>)}
        </TextField>
        <Box sx={{ flex: 1 }}><AskBar hint="Ask: show this floor on 10 December and compare with two days before" /></Box>
      </Stack>
      {p ? <WalkthroughScreen key={`${p.id}-${lvl?.l.id ?? 'all'}`} scope={scope} /> : <WalkthroughScreen />}
    </Stack>
  )
}

/* ---------------------------------------------------------------- Configuration */

/** Time Machine Setup = the portfolio of projects; a project opens its own page (overview, drawings, walks, team, reports). */
export function TimeMachineSetup() {
  const [openId, setOpenId] = usePreference<string>('tm.project.open', '', (v) => typeof v === 'string')
  const [ptab, setPtab] = usePreference<PTab>('tm.project.tab', 'overview', (v) => ['overview', 'drawings', 'walks', 'team', 'reports'].includes(v as string))
  const projects = useProjects()
  const p = projects.find((x) => x.id === openId)
  const tabs: IconTabItem<'projects'>[] = [{ value: 'projects', label: p ? p.name : 'Projects', icon: <WorkspacesOutlinedIcon /> }]
  return (
    <Shell title={p ? 'Time Machine Setup · Projects' : 'Time Machine Setup'} icon={<SettingsSuggestRoundedIcon />} kind="Configuration" settings="processing" tabs={tabs} tab="projects" setTab={() => {}}>
      {p ? <ProjectPage id={p.id} onBack={() => setOpenId('')} tab={ptab} setTab={setPtab} /> : <ProjectsHome onOpen={(id) => { setOpenId(id); setPtab('overview') }} />}
    </Shell>
  )
}
