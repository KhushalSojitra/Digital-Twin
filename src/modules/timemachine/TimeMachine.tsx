import { Box, Stack } from '@mui/material'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import ThreeSixtyRoundedIcon from '@mui/icons-material/ThreeSixtyRounded'
import RouteRoundedIcon from '@mui/icons-material/RouteRounded'
import BookmarksOutlinedIcon from '@mui/icons-material/BookmarksOutlined'
import MovieFilterOutlinedIcon from '@mui/icons-material/MovieFilterOutlined'
import HistoryEduOutlinedIcon from '@mui/icons-material/HistoryEduOutlined'
import CompareRoundedIcon from '@mui/icons-material/CompareRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import type { ReactElement, ReactNode } from 'react'
import { IconTabs, NeutralChip, PageHeader, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { SettingsTab } from './FixedSettingsTabs'
import { HowItWorksTab } from './FixedModule'
import { HighlightsSetup, PatrolSetup, SiteSetup, TourSetup } from './SetupScreens'
import { CompareScreen, HighlightsScreen, HistoryScreen, PatrolPlayScreen, SiteViewScreen, TourPlayScreen } from './MonitorScreens'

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

type ViewTab = 'site' | 'compare' | 'highlights' | 'patrol' | 'tour' | 'history'
const VIEW_TABS: IconTabItem<ViewTab>[] = [
  { value: 'site', label: '360 View', icon: <ThreeSixtyRoundedIcon /> },
  { value: 'compare', label: 'Compare', icon: <CompareRoundedIcon /> },
  { value: 'highlights', label: 'Highlights', icon: <MovieFilterOutlinedIcon /> },
  { value: 'patrol', label: 'Patrol', icon: <BookmarksOutlinedIcon /> },
  { value: 'tour', label: 'Tour', icon: <RouteRoundedIcon /> },
  { value: 'history', label: 'History', icon: <HistoryEduOutlinedIcon /> },
]
const isViewTab = (v: ViewTab) => VIEW_TABS.some((t) => t.value === v)

/** Time Machine (monitoring): watch recordings. Nothing here changes the setup. */
export default function TimeMachine() {
  const [tab, setTab] = usePreference<ViewTab>('tm.view.tab2', 'site', isViewTab)
  return (
    <Shell title="Time Machine" icon={<HistoryRoundedIcon />} kind="Monitoring" tabs={VIEW_TABS} tab={tab} setTab={setTab}>
      {tab === 'site' && <SiteViewScreen />}
      {tab === 'compare' && <CompareScreen />}
      {tab === 'highlights' && <HighlightsScreen />}
      {tab === 'patrol' && <PatrolPlayScreen />}
      {tab === 'tour' && <TourPlayScreen />}
      {tab === 'history' && <HistoryScreen />}
    </Shell>
  )
}

/* ---------------------------------------------------------------- Configuration (admin) */

type SetupTab = 'cameras' | 'patrols' | 'tours' | 'highlights' | 'settings' | 'how'
const SETUP_TABS: IconTabItem<SetupTab>[] = [
  { value: 'cameras', label: 'Site & Cameras', icon: <VideocamOutlinedIcon /> },
  { value: 'patrols', label: 'Patrols', icon: <BookmarksOutlinedIcon /> },
  { value: 'tours', label: 'Tours', icon: <RouteRoundedIcon /> },
  { value: 'highlights', label: 'Highlights', icon: <MovieFilterOutlinedIcon /> },
  { value: 'settings', label: 'Settings', icon: <SettingsOutlinedIcon /> },
  { value: 'how', label: 'How it works', icon: <AccountTreeOutlinedIcon /> },
]
const isSetupTab = (v: SetupTab) => SETUP_TABS.some((t) => t.value === v)

/** Time Machine Setup (configuration): cameras, patrols (one camera), tours (several cameras), highlights. */
export function TimeMachineSetup() {
  const [tab, setTab] = usePreference<SetupTab>('tm.setup.tab2', 'cameras', isSetupTab)
  return (
    <Shell title="Time Machine Setup" icon={<SettingsSuggestRoundedIcon />} kind="Configuration" tabs={SETUP_TABS} tab={tab} setTab={setTab}>
      {tab === 'cameras' && <SiteSetup />}
      {tab === 'patrols' && <PatrolSetup />}
      {tab === 'tours' && <TourSetup />}
      {tab === 'highlights' && <HighlightsSetup />}
      {tab === 'settings' && <SettingsTab />}
      {tab === 'how' && <HowItWorksTab />}
    </Shell>
  )
}
