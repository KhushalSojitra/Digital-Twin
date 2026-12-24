import { useNavigate } from 'react-router-dom'
import { Button } from '@mui/material'
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded'
import { usePreference } from '../../state/PreferencesContext'
import { useMe } from './pageParts'

/**
 * Rule (Khushal, 24 Dec): Time Machine is for watching a site and getting its data. Everything that is set up once
 * (floors, dates, checklists, planned walks, cameras, contractors, reports, settings) is in Time Machine Setup.
 */
export type PTab = 'overview' | 'walks' | 'plan' | 'dates' | 'lists' | 'progress' | 'cameras' | 'contractors' | 'report' | 'papers' | 'team'
export const PTABS: PTab[] = ['overview', 'walks', 'plan', 'dates', 'lists', 'progress', 'cameras', 'contractors', 'report', 'papers', 'team']

/** Opens a page of a site in Time Machine Setup. */
export function useOpenSetup() {
  const [, setSite] = usePreference<string>('tm.project.open', '', (v) => typeof v === 'string')
  const [, setTab] = usePreference<PTab>('tm.project.tab', 'overview', (v) => PTABS.includes(v))
  const navigate = useNavigate()
  return (site: string, page: PTab) => { setSite(site); setTab(page); navigate('/time-machine-setup') }
}
export function SetupButton({ site, page, label, main }: { site: string; page: PTab; label: string; main?: boolean }) {
  const open = useOpenSetup()
  const { canEdit } = useMe()
  return canEdit ? <Button variant={main ? 'contained' : 'text'} size={main ? 'medium' : 'small'} startIcon={<SettingsSuggestRoundedIcon />} onClick={() => open(site, page)}>{label}</Button> : null
}
