/**
 * Projects layer (21–22 Dec 2026, Sir's call): company → projects → buildings / blocks → levels → drawing versions → walks.
 * Shared through shared.ts, or kept in the browser when there is no connection, like walkData. Walks and drawings stay in walkData; this file says where they belong.
 */
import { useSyncExternalStore } from 'react'
import { levelKind, levelRank } from './levelNames'
import { DIRECTORY } from '../../auth/users'
import { addSource, isShared, myId, touched } from './shared'

export type Phase = 'design' | 'construction' | 'handover' | 'maintenance'
export const PHASES: { id: Phase; label: string }[] = [
  { id: 'design', label: 'Design' },
  { id: 'construction', label: 'Construction' },
  { id: 'handover', label: 'Handover' },
  { id: 'maintenance', label: 'Operations & maintenance' },
]
/** What a phase changes in Time Machine (Khushal, 24 Dec). Nothing is deleted: a hidden tab comes back with the phase. */
export const PHASE_VIEW: Record<Phase, { hide: ('checks' | 'money' | 'reports')[]; says: string }> = {
  design: { hide: ['checks', 'money', 'reports'], says: 'Hides checklists, bills and handover. No warnings about late work' },
  construction: { hide: [], says: 'Shows everything. Warns about late work and floors without a recent walk' },
  handover: { hide: [], says: 'Opens on Handover, to finish what is missing' },
  maintenance: { hide: ['checks', 'money'], says: 'Opens on Walks. Hides checklists and bills. No warnings about late work' },
}
export type ProjectType = 'Office' | 'Hotel' | 'Hospital' | 'Residential' | 'Mall' | 'Villa' | 'Commercial'
export type CompanyRole = 'Lead contractor' | 'Consultant' | 'Subcontractor' | 'Owner' | 'Facility manager'
export type LevelKind = 'foundation' | 'basement' | 'floor' | 'roof' | 'external'

/** What a drawing shows. Walks are placed on the floor plan; the others are kept beside it, each with its own versions. */
export const SHEET_KINDS = ['Floor plan', 'Electrical', 'Plumbing', 'HVAC', 'Fire safety', 'Structure', 'Ceiling', 'Other'] as const
export type SheetKind = (typeof SHEET_KINDS)[number]
/** One drawing version of a level. drawingId points to walkData's drawing (the picture + walks). */
export interface DrawingVersion { drawingId: string; version: number; uploadedAt: string; note?: string; /** Missing = floor plan. */ sheet?: SheetKind }
/** A floor, or a section inside one (a wing, a flat, a room block). Sections sit in the same list and name what they are in. */
export interface Level { id: string; name: string; kind: LevelKind; versions: DrawingVersion[]; /** Id of the floor or section this one is inside. Missing = a floor. */ in?: string }
/** Floor, section, sub-section. */
export const MAX_DEPTH = 3
export const PATH = ' › '
export interface Building { id: string; name: string; outside?: boolean; levels: Level[] }

export type MemberRole = 'Admin' | 'Site setup' | 'Capture operator' | 'Reviewer' | 'Viewer' | 'External'
export const MEMBER_ROLES: { id: MemberRole; can: string }[] = [
  { id: 'Admin', can: 'Everything in this project, including access' },
  { id: 'Site setup', can: 'Buildings, levels, drawings and versions' },
  { id: 'Capture operator', can: 'Upload videos, run processing' },
  { id: 'Reviewer', can: 'Check paths, add known points, publish' },
  { id: 'Viewer', can: 'Walk through, compare, time-lapse' },
  { id: 'External', can: 'Only the areas and dates shared' },
]
export interface Member { id: string; name: string; email: string; org: string; role: MemberRole; scope: string; until?: string }

export interface Project {
  id: string
  name: string
  city: string
  country: string
  type: ProjectType
  /** No longer asked (Khushal, 28 Dec). */
  role?: CompanyRole
  phase: Phase
  start: string
  end: string
  /** Signature picture colours (placeholder for the uploaded signature photo). */
  hue: number
  photo?: string
  buildings: Building[]
  members: Member[]
  /** Drawings uploaded to this project but not yet placed on a level. */
  unassigned: string[]
  archived?: boolean
}

const KEY = 'tm.projects.v1'
const floors = (b: string, from: number, to: number, kind: LevelKind = 'floor'): Level[] =>
  Array.from({ length: to - from + 1 }, (_, i) => {
    const n = from + i
    const name = kind === 'basement' ? `Basement ${-n}` : n === 0 ? 'Ground floor' : `Floor ${n}`
    return { id: `${b}-${kind}-${n}`, name, kind, versions: [] }
  })

function seed(): Project[] {
  return [
    {
      id: 'p-villa', name: 'Villa A', city: 'Vadodara', country: 'India', type: 'Villa', role: 'Lead contractor', phase: 'construction',
      start: '2026-06-01', end: '2027-05-31', hue: 152, unassigned: [],
      buildings: [{ id: 'villa', name: 'Villa A', levels: [
        { id: 'villa-g', name: 'Ground floor', kind: 'floor', versions: [{ drawingId: 'V1', version: 1, uploadedAt: '2026-06-02' }] },
        { id: 'villa-1', name: 'First floor', kind: 'floor', versions: [{ drawingId: 'V2', version: 1, uploadedAt: '2026-06-02' }] },
      ] }],
      members: [
        { id: 'm1', name: 'Khushal Sojitra', email: 'khushal@oomnieye.ai', org: 'OomniEye', role: 'Admin', scope: 'Whole project' },
        { id: 'm2', name: 'Site operator', email: 'operator@example.com', org: 'OomniEye', role: 'Capture operator', scope: 'Whole project' },
        { id: 'm3', name: 'Tiling contractor', email: 'tiles@example.com', org: 'Contractor', role: 'External', scope: 'Villa A · Ground floor', until: '2027-01-31' },
      ],
    },
    {
      id: 'p-jaipur', name: 'Jaipur office', city: 'Jaipur', country: 'India', type: 'Office', role: 'Owner', phase: 'maintenance',
      start: '2026-12-01', end: '2027-12-31', hue: 28, unassigned: [],
      buildings: [{ id: 'jp', name: 'Office', levels: [{ id: 'jp-g', name: 'Ground floor', kind: 'floor', versions: [] }] }],
      members: [{ id: 'm1', name: 'Khushal Sojitra', email: 'khushal@oomnieye.ai', org: 'OomniEye', role: 'Admin', scope: 'Whole project' }],
    },
    {
      id: 'p-hotel', name: 'Lakeview Hotel', city: 'Udaipur', country: 'India', type: 'Hotel', role: 'Lead contractor', phase: 'construction',
      start: '2026-03-01', end: '2027-09-30', hue: 210, unassigned: [],
      buildings: [
        { id: 'hA', name: 'Tower A', levels: [...floors('hA', -2, -1, 'basement'), ...floors('hA', 0, 12)] },
        { id: 'hB', name: 'Tower B', levels: [...floors('hB', -1, -1, 'basement'), ...floors('hB', 0, 8)] },
        { id: 'hS', name: 'Sports complex', outside: true, levels: floors('hS', 0, 0) },
      ],
      members: [{ id: 'm1', name: 'Khushal Sojitra', email: 'khushal@oomnieye.ai', org: 'OomniEye', role: 'Admin', scope: 'Whole project' }],
    },
    {
      id: 'p-hospital', name: 'City Hospital', city: 'Pune', country: 'India', type: 'Hospital', role: 'Consultant', phase: 'design',
      start: '2027-01-15', end: '2029-06-30', hue: 350, unassigned: [],
      buildings: [{ id: 'hosp', name: 'Main block', levels: [...floors('hosp', -1, -1, 'basement'), ...floors('hosp', 0, 6)] }],
      members: [{ id: 'm1', name: 'Khushal Sojitra', email: 'khushal@oomnieye.ai', org: 'OomniEye', role: 'Admin', scope: 'Whole project' }],
    },
    {
      id: 'p-river', name: 'Riverside Residences', city: 'Ahmedabad', country: 'India', type: 'Residential', role: 'Facility manager', phase: 'handover',
      start: '2024-04-01', end: '2026-12-31', hue: 265, unassigned: [],
      buildings: ['Wing A', 'Wing B', 'Wing C', 'Wing D'].map((n, i) => ({ id: `rw${i}`, name: n, levels: floors(`rw${i}`, 0, 14) })),
      members: [{ id: 'm1', name: 'Khushal Sojitra', email: 'khushal@oomnieye.ai', org: 'OomniEye', role: 'Admin', scope: 'Whole project' }],
    },
  ]
}

function saved(): Project[] | null {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (Array.isArray(v)) return v } catch { /* fresh */ }
  return null
}
const load = (): Project[] => saved() ?? seed()
let state: Project[] = load()
const subs = new Set<() => void>()
function emit(next: Project[]) {
  state = next
  if (!isShared()) try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* full or blocked */ }
  subs.forEach((f) => f())
  touched()
}
const rec = (p: Project) => ({ id: `site:${p.id}`, kind: 'site', site: p.id, ref: p })
addSource({
  read: () => state.map(rec),
  toSeed: () => emit(seed()),
  old: () => (saved() ?? []).map(rec),
  write: (list) => {
    const mine = list.filter((x) => x.kind === 'site')
    if (!mine.length) return
    const next = [...state]
    for (const { id, value } of mine) {
      const at = next.findIndex((p) => `site:${p.id}` === id)
      if (value === null) { if (at >= 0) next.splice(at, 1) } else if (at >= 0) next[at] = value as Project; else next.unshift(value as Project)
    }
    emit(next)
  },
})
export const useProjects = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)
export const getProjects = () => state
const uid = (p: string) => `${p}${Math.random().toString(36).slice(2, 8)}`
/** Whoever makes a site can manage it. */
const creator = (): Member => { const u = DIRECTORY.find((x) => x.id === myId()); return { id: 'm1', name: u?.displayName ?? 'You', email: u?.email ?? '', org: '', role: 'Admin', scope: 'Whole project' } }
const today = () => new Date().toISOString().slice(0, 10)
const edit = (id: string, f: (p: Project) => Project) => emit(state.map((p) => (p.id === id ? f(p) : p)))

/* ---------- reading */
export const floorsOf = (b: Building) => b.levels.filter((l) => !l.in)
export const sectionsIn = (b: Building, id: string) => b.levels.filter((l) => l.in === id)
/** The floors. Work, dates and checklists are followed per floor. */
export const allLevels = (p: Project) => p.buildings.flatMap((b) => floorsOf(b).map((l) => ({ b, l })))
export interface Place { b: Building; /** Named with its whole path: "Floor 3 › Wing A › Flat 301". */ l: Level; floor: Level; /** Its own name only. */ own: string; /** 1 = floor. */ depth: number; /** Path below the floor; empty for a floor. */ section: string }
const placesMade = new WeakMap<Project, Place[]>()
/** Every place a drawing can belong to: each floor (lowest first), followed by its sections. */
export function allPlaces(p: Project): Place[] {
  const old = placesMade.get(p)
  if (old) return old
  const out: Place[] = []
  for (const b of p.buildings) {
    const kids = new Map<string, Level[]>()
    for (const l of b.levels) if (l.in) kids.set(l.in, [...(kids.get(l.in) ?? []), l])
    const walk = (l: Level, floor: Level, path: string[]) => {
      out.push({ b, l: path.length ? { ...l, name: [floor.name, ...path].join(PATH) } : l, floor, own: l.name, depth: path.length + 1, section: path.join(PATH) })
      if (path.length < MAX_DEPTH - 1) for (const c of kids.get(l.id) ?? []) walk(c, floor, [...path, c.name])
    }
    for (const f of floorsOf(b)) walk(f, f, [])
  }
  placesMade.set(p, out)
  return out
}
/** The same list as people read a building: top floor first, its sections right under it. */
export const placesDown = (p: Project) => p.buildings.flatMap((b) => { const mine = allPlaces(p).filter((x) => x.b === b); return [...floorsOf(b)].reverse().flatMap((f) => mine.filter((x) => x.floor === f)) })
/** Drawings of a floor and of everything inside it. */
export const drawingsUnder = (p: Project, floorId: string) => new Set(allPlaces(p).filter((x) => x.floor.id === floorId).flatMap((x) => x.l.versions.map((v) => v.drawingId)))
/** The places at the end of the branches under a floor: what a floor with sections is made of. */
export const leafSections = (p: Project, floorId: string) => { const mine = allPlaces(p).filter((x) => x.floor.id === floorId); return mine.filter((x) => x.depth > 1 && !mine.some((y) => y.l.in === x.l.id)).map((x) => x.section) }
export const kindOf = (v: DrawingVersion): SheetKind => v.sheet ?? 'Floor plan'
export const versionsOf = (l: Level, kind: SheetKind = 'Floor plan') => l.versions.filter((v) => kindOf(v) === kind).sort((a, b) => a.version - b.version)
export const sheetKindsOf = (l: Level) => SHEET_KINDS.filter((k) => l.versions.some((v) => kindOf(v) === k))
/** The latest version of the level's floor plan, or of another kind of drawing. */
export const currentVersion = (l: Level, kind: SheetKind = 'Floor plan') => versionsOf(l, kind).reduce<DrawingVersion | undefined>((m, v) => (!m || v.version > m.version ? v : m), undefined)
/** Every drawing id that belongs to the project (all versions + not yet placed). */
export const projectDrawingIds = (p: Project) => [...p.buildings.flatMap((b) => b.levels.flatMap((l) => l.versions.map((v) => v.drawingId))), ...p.unassigned]
/** Where a drawing sits: "Tower A · Floor 3 · v2". */
export function drawingPlace(drawingId: string) {
  for (const p of state) for (const { b, l, floor, section } of allPlaces(p)) {
    const v = l.versions.find((x) => x.drawingId === drawingId)
    if (v) return { project: p, building: b, level: l, floor, section, version: v, label: `${p.buildings.length > 1 ? `${b.name} · ` : ''}${l.name} · ${v.sheet ? `${v.sheet} ` : ''}v${v.version}` }
  }
  return null
}
export const projectOfDrawing = (drawingId: string) => state.find((p) => projectDrawingIds(p).includes(drawingId))

/* ---------- changes */
export const projectActions = {
  create(p: Omit<Project, 'id' | 'buildings' | 'members' | 'unassigned' | 'hue'> & { buildings?: Building[] }) {
    const id = uid('p-')
    emit([{ ...p, id, hue: Math.floor(Math.random() * 360), buildings: p.buildings ?? [{ id: uid('b'), name: 'Main building', levels: [] }], members: [creator()], unassigned: [] }, ...state])
    return id
  },
  update(id: string, patch: Partial<Project>) { edit(id, (p) => ({ ...p, ...patch })) },
  archive(id: string, archived: boolean) { edit(id, (p) => ({ ...p, archived })) },
  addBuilding(id: string, name: string, levelNames: string[], outside = false) {
    const bid = uid('b')
    edit(id, (p) => ({ ...p, buildings: [...p.buildings, { id: bid, name, outside, levels: levelNames.map((n) => ({ id: uid('l'), name: n, kind: levelKind(n), versions: [] })) }] }))
    return bid
  },
  /** Add a level at its height in the building ("Floor 3" goes above "Floor 2"); a name that says nothing goes on top. */
  addLevel(id: string, buildingId: string, name: string) { return projectActions.addLevels(id, buildingId, [name])[0] },
  /** Several at once, saved in one go. */
  addLevels(id: string, buildingId: string, names: string[]) {
    const fresh = names.map((name): Level => ({ id: uid('l'), name, kind: levelKind(name), versions: [] }))
    edit(id, (p) => ({ ...p, buildings: p.buildings.map((b) => (b.id !== buildingId ? b : { ...b, levels: fresh.reduce((all, level) => {
      const at = levelRank(level.name)
      const i = at === undefined ? -1 : all.findIndex((l) => !l.in && (levelRank(l.name) ?? -Infinity) > at)
      return i < 0 ? [...all, level] : [...all.slice(0, i), level, ...all.slice(i)]
    }, b.levels) })) }))
    return fresh.map((l) => l.id)
  },
  /** Divide a floor, or a section, into parts. Names already there are left out. */
  addSections(id: string, buildingId: string, parentId: string, names: string[]) {
    edit(id, (p) => ({ ...p, buildings: p.buildings.map((b) => {
      if (b.id !== buildingId) return b
      const kind = b.levels.find((l) => l.id === parentId)?.kind ?? 'floor'
      const have = new Set(sectionsIn(b, parentId).map((l) => l.name.toLowerCase()))
      const fresh = names.map((n) => n.trim()).filter((n) => { const k = n.toLowerCase(); if (!n || have.has(k)) return false; have.add(k); return true })
      return { ...b, levels: [...b.levels, ...fresh.map((name): Level => ({ id: uid('l'), name, kind, versions: [], in: parentId }))] }
    }) }))
  },
  /** Give other floors the same sections and sub-sections (without drawings). Theirs are kept. */
  copySections(id: string, fromId: string, toIds: string[]) {
    edit(id, (p) => {
      const from = p.buildings.find((b) => b.levels.some((l) => l.id === fromId))
      if (!from) return p
      return { ...p, buildings: p.buildings.map((b) => {
        const levels = [...b.levels]
        // Numbers that start with the floor follow it: "Flat 1201" of floor 12 is "Flat 1101" on floor 11.
        const n0 = levelRank(from.levels.find((l) => l.id === fromId)!.name)
        const renumber = (name: string, n1?: number) => (n0 && n1 !== undefined && n0 >= 1 && n1 >= 0 && Number.isInteger(n1) && n1 < 900 ? name.replace(new RegExp(`(?<!\\d)${n0}(?=\\d{2}(?!\\d))`, 'g'), String(n1)) : name)
        const copy = (source: string, target: Level, n1?: number) => {
          for (const s of sectionsIn(from, source)) {
            const name = renumber(s.name, n1)
            let t = levels.find((l) => l.in === target.id && l.name.toLowerCase() === name.toLowerCase())
            if (!t) { t = { id: uid('l'), name, kind: target.kind, versions: [], in: target.id }; levels.push(t) }
            copy(s.id, t, n1)
          }
        }
        for (const l of b.levels) if (toIds.includes(l.id) && l.id !== fromId) copy(fromId, l, levelRank(l.name))
        return { ...b, levels }
      }) }
    })
  },
  /** Put a drawing on a level as its next version (removes it from "not placed"). */
  addVersion(id: string, levelId: string, drawingId: string, sheet: SheetKind = 'Floor plan') {
    edit(id, (p) => ({
      ...p,
      unassigned: p.unassigned.filter((d) => d !== drawingId),
      buildings: p.buildings.map((b) => ({ ...b, levels: b.levels.map((l) => (l.id !== levelId ? l : { ...l, versions: [...l.versions.filter((v) => v.drawingId !== drawingId), { drawingId, version: (currentVersion(l, sheet)?.version ?? 0) + 1, uploadedAt: today(), sheet: sheet === 'Floor plan' ? undefined : sheet }] })) })),
    }))
  },
  /** A drawing uploaded inside the project, not placed yet. */
  addUnassigned(id: string, drawingId: string) { edit(id, (p) => ({ ...p, unassigned: [...new Set([...p.unassigned, drawingId])] })) },
  removeUnassigned(id: string, drawingId: string) { edit(id, (p) => ({ ...p, unassigned: p.unassigned.filter((d) => d !== drawingId) })) },
  withdrawVersion(id: string, levelId: string, drawingId: string) {
    edit(id, (p) => ({ ...p, unassigned: [...p.unassigned, drawingId], buildings: p.buildings.map((b) => ({ ...b, levels: b.levels.map((l) => (l.id !== levelId ? l : { ...l, versions: l.versions.filter((v) => v.drawingId !== drawingId) })) })) }))
  },
  setOutside(id: string, buildingId: string, outside: boolean) { edit(id, (p) => ({ ...p, buildings: p.buildings.map((b) => (b.id === buildingId ? { ...b, outside } : b)) })) },
  renameBuilding(id: string, buildingId: string, name: string) { edit(id, (p) => ({ ...p, buildings: p.buildings.map((b) => (b.id === buildingId ? { ...b, name } : b)) })) },
  /** Delete a building: its drawings move to "not placed" (walks are kept). */
  deleteBuilding(id: string, buildingId: string) {
    edit(id, (p) => {
      const b = p.buildings.find((x) => x.id === buildingId)
      const freed = b ? b.levels.flatMap((l) => l.versions.map((v) => v.drawingId)) : []
      return { ...p, unassigned: [...new Set([...p.unassigned, ...freed])], buildings: p.buildings.filter((x) => x.id !== buildingId) }
    })
  },
  renameLevel(id: string, levelId: string, name: string) { edit(id, (p) => ({ ...p, buildings: p.buildings.map((b) => ({ ...b, levels: b.levels.map((l) => (l.id === levelId ? { ...l, name } : l)) })) })) },
  deleteLevel(id: string, levelId: string) {
    edit(id, (p) => {
      const gone = new Set([levelId])
      for (let k = 1; k < MAX_DEPTH; k++) for (const b of p.buildings) for (const l of b.levels) if (l.in && gone.has(l.in)) gone.add(l.id)
      const freed = p.buildings.flatMap((b) => b.levels.filter((l) => gone.has(l.id)).flatMap((l) => l.versions.map((v) => v.drawingId)))
      return { ...p, unassigned: [...new Set([...p.unassigned, ...freed])], buildings: p.buildings.map((b) => ({ ...b, levels: b.levels.filter((l) => !gone.has(l.id)) })) }
    })
  },
  remove(id: string) { emit(state.filter((p) => p.id !== id)) },
  addMember(id: string, m: Omit<Member, 'id'>) { edit(id, (p) => ({ ...p, members: [...p.members, { ...m, id: uid('m') }] })) },
  removeMember(id: string, memberId: string) { edit(id, (p) => ({ ...p, members: p.members.filter((m) => m.id !== memberId) })) },
  reset() { emit(seed()) },
}
