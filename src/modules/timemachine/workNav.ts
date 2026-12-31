import { useSyncExternalStore } from 'react'

export type SiteView = 'work' | 'photos' | 'cameras' | 'checks' | 'contractors' | 'bills' | 'handover'
/** Where the Time Machine screens are sent from anywhere (assistant, timeline, proof): one small store, no router change. */
export interface Nav { tab?: 'progress' | 'walkthrough' | 'proof'; project?: string; /** Page inside the site. */ view?: SiteView; /** A record to open on that page (a bill, a checklist). */ open?: string; walk?: { id: string; /** The walk shown beside it (compare). */ beside?: string; i?: number; yaw?: number; /** Open with the time-lapse running. */ lapse?: boolean; /** Open next to this walk, made on another version of the drawing. */ versus?: string }; /** Came from the project page: Back returns there. */ fromSetup?: boolean; item?: string; claim?: string; /** Counts moves to another place, not opening or closing details on top. */ go: number }
const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
let nav: Nav = {
  go: 0,
  ...(q.get('proof') ? { tab: 'proof' as const, claim: q.get('proof')! } : {}),
  ...(q.get('walk') ? { tab: 'walkthrough' as const, walk: { id: q.get('walk')!, i: Number(q.get('i')) || 0, yaw: q.get('yaw') ? Number(q.get('yaw')) : undefined, beside: q.get('with') ?? undefined } } : {}),
}
const subs = new Set<() => void>()
const put = (next: Nav) => { nav = next; subs.forEach((f) => f()) }
export const useNav = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => nav)
/** Open the details of a work item on top of the current screen. */
export const openItem = (item: string) => put({ ...nav, item })
export const closeItem = () => put({ ...nav, item: undefined })
export const goTo = (next: Omit<Nav, 'go'>) => put({ ...next, go: nav.go + 1 })
