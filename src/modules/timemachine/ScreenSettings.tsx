import type { ReactNode } from 'react'
import { Stack, Typography } from '@mui/material'
import { KindsOfWork, WhoDecides } from './ProgressSettings'
import type { Project } from './projectData'
import type { PTab } from './setupLink'
import { SettingRow, WalkSettings, type SettingDef } from './WalkScreens'
import type { SiteView } from './workNav'

/**
 * Rule (Khushal, 24 Dec): the gear always holds the settings of the screen it is on. A Time Machine screen shows how that screen
 * works; a Setup screen shows how that part is set up. A screen with nothing to set has no gear.
 */
const row = (d: Omit<SettingDef, 'live'>): ReactNode => <SettingRow d={{ ...d, live: true }} />
const stale = row({ key: 'site.staleDays', label: 'Warn when there is no walk for', info: 'Sites and floors that nobody walked for longer than this are pointed out. For sites under construction.', min: 3, max: 60, step: 1, def: 14, unit: 'days' })
export interface ScreenSet { title: string; body: ReactNode }

export function monitoringSettings(page: 'sites' | 'today' | SiteView | 'walkthrough' | 'proof', p?: Project): ScreenSet | undefined {
  if (page === 'sites') return { title: 'Sites: settings', body: stale }
  if (page === 'today') return { title: 'Today: settings', body: stale }
  if (page === 'work' || page === 'photos') return p && { title: 'Progress: settings', body: <WhoDecides p={p} /> }
  if (page === 'walkthrough') return { title: 'Walkthrough: settings', body: <WalkSettings group="viewing" /> }
  if (page === 'plan') return { title: 'Planned walks: settings', body: row({ key: 'plan.backDays', label: 'Show planned walks of the last', info: 'How far back done and missed walks are listed.', min: 7, max: 180, step: 1, def: 30, unit: 'days' }) }
  if (page === 'cameras') return { title: 'Cameras: settings', body: row({ key: 'cam.nearM', label: 'Last walk: how close to the camera', info: 'A walk is shown beside a camera only when it passed this close. Further away it shows another place.', min: 1, max: 8, step: 0.5, def: 3, unit: 'm' }) }
  return undefined
}
export function setupSettings(page: 'sites' | PTab, p?: Project): ScreenSet | undefined {
  if (page === 'sites' || page === 'overview') return { title: page === 'sites' ? 'Sites: settings' : 'Floor plans: settings', body: stale }
  if (page === 'walks') return { title: 'Walks: settings', body: <Stack spacing={1}><Typography variant="body2" color="textSecondary">How a new walk is processed. Walks already processed do not change.</Typography><WalkSettings group="processing" /></Stack> }
  if (page === 'dates' || page === 'lists') return p && { title: 'Work: settings', body: <KindsOfWork p={p} /> }
  return undefined
}
