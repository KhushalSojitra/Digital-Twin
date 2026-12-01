import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../../supabaseClient'
import { getDbToken } from '../../../dbToken'
import type { ColumnState, FilterNode, ReportConfig, SortLevel } from './reportEngine'

/**
 * Saved views, audit history and scheduled reports are read and written straight from the browser with the
 * signed-in user's DB token (RLS scopes them to that user), so none of this costs a server (Vercel) call.
 */

export interface ReportView {
  id: string
  owner: string
  name: string
  description: string
  config: ReportConfig
  sharedDefault: boolean
}

const viewFromRow = (r: Record<string, unknown>): ReportView => ({
  id: String(r.id),
  owner: String(r.owner),
  name: String(r.name),
  description: String(r.description ?? ''),
  config: r.config as ReportConfig,
  sharedDefault: Boolean(r.shared_default),
})

async function ready() {
  const token = await getDbToken()
  if (!token) throw new Error('Database access could not be authorised. Sign in again.')
}

export function useReportViews(enabled: boolean, me: string | null, defaultConfig: ReportConfig) {
  const [views, setViews] = useState<ReportView[]>([])
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    if (!me) return
    await ready()
    const { data, error } = await supabase
      .from('ticket_report_views')
      .select('*')
      .or(`owner.eq.${me},shared_default.eq.true`)
      .order('created_at', { ascending: true })
    if (error) throw new Error(error.message)
    let list = (data ?? []).map((r) => viewFromRow(r as Record<string, unknown>))
    if (!list.some((v) => v.owner === me)) {
      // Everyone starts with a personal "Default View".
      const { data: seeded, error: seedError } = await supabase
        .from('ticket_report_views')
        .insert({ owner: me, name: 'Default View', description: '', config: defaultConfig })
        .select('*')
        .single()
      if (!seedError && seeded) list = [viewFromRow(seeded as Record<string, unknown>), ...list]
    }
    setViews(list)
    setLoaded(true)
    // defaultConfig is a constant built once by the caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me])

  useEffect(() => {
    if (enabled && me) void reload().catch(() => setLoaded(true))
  }, [enabled, me, reload])

  const create = useCallback(
    async (name: string, description: string, config: ReportConfig) => {
      await ready()
      const { data, error } = await supabase.from('ticket_report_views').insert({ owner: me, name, description, config }).select('*').single()
      if (error) throw new Error(error.message)
      const view = viewFromRow(data as Record<string, unknown>)
      setViews((list) => [...list, view])
      return view
    },
    [me],
  )

  const update = useCallback(async (id: string, patch: { name?: string; description?: string; config?: ReportConfig }) => {
    await ready()
    const { data, error } = await supabase.from('ticket_report_views').update(patch).eq('id', id).select('*').single()
    if (error) throw new Error(error.message)
    const view = viewFromRow(data as Record<string, unknown>)
    setViews((list) => list.map((v) => (v.id === id ? view : v)))
    return view
  }, [])

  const remove = useCallback(async (id: string) => {
    await ready()
    const { error } = await supabase.from('ticket_report_views').delete().eq('id', id)
    if (error) throw new Error(error.message)
    setViews((list) => list.filter((v) => v.id !== id))
  }, [])

  const setShared = useCallback(
    async (id: string, on: boolean) => {
      await ready()
      const { error } = await supabase.rpc('set_report_view_shared_default', { p_id: id, p_on: on })
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  /** A view opened from a copied link (it may belong to someone else). */
  const fetchOne = useCallback(async (id: string) => {
    await ready()
    const { data } = await supabase.from('ticket_report_views').select('*').eq('id', id).maybeSingle()
    return data ? viewFromRow(data as Record<string, unknown>) : null
  }, [])

  return { views, loaded, reload, create, update, remove, setShared, fetchOne }
}

// ------------------------------------------------------------------ audit history

export type AuditCategory = 'filters' | 'sorting' | 'grouping' | 'columns' | 'views' | 'export' | 'schedules'

export const AUDIT_EVENTS: Record<AuditCategory, string[]> = {
  filters: ['Filter Added', 'Filter Removed', 'Filter Updated', 'All Filters Cleared'],
  sorting: ['Sort Added', 'Sort Removed', 'Sort Updated', 'Sorting Cleared'],
  grouping: ['Group Added', 'Group Removed', 'Group Updated', 'Grouping Cleared'],
  columns: ['Column Shown', 'Column Hidden', 'Column Resized', 'Columns Reordered'],
  views: ['Switched View', 'View Created', 'View Updated', 'View Deleted', 'View Cloned', 'Default Changed'],
  export: ['Report Exported'],
  schedules: ['Schedule Created', 'Schedule Updated', 'Schedule Deleted'],
}

export const AUDIT_CATEGORY_LABEL: Record<AuditCategory, string> = {
  filters: 'Filters',
  sorting: 'Sorting',
  grouping: 'Grouping',
  columns: 'Columns',
  views: 'Views',
  export: 'Export',
  schedules: 'Scheduled Reports',
}

export interface AuditEntry {
  id: number
  category: AuditCategory
  action: string
  detail: string
  at: string
}

export async function logAudit(me: string | null, category: AuditCategory, action: string, detail = '', enabled: Record<string, boolean> = {}) {
  if (!me || enabled[action] === false) return
  try {
    await ready()
    await supabase.from('ticket_report_audit').insert({ actor: me, category, action, detail: detail.slice(0, 500) })
  } catch {
    // the audit trail never blocks the work itself
  }
}

export async function fetchAudit(): Promise<AuditEntry[]> {
  await ready()
  const { data, error } = await supabase.from('ticket_report_audit').select('id, category, action, detail, at').order('at', { ascending: false }).limit(500)
  if (error) throw new Error(error.message)
  return (data ?? []) as AuditEntry[]
}

const countConds = (n: FilterNode): number => (n.kind === 'cond' ? (n.col ? 1 : 0) : n.children.reduce((a, c) => a + countConds(c), 0))

/** Audit events for a config change (before → after). */
export function diffConfig(before: ReportConfig, after: ReportConfig, label: (col: string) => string): Array<[AuditCategory, string, string]> {
  const out: Array<[AuditCategory, string, string]> = []
  const fb = countConds(before.filter)
  const fa = countConds(after.filter)
  if (JSON.stringify(before.filter) !== JSON.stringify(after.filter)) {
    if (fa === 0 && fb > 0) out.push(['filters', 'All Filters Cleared', ''])
    else if (fa > fb) out.push(['filters', 'Filter Added', `${fa} condition${fa === 1 ? '' : 's'}`])
    else if (fa < fb) out.push(['filters', 'Filter Removed', `${fa} condition${fa === 1 ? '' : 's'}`])
    else out.push(['filters', 'Filter Updated', `${fa} condition${fa === 1 ? '' : 's'}`])
  }
  const sortText = (s: SortLevel[]) => s.map((l) => `${label(l.col)} ${l.dir === 'asc' ? '↑' : '↓'}`).join(', ')
  if (JSON.stringify(before.sort) !== JSON.stringify(after.sort)) {
    const action = after.sort.length === 0 ? 'Sorting Cleared' : after.sort.length > before.sort.length ? 'Sort Added' : after.sort.length < before.sort.length ? 'Sort Removed' : 'Sort Updated'
    out.push(['sorting', action, sortText(after.sort)])
  }
  if (JSON.stringify(before.group) !== JSON.stringify(after.group)) {
    const action = after.group.length === 0 ? 'Grouping Cleared' : after.group.length > before.group.length ? 'Group Added' : after.group.length < before.group.length ? 'Group Removed' : 'Group Updated'
    out.push(['grouping', action, after.group.map(label).join(' › ')])
  }
  const vis = (c: ColumnState[]) => new Set(c.filter((x) => x.visible).map((x) => x.id))
  const vb = vis(before.columns)
  const va = vis(after.columns)
  for (const id of va) if (!vb.has(id)) out.push(['columns', 'Column Shown', label(id)])
  for (const id of vb) if (!va.has(id)) out.push(['columns', 'Column Hidden', label(id)])
  for (const c of after.columns) {
    const old = before.columns.find((x) => x.id === c.id)
    if (old && old.width !== c.width) out.push(['columns', 'Column Resized', `${label(c.id)} ${old.width} → ${c.width}px`])
  }
  if (before.columns.map((c) => c.id).join() !== after.columns.map((c) => c.id).join()) out.push(['columns', 'Columns Reordered', ''])
  return out
}

// ------------------------------------------------------------------ scheduled reports

export interface ReportSchedule {
  id: string
  name: string
  frequency: 'daily' | 'weekly' | 'monthly'
  weekday: number | null
  monthDay: number | null
  hour: number
  minute: number
  format: 'xlsx' | 'pdf' | 'json'
  viewId: string | null
  scope: string
  recipients: string[]
  active: boolean
  nextRunAt: string | null
  lastSentAt: string | null
  lastError: string | null
}

const scheduleFromRow = (r: Record<string, unknown>): ReportSchedule => ({
  id: String(r.id),
  name: String(r.name),
  frequency: r.frequency as ReportSchedule['frequency'],
  weekday: (r.weekday as number | null) ?? null,
  monthDay: (r.month_day as number | null) ?? null,
  hour: Number(r.hour),
  minute: Number(r.minute),
  format: r.format as ReportSchedule['format'],
  viewId: (r.view_id as string | null) ?? null,
  scope: String(r.scope ?? 'all'),
  recipients: (r.recipients as string[]) ?? [],
  active: Boolean(r.active),
  nextRunAt: (r.next_run_at as string | null) ?? null,
  lastSentAt: (r.last_sent_at as string | null) ?? null,
  lastError: (r.last_error as string | null) ?? null,
})

export type ScheduleInput = Omit<ReportSchedule, 'id' | 'active' | 'nextRunAt' | 'lastSentAt' | 'lastError'>

export function useReportSchedules(enabled: boolean, me: string | null) {
  const [items, setItems] = useState<ReportSchedule[]>([])
  const [loaded, setLoaded] = useState(false)
  const reload = useCallback(async () => {
    await ready()
    const { data, error } = await supabase.from('ticket_report_schedules').select('*').order('created_at', { ascending: false })
    if (error) throw new Error(error.message)
    setItems((data ?? []).map((r) => scheduleFromRow(r as Record<string, unknown>)))
    setLoaded(true)
  }, [])
  useEffect(() => {
    if (enabled && me) void reload().catch(() => setLoaded(true))
  }, [enabled, me, reload])

  const toRow = (s: ScheduleInput) => ({
    name: s.name,
    frequency: s.frequency,
    weekday: s.frequency === 'weekly' ? s.weekday : null,
    month_day: s.frequency === 'monthly' ? s.monthDay : null,
    hour: s.hour,
    minute: s.minute,
    format: s.format,
    view_id: s.viewId,
    scope: s.scope,
    recipients: s.recipients,
  })
  const create = async (s: ScheduleInput) => {
    await ready()
    const { error } = await supabase.from('ticket_report_schedules').insert({ owner: me, ...toRow(s) })
    if (error) throw new Error(error.message)
    await reload()
  }
  const update = async (id: string, s: ScheduleInput) => {
    await ready()
    const { error } = await supabase.from('ticket_report_schedules').update(toRow(s)).eq('id', id)
    if (error) throw new Error(error.message)
    await reload()
  }
  const setActive = async (id: string, active: boolean) => {
    await ready()
    const { error } = await supabase.from('ticket_report_schedules').update({ active }).eq('id', id)
    if (error) throw new Error(error.message)
    await reload()
  }
  const remove = async (id: string) => {
    await ready()
    const { error } = await supabase.from('ticket_report_schedules').delete().eq('id', id)
    if (error) throw new Error(error.message)
    await reload()
  }
  return { items, loaded, reload, create, update, setActive, remove }
}
