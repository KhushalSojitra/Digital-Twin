import { Box, Stack } from '@mui/material'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import VideoFileOutlinedIcon from '@mui/icons-material/VideoFileOutlined'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import type { ReactElement, ReactNode } from 'react'
import { IconTabs, NeutralChip, PageHeader, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { WalkCompareScreen, WalkSettings, WalkthroughScreen, WalksSetup } from './WalkScreens'
import CompareRoundedIcon from '@mui/icons-material/CompareRounded'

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

type ViewTab = 'walkthrough' | 'compare'
const VIEW_TABS: IconTabItem<ViewTab>[] = [
  { value: 'walkthrough', label: 'Walkthrough', icon: <DirectionsWalkRoundedIcon /> },
  { value: 'compare', label: 'Compare', icon: <CompareRoundedIcon /> },
]
const isViewTab = (v: ViewTab) => VIEW_TABS.some((t) => t.value === v)

/** Time Machine (monitoring): walk through published site walks, Street View style. */
export default function TimeMachine() {
  const [tab, setTab] = usePreference<ViewTab>('tm.walk.view.tab', 'walkthrough', isViewTab)
  return (
    <Shell title="Time Machine" icon={<HistoryRoundedIcon />} kind="Monitoring" tabs={VIEW_TABS} tab={tab} setTab={setTab}>
      {tab === 'walkthrough' && <WalkthroughScreen />}
      {tab === 'compare' && <WalkCompareScreen />}
    </Shell>
  )
}

/* ---------------------------------------------------------------- Configuration */

type SetupTab = 'walks' | 'settings'
const SETUP_TABS: IconTabItem<SetupTab>[] = [
  { value: 'walks', label: 'Walks', icon: <VideoFileOutlinedIcon /> },
  { value: 'settings', label: 'Settings', icon: <SettingsOutlinedIcon /> },
]
const isSetupTab = (v: SetupTab) => SETUP_TABS.some((t) => t.value === v)

/** Time Machine Setup (moving 360 camera): drawing + video + start point → path task → review → publish. */
export function TimeMachineSetup() {
  const [tab, setTab] = usePreference<SetupTab>('tm.walk.setup.tab', 'walks', isSetupTab)
  return (
    <Shell title="Time Machine Setup" icon={<SettingsSuggestRoundedIcon />} kind="Configuration" tabs={SETUP_TABS} tab={tab} setTab={setTab}>
      {tab === 'walks' && <WalksSetup />}
      {tab === 'settings' && <WalkSettings />}
    </Shell>
  )
}
