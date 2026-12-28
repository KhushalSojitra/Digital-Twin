/**
 * Types of site, and what each phase of a site shows (Khushal, 28 Dec). One record for the whole company: changed in one place,
 * read everywhere (new site, site page, tabs, filters, Today).
 */
import { TOKENS } from '../../theme/graphite'
import { getProjects, projectActions, type Phase, type Project } from './projectData'
import { docActions, getDocs, useDocs, type Doc, type PhaseConf, type PhaseTab, type SiteConfig } from './siteData'

/** Tabs a phase can hide. Progress and Walks are always there. */
export const PHASE_TABS: { id: PhaseTab; label: string }[] = [
  { id: 'checks', label: 'Checklists' }, { id: 'contractors', label: 'Contractors' }, { id: 'money', label: 'Bills & proof' }, { id: 'reports', label: 'Handover' }, { id: 'cameras', label: 'Cameras' },
]
/** The page a site opens on, and the tab it needs. */
export const FIRST_PAGES: { id: PhaseConf['first']; label: string; tab?: PhaseTab }[] = [
  { id: 'work', label: 'Progress' }, { id: 'walkthrough', label: 'Walks' }, { id: 'checks', label: 'Checklists', tab: 'checks' }, { id: 'contractors', label: 'Contractors', tab: 'contractors' }, { id: 'bills', label: 'Bills & proof', tab: 'money' }, { id: 'handover', label: 'Handover', tab: 'reports' },
]
/** Fixed cameras are installed once the building stands, so they start with Handover. */
const START: SiteConfig = {
  kind: 'config', id: 'company', siteId: '',
  types: ['Office', 'Hotel', 'Hospital', 'Residential', 'Mall', 'Villa', 'Commercial'],
  phases: [
    { id: 'design', label: 'Design', show: ['contractors'], first: 'work', late: false, stale: false },
    { id: 'construction', label: 'Construction', show: ['checks', 'contractors', 'money', 'reports'], first: 'work', late: true, stale: true },
    { id: 'handover', label: 'Handover', show: ['checks', 'contractors', 'money', 'reports', 'cameras'], first: 'handover', late: true, stale: false },
    { id: 'maintenance', label: 'Operations & maintenance', show: ['contractors', 'reports', 'cameras'], first: 'walkthrough', late: false, stale: false },
  ],
}
export const configOf = (docs: Doc[]) => docs.find((d): d is SiteConfig => d.kind === 'config') ?? START
export const useSiteConfig = () => configOf(useDocs())
/** A phase that was removed meanwhile hides nothing. */
export const phaseOf = (c: SiteConfig, id: Phase): PhaseConf => c.phases.find((x) => x.id === id) ?? { id, label: 'Removed phase', show: PHASE_TABS.map((t) => t.id), first: 'work', late: false, stale: false }
export const usePhase = (p: Pick<Project, 'phase'>) => phaseOf(useSiteConfig(), p.phase)

const COLOR: Record<string, string> = { design: TOKENS.light.textSecondary, construction: TOKENS.light.primary, handover: TOKENS.status.info, maintenance: TOKENS.status.success }
export const phaseColor = (id: Phase) => COLOR[id] ?? TOKENS.data.ahead
/** What choosing a phase does, in one line. */
export function phaseSays(x: PhaseConf) {
  const off = PHASE_TABS.filter((t) => !x.show.includes(t.id)).map((t) => t.label.toLowerCase())
  return [off.length ? `Hides ${off.join(', ')}` : 'Shows everything', x.first !== 'work' && `opens on ${FIRST_PAGES.find((f) => f.id === x.first)?.label}`, x.late && 'warns about late work'].filter(Boolean).join(' · ')
}

const save = (patch: Partial<SiteConfig>) => docActions.put({ ...configOf(getDocs()), ...patch })
const now = () => configOf(getDocs())
const used = (f: (p: Project) => boolean) => getProjects().filter(f)
export const configActions = {
  addType(name: string) { save({ types: [...now().types, name] }) },
  /** Sites of this type follow the new name. */
  renameType(from: string, to: string) { save({ types: now().types.map((t) => (t === from ? to : t)) }); for (const p of used((x) => x.type === from)) projectActions.update(p.id, { type: to }) },
  removeType(name: string) { save({ types: now().types.filter((t) => t !== name) }) },
  addPhase(label: string) { save({ phases: [...now().phases, { id: `ph-${Date.now().toString(36)}`, label, show: PHASE_TABS.filter((t) => t.id !== 'cameras').map((t) => t.id), first: 'work', late: false, stale: false }] }) },
  setPhase(id: Phase, patch: Partial<PhaseConf>) {
    save({ phases: now().phases.map((x) => { if (x.id !== id) return x; const n = { ...x, ...patch }, tab = FIRST_PAGES.find((f) => f.id === n.first)?.tab; return tab && !n.show.includes(tab) ? { ...n, first: 'work' } : n }) })
  },
  movePhase(id: Phase) { const a = [...now().phases], i = a.findIndex((x) => x.id === id); if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; save({ phases: a }) } },
  removePhase(id: Phase) { save({ phases: now().phases.filter((x) => x.id !== id) }) },
}
