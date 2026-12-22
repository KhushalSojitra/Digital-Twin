import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import type { SvgIconComponent } from '@mui/icons-material'
import PublicRoundedIcon from '@mui/icons-material/PublicRounded'
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded'
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'

/** The first page after sign-in (Khushal, 22 Dec 2026). */
export const HOME = '/time-machine-setup'

export interface ModuleDef {
  id: string
  label: string
  path: string
  icon: SvgIconComponent
}

export const MODULES: ModuleDef[] = [
  { id: 'earth', label: 'Earth', path: '/earth', icon: PublicRoundedIcon },
  { id: 'timemachine', label: 'Time Machine', path: '/time-machine', icon: HistoryRoundedIcon },
  { id: 'timemachinesetup', label: 'Time Machine Setup', path: '/time-machine-setup', icon: SettingsSuggestRoundedIcon },
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: DashboardRoundedIcon },
  { id: 'reports', label: 'Reports', path: '/reports', icon: AssessmentRoundedIcon },
  { id: 'alerts', label: 'Alerts', path: '/alerts', icon: WarningAmberRoundedIcon },
  { id: 'administration', label: 'Administration', path: '/administration', icon: AdminPanelSettingsRoundedIcon },
]
