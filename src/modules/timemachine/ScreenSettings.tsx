import type { ReactNode } from 'react'
import { Stack, Typography } from '@mui/material'
import { WhoDecides } from './ProgressSettings'
import type { Project } from './projectData'
import { SiteKinds } from './SetupSheets'
import type { PTab } from './setupLink'
import { SettingRow, WalkSettings, type SettingDef } from './WalkScreens'
import type { SiteView } from './workNav'

/**
 * Rule (Khushal, 24 Dec): the gear always holds the settings of the screen it is on. A Time Machine screen shows how that screen
 * works; a Setup screen shows how that part is set up. A screen with nothing to set has no gear.
 */
const row = (d: Omit<SettingDef, 'live'>): ReactNode => <SettingRow d={{ ...d, live: true }} />
const stale = row({ key: 'site.staleDays', label: 'Warn when there is no walk for', info: 'Sites and floors that nobody walked for longer than this are pointed out, in the phases that warn about floors not walked.', min: 3, max: 60, step: 1, def: 14, unit: 'days' })
export interface ScreenSet { title: string; body: ReactNode; wide?: boolean }

export function monitoringSettings(page: 'sites' | 'today' | SiteView | 'walkthrough' | 'proof', p?: Project, inside = false): ScreenSet | undefined {
  if (page === 'sites') return { title: 'Sites: settings', body: stale }
  if (page === 'today') return { title: 'Today: settings', body: stale }
  if (page === 'work' || page === 'photos') return p && { title: 'Progress: settings', body: <WhoDecides p={p} /> }
  if (page === 'walkthrough') return { title: 'Walks: settings', body: inside ? <WalkSettings group="viewing" /> : row({ key: 'plan.backDays', label: 'Show missed walks of the last', info: 'How far back a planned walk that nobody made stays in the list.', min: 7, max: 180, step: 1, def: 30, unit: 'days' }) }
  if (page === 'bills' || page === 'proof') return { title: 'Bills and proof: settings', body: row({ key: 'bill.oldDays', label: 'Ask for a new check when the last walk is older than', info: 'A bill can claim more than was seen because the work went on after the last walk. When that walk is older than this, the bill is shown as "not sure yet" instead of "more than seen".', min: 1, max: 60, step: 1, def: 7, unit: 'days' }) }
  if (page === 'cameras') return { title: 'Cameras: settings', body: row({ key: 'cam.nearM', label: 'Last walk: how close to the camera', info: 'A walk is shown beside a camera only when it passed this close. Further away it shows another place.', min: 1, max: 8, step: 0.5, def: 3, unit: 'm' }) }
  return undefined
}
export function setupSettings(page: 'sites' | PTab): ScreenSet | undefined {
  if (page === 'sites') return { title: 'Sites: settings', body: <Stack spacing={3}><SiteKinds />{stale}</Stack>, wide: true }
  if (page === 'overview') return { title: 'Floor plans: settings', body: stale }
  if (page === 'walks') return { title: 'Walks: settings', body: <Stack spacing={1}><Typography variant="body2" color="textSecondary">How a new walk is processed. Walks already processed do not change.</Typography><WalkSettings group="processing" /></Stack> }
  // The work list and the checklists have their gear in the toolbar.
  return undefined
}
