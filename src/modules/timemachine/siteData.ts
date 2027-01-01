/**
 * Everything a site needs besides drawings, walks and work: planned walks, checklists, contractors, bills, the daily report
 * setup, handover papers and installed cameras (Khushal, 23 Dec). One list of small records, shared like the rest.
 */
import { useSyncExternalStore } from 'react'
import { DIRECTORY, type User } from '../../auth/users'
import { allLevels, allPlaces, currentVersion, type Project } from './projectData'
import { HOTEL_FIRMS, HOTEL_ROUND, hotelChecks } from './sampleHotel'
import { addSource, isShared, touched, type Rec } from './shared'
import type { Walk } from './walkData'
import { itemStage, settingsOf, type TradeId, type WorkItem } from './workData'

interface Base { id: string; siteId: string }
/** Who walks which floors on which days. Optional: anyone may walk any time without one. */
export interface WalkPlan extends Base { kind: 'plan'; name: string; /** Empty = every floor with a drawing. */ levels: string[]; /** Username. */ who: string; /** 0 = Sunday. */ days: number[]; from: string; until?: string; /** A check somebody asked for: walk these floors once, by `until`. */ check?: { billId?: string; items: string[]; /** When it was asked, local YYYY-MM-DDTHH:mm. */ at: string; why: string } }
/** Things to tick before (or after) a kind of work on a floor. */
export interface Checklist extends Base { kind: 'list'; name: string; trade: TradeId; when: 'before' | 'after'; items: { id: string; text: string }[] }
export type Answer = 'yes' | 'no' | 'na'
export interface Check extends Base { kind: 'check'; listId: string; levelId: string; answers: Record<string, { a: Answer; note?: string; by: string; at: string }> }
export interface Contractor extends Base { kind: 'contractor'; name: string; person: string; phone: string; email: string }
export type BillState = 'open' | 'pay' | 'hold' | 'reject'
export const BILL_LABEL: Record<BillState, string> = { open: 'Not decided', pay: 'OK to pay', hold: 'On hold', reject: 'Refused' }
export interface Bill extends Base { kind: 'bill'; contractor: string; no: string; date: string; amount: string; /** Share of each work the bill says is done. */ lines: { itemId: string; claimed: number }[]; decision: BillState; note?: string; by?: string; decidedAt?: string; /** What had been seen when it was decided. */ basis?: { itemId: string; seen: number; state: string; last?: string }[] }
export const REPORT_PARTS = ['Work done today', 'Progress and plan', 'Problems and delays', 'Tickets', 'Photos', 'Walks done and missed', 'Checklists'] as const
export interface ReportSetup extends Base { kind: 'report'; on: boolean; parts: string[]; time: string; days: number[]; to: string[]; emails: string; format: 'pdf' | 'xlsx'; photos: number; note: string }
export const PAPER_GROUPS = ['Warranty', 'Manual', 'Test certificate', 'Approval', 'Other'] as const
export interface Paper extends Base { kind: 'paper'; group: (typeof PAPER_GROUPS)[number]; name: string; path?: string; file?: string; size?: number; date: string }
/** A camera installed in the building, at its place on the drawing. */
export interface SiteCamera extends Base { kind: 'cam'; name: string; type: '360' | 'cctv'; levelId: string; drawingId: string; x: number; y: number; heading: number; /** Camera of the live system. */ device?: string }
/** Tabs a phase shows or hides, the page a site opens on, and what Today warns about: late work and checks, floors without a walk. */
export type PhaseTab = 'checks' | 'contractors' | 'money' | 'reports' | 'cameras'
export interface PhaseConf { id: string; label: string; show: PhaseTab[]; first: 'work' | 'walkthrough' | 'checks' | 'contractors' | 'bills' | 'handover'; late: boolean; stale: boolean }
/** Types and phases of all sites; see siteConfig.ts. */
export interface SiteConfig extends Base { kind: 'config'; types: string[]; phases: PhaseConf[] }
export type Doc = SiteConfig | WalkPlan | Checklist | Check | Contractor | Bill | ReportSetup | Paper | SiteCamera

const KEY = 'tm.docs.v1'
const list = (id: string, siteId: string, name: string, trade: TradeId, when: Checklist['when'], texts: string[]): Checklist => ({ kind: 'list', id, siteId, name, trade, when, items: texts.map((text, i) => ({ id: `${id}-${i}`, text })) })
/** Ready-made lists to start from; each site can change them. */
export const STARTERS: { name: string; trade: TradeId; when: Checklist['when']; items: string[] }[] = [
  { name: 'Before plaster', trade: 'plaster', when: 'before', items: ['Electrical pipes and boxes are in the wall', 'Water pipes tested for leaks', 'Photos taken of every wall', 'Door and window sizes checked'] },
  { name: 'Before tiling', trade: 'tiling', when: 'before', items: ['Floor level checked', 'Waterproofing tested in wet rooms', 'Tile type and size approved'] },
  { name: 'Before painting', trade: 'painting', when: 'before', items: ['Plaster is dry', 'Cracks repaired', 'Colour approved'] },
]
/** Lakeview Hotel: contractors, checklists, the weekly round and bills. Invented people; example.com receives no mail. */
function hotelDocs(): Doc[] {
  const siteId = 'p-hotel', people = ['Ramesh Mehta', 'Kavita Joshi', 'Imran Shaikh', 'Suresh Rathore', 'Neha Paliwal', 'Mohan Suthar']
  const bill = (id: string, no: string, trade: TradeId, floors: number[], date: string, rest: Partial<Bill> = {}): Bill => ({ kind: 'bill', id, siteId, contractor: HOTEL_FIRMS[trade], no, date, amount: '', lines: floors.map((n) => ({ itemId: `p-hotel|hA-floor-${n}|${trade}`, claimed: 100 })), decision: 'open', ...rest })
  return [
    ...[...new Set(Object.values(HOTEL_FIRMS))].map((name, i): Contractor => ({ kind: 'contractor', id: `hotel-firm-${i}`, siteId, name, person: people[i], phone: '', email: `${name.split(' ')[0].toLowerCase()}@example.com` })),
    ...STARTERS.map((s, i) => list(`hotel-list-${i}`, siteId, s.name, s.trade, s.when, s.items)),
    ...STARTERS.flatMap((s, i) => hotelChecks(s.trade, s.items.length).map(({ levelId, at, answers }): Check => ({ kind: 'check', id: `chk|hotel-list-${i}|${levelId}`, siteId, listId: `hotel-list-${i}`, levelId, answers: Object.fromEntries(answers.flatMap((a, n) => (a ? [[`hotel-list-${i}-${n}`, { a, ...(a === 'no' ? { note: 'Water still standing in two bathrooms' } : {}), by: 'Site reviewer', at }]] : []))) }))),
    { kind: 'plan', id: 'hotel-plan', siteId, name: 'Weekly round', levels: [], who: 'michael', days: [2], from: HOTEL_ROUND },
    bill('hotel-bill-1', 'BL-0412', 'electrical', [7, 8, 9, 10], '2026-12-24'),
    bill('hotel-bill-2', 'MT-2207', 'tiling', [3, 4, 5], '2026-12-23'),
    // One of each kind of answer: matches, a newer walk to check, one to review, a walk too old, already approved.
    bill('hotel-bill-4', 'MT-2231', 'tiling', [6, 7, 8], '2027-01-01'),
    bill('hotel-bill-5', 'PP-0315', 'plumbing', [10, 11, 12], '2027-01-01'),
    bill('hotel-bill-6', 'AB-0121', 'structure', [11, 12], '2026-12-28'),
    bill('hotel-bill-3', 'AB-0098', 'structure', [9, 10, 11], '2026-12-10', { decision: 'pay', by: 'Site reviewer', decidedAt: '2026-12-14' }),
  ]
}
function seed(): Doc[] {
  return [
    ...STARTERS.map((s, i) => list(`villa-list-${i}`, 'p-villa', s.name, s.trade, s.when, s.items)),
    { kind: 'check', id: 'chk|villa-list-0|villa-g', siteId: 'p-villa', listId: 'villa-list-0', levelId: 'villa-g', answers: Object.fromEntries([0, 1, 2, 3].map((n) => [`villa-list-0-${n}`, { a: 'yes' as const, by: 'Site reviewer', at: '2026-10-18' }])) },
    { kind: 'check', id: 'chk|villa-list-1|villa-g', siteId: 'p-villa', listId: 'villa-list-1', levelId: 'villa-g', answers: { 'villa-list-1-0': { a: 'yes', by: 'Site reviewer', at: '2026-11-17' }, 'villa-list-1-1': { a: 'no', note: 'Bath not tested yet', by: 'Site reviewer', at: '2026-11-17' } } },
    { kind: 'plan', id: 'villa-plan', siteId: 'p-villa', name: 'Weekly walk', levels: [], who: 'general2', days: [6], from: '2026-12-01' },
    { kind: 'cam', id: 'villa-cam-1', siteId: 'p-villa', name: 'Living 360', type: '360', levelId: 'villa-g', drawingId: 'V1', x: 400, y: 170, heading: 90, device: 'construction-360' },
    { kind: 'cam', id: 'villa-cam-2', siteId: 'p-villa', name: 'Corridor CCTV', type: 'cctv', levelId: 'villa-g', drawingId: 'V1', x: 780, y: 340, heading: 270, device: 'construction-cctv-zone' },
    { kind: 'bill', id: 'villa-bill-1', siteId: 'p-villa', contractor: 'Marble & Tile Co.', no: 'MT-118', date: '2026-12-14', amount: '', lines: [{ itemId: 'p-villa|villa-g|tiling', claimed: 100 }], decision: 'open' },
    ...hotelDocs(),
  ]
}
function stored(): Doc[] | null {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (Array.isArray(v)) return v } catch { /* fresh */ }
  return null
}
let state: Doc[] = stored() ?? seed()
const subs = new Set<() => void>()
function emit(next: Doc[]) {
  state = next
  if (!isShared()) try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* full or blocked */ }
  subs.forEach((f) => f())
  touched()
}
const rec = (d: Doc): Rec => ({ id: `doc:${d.id}`, kind: 'doc', site: d.siteId, ref: d })
addSource({
  read: () => state.map(rec),
  toSeed: () => emit(seed()),
  old: () => (stored() ?? []).map(rec),
  write: (incoming) => {
    const by = new Map(incoming.filter((x) => x.kind === 'doc').map((x) => [x.id.slice(4), x.value as Doc | null]))
    if (!by.size) return
    const next = state.flatMap((d) => { if (!by.has(d.id)) return [d]; const v = by.get(d.id)!; by.delete(d.id); return v === null ? [] : [v] })
    emit([...next, ...[...by.values()].filter((v): v is Doc => v !== null)])
  },
})
export const useDocs = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)
export const getDocs = () => state
export function docsOf<K extends Doc['kind']>(all: Doc[], siteId: string, kind: K) { return all.filter((d): d is Extract<Doc, { kind: K }> => d.siteId === siteId && d.kind === kind) }
export const newId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
export const docActions = {
  put(d: Doc) { emit(state.some((x) => x.id === d.id) ? state.map((x) => (x.id === d.id ? d : x)) : [...state, d]) },
  remove(id: string) { emit(state.filter((d) => d.id !== id && !(d.kind === 'check' && d.listId === id))) },
  answer(siteId: string, listId: string, levelId: string, itemId: string, v: { a: Answer; note?: string; by: string } | null) {
    const id = `chk|${listId}|${levelId}`
    const old = state.find((d): d is Check => d.id === id) ?? { kind: 'check' as const, id, siteId, listId, levelId, answers: {} }
    const answers = { ...old.answers }
    if (v) answers[itemId] = { ...v, at: day(new Date()) }; else delete answers[itemId]
    docActions.put({ ...old, answers })
  },
  reset() { emit(seed()) },
}

/* ---------------------------------------------------------------- planned walks */
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export function day(d: Date) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
export interface DueWalk { plan: WalkPlan; date: string; /** Floors nobody walked that day. */ missed: { id: string; name: string }[]; total: number; state: 'done' | 'missed' | 'today' | 'asked' }
export const planLevels = (p: Project, plan: WalkPlan) => allPlaces(p).filter(({ l }) => (plan.levels.length ? plan.levels.includes(l.id) : !!currentVersion(l)))
/** Every planned walk of the last days, and whether somebody (anybody) walked the floor on that day. */
export function dueWalks(p: Project, docs: Doc[], walks: Walk[], back = 14): DueWalk[] {
  const now = day(new Date())
  const level = new Map(allPlaces(p).flatMap(({ l }) => l.versions.map((v) => [v.drawingId, l.id] as const)))
  const walked = new Set(walks.flatMap((w) => { const l = level.get(w.drawingId); return l ? [`${l}|${w.at.slice(0, 10)}`] : [] }))
  // A floor counts as walked for a check when the floor or any of its sections was walked after it was asked.
  const floorOf = new Map(allPlaces(p).flatMap(({ l, floor }) => l.versions.map((v) => [v.drawingId, floor.id] as const)))
  return docsOf(docs, p.id, 'plan').flatMap((plan) => {
    const levels = planLevels(p, plan)
    if (plan.check) {
      const date = plan.until ?? plan.from, at = plan.check.at, all = allPlaces(p).filter(({ l }) => plan.levels.includes(l.id))
      const missed = all.filter(({ l }) => !walks.some((w) => w.at >= at && floorOf.get(w.drawingId) === l.id)).map(({ b, l }) => ({ id: l.id, name: p.buildings.length > 1 ? `${b.name} · ${l.name}` : l.name }))
      const state: DueWalk['state'] = !missed.length ? 'done' : date < now ? 'missed' : date === now ? 'today' : 'asked'
      return date < day(new Date(Date.now() - back * 864e5)) ? [] : [{ plan, date, missed, total: all.length, state }]
    }
    return Array.from({ length: back + 1 }, (_, n) => new Date(Date.now() - n * 864e5)).flatMap((d): DueWalk[] => {
      const date = day(d)
      if (!plan.days.includes(d.getDay()) || date < plan.from || (plan.until && date > plan.until) || !levels.length) return []
      const missed = levels.filter(({ l }) => !walked.has(`${l.id}|${date}`)).map(({ b, l }) => ({ id: l.id, name: p.buildings.length > 1 ? `${b.name} · ${l.name}` : l.name }))
      return [{ plan, date, missed, total: levels.length, state: !missed.length ? 'done' : date === now ? 'today' : 'missed' }]
    })
  }).sort((a, b) => b.date.localeCompare(a.date))
}
export const person = (username: string): User | undefined => DIRECTORY.find((u) => u.username === username)

/* ---------------------------------------------------------------- checklists */
export interface CheckRow { list: Checklist; levelId: string; building: string; level: string; order: number; done: number; bad: number; state: 'ok' | 'open' | 'bad' | 'gap'; /** Points nobody answered, and points answered Not OK. */ wait: string[]; wrong: string[] }
/**
 * One row per checklist and floor. A gap is work seen on a walk although its checklist is not finished: found by comparing the
 * two records. The same comparison will take AI marks once a model is connected.
 */
export function checkRows(p: Project, docs: Doc[], items: WorkItem[]): CheckRow[] {
  const checks = new Map(docsOf(docs, p.id, 'check').map((c) => [c.id, c]))
  const work = new Map(items.filter((i) => i.projectId === p.id).map((i) => [`${i.levelId}|${i.trade}`, i]))
  const levels = allLevels(p)
  return docsOf(docs, p.id, 'list').flatMap((l) => levels.map(({ b, l: lv }, order): CheckRow => {
    const a = checks.get(`chk|${l.id}|${lv.id}`)?.answers ?? {}
    const got = l.items.map((i) => a[i.id]?.a)
    const done = got.filter(Boolean).length, bad = got.filter((x) => x === 'no').length
    const it = work.get(`${lv.id}|${l.trade}`), stage = it ? itemStage(it) : 'none'
    const begun = l.when === 'before' ? stage !== 'none' : stage === 'done'
    const full = done === l.items.length && !bad
    return { list: l, levelId: lv.id, building: b.name, level: lv.name, order, done, bad, state: full ? 'ok' : begun ? 'gap' : bad ? 'bad' : 'open', wait: l.items.filter((i) => !a[i.id]).map((i) => i.text), wrong: l.items.filter((i) => a[i.id]?.a === 'no').map((i) => i.text) }
  }))
}

/* ---------------------------------------------------------------- contractors */
/** "Not OK: … · Not checked: …" */
export const pointsLeft = (r: CheckRow) => [r.wrong.length && `Not OK: ${r.wrong.join(', ')}`, r.wait.length && `Not checked: ${r.wait.join(', ')}`].filter(Boolean).join(' · ')
/** Everyone named on a work of the site or added by hand, with their contact and works. */
export function contractorsOf(p: Project, docs: Doc[], items: WorkItem[]) {
  const by = new Map<string, { name: string; doc?: Contractor; its: WorkItem[] }>()
  const at = (name: string) => { const k = name.trim().toLowerCase(); if (!by.has(k)) by.set(k, { name: name.trim(), its: [] }); return by.get(k)! }
  for (const c of docsOf(docs, p.id, 'contractor')) at(c.name).doc = c
  for (const i of items) if (i.projectId === p.id && i.contractor.trim()) at(i.contractor).its.push(i)
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name))
}
/** AI marks on a work that no person has said yes or no to. Nothing about money is decided before that. */
export const unchecked = (it: WorkItem) => (settingsOf(it.projectId).mode === 'people' ? [] : it.sightings.filter((s) => s.suggested))
