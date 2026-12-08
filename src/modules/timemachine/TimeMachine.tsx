import { Box, Stack, Typography } from '@mui/material'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import ViewTimelineOutlinedIcon from '@mui/icons-material/ViewTimelineOutlined'
import ReplayCircleFilledOutlinedIcon from '@mui/icons-material/ReplayCircleFilledOutlined'
import RouteRoundedIcon from '@mui/icons-material/RouteRounded'
import TimelapseRoundedIcon from '@mui/icons-material/TimelapseRounded'
import CompareRoundedIcon from '@mui/icons-material/CompareRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import type { ReactElement, ReactNode } from 'react'
import { IconTabs, NeutralChip, PageHeader, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { SettingsTab } from './FixedSettingsTabs'
import { CamerasTab, FixedCompareTab, FixedPatrolTab, FixedTimeLapseTab, HowItWorksTab, PatrolRouteCard, TimelineTab } from './FixedModule'

function Shell<T extends string>({ title, icon, kind, tabs, tab, setTab, children }: { title: string; icon: ReactElement; kind: string; tabs: IconTabItem<T>[]; tab: T; setTab: (t: T) => void; children: ReactNode }) {
  const current = tabs.find((t) => t.value === tab) ?? tabs[0]
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 1.5, md: 2.5 }, py: { xs: 1.5, md: 2 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader icon={icon} trail={[title, current.label]} pageIcon={current.icon} />
        <NeutralChip label={kind} />
      </Stack>
      <IconTabs value={tab} onChange={setTab} items={tabs} />
      {children}
    </Box>
  )
}

/* ---------------------------------------------------------------- Monitoring (everyday use) */

type ViewTab = 'site' | 'timelapse' | 'compare' | 'patrol'
const VIEW_TABS: IconTabItem<ViewTab>[] = [
  { value: 'site', label: 'Site View', icon: <ViewTimelineOutlinedIcon /> },
  { value: 'timelapse', label: 'Time Lapse', icon: <TimelapseRoundedIcon /> },
  { value: 'compare', label: 'Compare', icon: <CompareRoundedIcon /> },
  { value: 'patrol', label: 'Patrol', icon: <ReplayCircleFilledOutlinedIcon /> },
]
const isViewTab = (v: ViewTab) => VIEW_TABS.some((t) => t.value === v)

/** Time Machine (monitoring): look at the premise over time. Nothing here changes the setup. */
export default function TimeMachine() {
  const [tab, setTab] = usePreference<ViewTab>('tm.view.tab', 'site', isViewTab)
  return (
    <Shell title="Time Machine" icon={<HistoryRoundedIcon />} kind="Monitoring" tabs={VIEW_TABS} tab={tab} setTab={setTab}>
      {tab === 'site' && <TimelineTab />}
      {tab === 'timelapse' && <FixedTimeLapseTab />}
      {tab === 'compare' && <FixedCompareTab />}
      {tab === 'patrol' && <FixedPatrolTab />}
    </Shell>
  )
}

/* ---------------------------------------------------------------- Configuration (admin) */

type SetupTab = 'how' | 'cameras' | 'route' | 'settings'
const SETUP_TABS: IconTabItem<SetupTab>[] = [
  { value: 'cameras', label: 'Cameras & Recording', icon: <VideocamOutlinedIcon /> },
  { value: 'route', label: 'Patrol Route', icon: <RouteRoundedIcon /> },
  { value: 'settings', label: 'Settings', icon: <SettingsOutlinedIcon /> },
  { value: 'how', label: 'How it works', icon: <AccountTreeOutlinedIcon /> },
]
const isSetupTab = (v: SetupTab) => SETUP_TABS.some((t) => t.value === v)

/** Time Machine Setup (configuration): cameras on the premise map, recorder, patrol route, settings. */
export function TimeMachineSetup() {
  const [tab, setTab] = usePreference<SetupTab>('tm.setup.tab', 'cameras', isSetupTab)
  return (
    <Shell title="Time Machine Setup" icon={<SettingsSuggestRoundedIcon />} kind="Configuration" tabs={SETUP_TABS} tab={tab} setTab={setTab}>
      {tab === 'cameras' && <CamerasTab />}
      {tab === 'route' && (
        <Box sx={{ maxWidth: 960 }}>
          <PatrolRouteCard />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>The daily patrols in Time Machine → Patrol use this route.</Typography>
        </Box>
      )}
      {tab === 'settings' && <SettingsTab />}
      {tab === 'how' && <HowItWorksTab />}
    </Shell>
  )
}
