import { Box } from '@mui/material'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import ViewTimelineOutlinedIcon from '@mui/icons-material/ViewTimelineOutlined'
import ReplayCircleFilledOutlinedIcon from '@mui/icons-material/ReplayCircleFilledOutlined'
import TimelapseRoundedIcon from '@mui/icons-material/TimelapseRounded'
import CompareRoundedIcon from '@mui/icons-material/CompareRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import { IconTabs, PageHeader, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { SettingsTab } from './FixedSettingsTabs'
import { CamerasTab, FixedCompareTab, FixedPatrolTab, FixedTimeLapseTab, HowItWorksTab, TimelineTab } from './FixedModule'

type Tab = 'how' | 'cameras' | 'timeline' | 'timelapse' | 'compare' | 'patrol' | 'settings'

const TABS: IconTabItem<Tab>[] = [
  { value: 'how', label: 'How it works', icon: <AccountTreeOutlinedIcon /> },
  { value: 'cameras', label: 'Cameras & Recording', icon: <VideocamOutlinedIcon /> },
  { value: 'timeline', label: 'Site View', icon: <ViewTimelineOutlinedIcon /> },
  { value: 'timelapse', label: 'Time Lapse', icon: <TimelapseRoundedIcon /> },
  { value: 'compare', label: 'Compare', icon: <CompareRoundedIcon /> },
  { value: 'patrol', label: 'Patrol', icon: <ReplayCircleFilledOutlinedIcon /> },
  { value: 'settings', label: 'Settings', icon: <SettingsOutlinedIcon /> },
]

const isTab = (v: Tab) => TABS.some((t) => t.value === v)

/** Site Time Machine for fixed-position 360 cameras. Mobile-camera inspection is designed separately (CEO, 8 Dec). */
export default function TimeMachine() {
  // The user's last tab is remembered (49a).
  const [tab, setTab] = usePreference<Tab>('tm.tab.fixed', 'how', isTab)
  const current = TABS.find((t) => t.value === tab) ?? TABS[0]
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 1.5, md: 2.5 }, py: { xs: 1.5, md: 2 } }}>
      <PageHeader icon={<HistoryRoundedIcon />} trail={['Time Machine', current.label]} pageIcon={current.icon} />
      <IconTabs value={tab} onChange={setTab} items={TABS} />
      {tab === 'how' && <HowItWorksTab />}
      {tab === 'cameras' && <CamerasTab />}
      {tab === 'timeline' && <TimelineTab />}
      {tab === 'timelapse' && <FixedTimeLapseTab />}
      {tab === 'compare' && <FixedCompareTab />}
      {tab === 'patrol' && <FixedPatrolTab />}
      {tab === 'settings' && <SettingsTab />}
    </Box>
  )
}
