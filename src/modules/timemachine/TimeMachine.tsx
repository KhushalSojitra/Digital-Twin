import { Box } from '@mui/material'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import TuneRoundedIcon from '@mui/icons-material/TuneRounded'
import FiberManualRecordOutlinedIcon from '@mui/icons-material/FiberManualRecordOutlined'
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import ReplayCircleFilledOutlinedIcon from '@mui/icons-material/ReplayCircleFilledOutlined'
import TimelapseRoundedIcon from '@mui/icons-material/TimelapseRounded'
import CompareRoundedIcon from '@mui/icons-material/CompareRounded'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import { IconTabs, PageHeader, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { DrawingsTab, RecordingTab, SessionsTab, SetupTab, type TmTab } from './SetupTabs'
import { CompareTab, PatrolTab, TimeLapseTab, WalkTab } from './ViewerTabs'
import { FixedTab, SettingsTab } from './FixedSettingsTabs'

const TABS: IconTabItem<TmTab>[] = [
  { value: 'drawings', label: 'My Drawings', icon: <FolderOutlinedIcon /> },
  { value: 'setup', label: 'Capture Setup', icon: <TuneRoundedIcon /> },
  { value: 'recording', label: 'Recording', icon: <FiberManualRecordOutlinedIcon /> },
  { value: 'sessions', label: 'Sessions', icon: <EventNoteOutlinedIcon /> },
  { value: 'walk', label: 'Walk-through', icon: <DirectionsWalkRoundedIcon /> },
  { value: 'patrols', label: 'Patrols', icon: <ReplayCircleFilledOutlinedIcon /> },
  { value: 'timelapse', label: 'Time Lapse', icon: <TimelapseRoundedIcon /> },
  { value: 'compare', label: 'Compare', icon: <CompareRoundedIcon /> },
  { value: 'fixed', label: 'Fixed Cameras', icon: <VideocamOutlinedIcon /> },
  { value: 'settings', label: 'Settings', icon: <SettingsOutlinedIcon /> },
]

const isTab = (v: TmTab) => TABS.some((t) => t.value === v)

/** My Site Time Machine — one place for fixed-camera, tripod-pin and helmet-walk captures over time. */
export default function TimeMachine() {
  // The user's last tab is remembered (49a).
  const [tab, setTab] = usePreference<TmTab>('tm.tab', 'drawings', isTab)
  const current = TABS.find((t) => t.value === tab) ?? TABS[0]
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 1.5, md: 2.5 }, py: { xs: 1.5, md: 2 } }}>
      <PageHeader icon={<HistoryRoundedIcon />} trail={['Time Machine', current.label]} pageIcon={current.icon} />
      <IconTabs value={tab} onChange={setTab} items={TABS} />
      {tab === 'drawings' && <DrawingsTab onOpen={setTab} />}
      {tab === 'setup' && <SetupTab />}
      {tab === 'recording' && <RecordingTab />}
      {tab === 'sessions' && <SessionsTab onOpen={setTab} />}
      {tab === 'walk' && <WalkTab onOpen={setTab} />}
      {tab === 'patrols' && <PatrolTab />}
      {tab === 'timelapse' && <TimeLapseTab />}
      {tab === 'compare' && <CompareTab />}
      {tab === 'fixed' && <FixedTab />}
      {tab === 'settings' && <SettingsTab />}
    </Box>
  )
}
