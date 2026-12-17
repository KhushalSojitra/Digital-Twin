import { useState } from 'react'
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import VideoFileOutlinedIcon from '@mui/icons-material/VideoFileOutlined'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import type { ReactElement, ReactNode } from 'react'
import { IconTabs, NeutralChip, PageHeader, type IconTabItem } from '../../components/ui/figma'
import { usePreference } from '../../state/PreferencesContext'
import { WalkSettings, WalkthroughScreen, WalksSetup } from './WalkScreens'

function Shell<T extends string>({ title, icon, kind, tabs, tab, setTab, settings, children }: { title: string; icon: ReactElement; kind: string; tabs: IconTabItem<T>[]; tab: T; setTab: (t: T) => void; settings: 'processing' | 'viewing'; children: ReactNode }) {
  const current = tabs.find((t) => t.value === tab) ?? tabs[0]
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <Box sx={{ height: '100%', overflow: 'auto', px: { xs: 1.5, md: 2.5 }, py: { xs: 1.5, md: 2 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader icon={icon} trail={[title, current.label]} pageIcon={current.icon} />
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <NeutralChip label={kind} />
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
      <IconTabs value={tab} onChange={setTab} items={tabs} />
      {children}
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
      {tab === 'walkthrough' && <WalkthroughScreen />}
    </Shell>
  )
}

/* ---------------------------------------------------------------- Configuration */

type SetupTab = 'walks'
const SETUP_TABS: IconTabItem<SetupTab>[] = [{ value: 'walks', label: 'Walks', icon: <VideoFileOutlinedIcon /> }]
const isSetupTab = (v: SetupTab) => SETUP_TABS.some((t) => t.value === v)

/** Time Machine Setup (moving 360 camera): drawing + video + start point → path task → review → publish. */
export function TimeMachineSetup() {
  const [tab, setTab] = usePreference<SetupTab>('tm.walk.setup.tab2', 'walks', isSetupTab)
  return (
    <Shell title="Time Machine Setup" icon={<SettingsSuggestRoundedIcon />} kind="Configuration" settings="processing" tabs={SETUP_TABS} tab={tab} setTab={setTab}>
      {tab === 'walks' && <WalksSetup />}
    </Shell>
  )
}
