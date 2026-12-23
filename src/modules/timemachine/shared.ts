/**
 * One copy of the Time Machine data for everybody (Khushal, 23 Dec: Supabase, with the prototype's own users).
 *
 * Each store (sites, walks, work, plans…) is a set of records. The demo records are the same in every browser, so the
 * database holds only what people added, changed or deleted. A record changed by someone else in the meantime is never
 * overwritten: the newer one wins and the person is told.
 *
 * Without a connection the stores work as before, in this browser only, and the screen says so.
 */
import { useSyncExternalStore } from 'react'
import { supabase } from '../../supabaseClient'
import { getDbToken, getDbTokenFailure } from '../../dbToken'
import { isAwake, keepLive, onAwake } from '../../live'

export interface Rec { id: string; kind: string; site?: string; /** The store's own object; a new object means a change. */ ref: unknown; /** What is kept in the database, when it differs from `ref`. */ value?: unknown }
export interface Source {
  read: () => Rec[]
  /** Records that arrived; null = deleted. */
  write: (list: { id: string; kind: string; value: unknown }[]) => void
  /** Go back to the demo records before the database's are put on top. */
  toSeed: () => void
  /** What this browser held before data was shared. */
  old?: () => Rec[]
  joined?: () => void
}
export interface SharedState { mode: 'joining' | 'shared' | 'local'; saving: boolean; /** Why it is not shared or not saved. */ problem?: string; /** Something the person must know, until closed. */ notice?: string }

let st: SharedState = { mode: 'joining', saving: false }
const subs = new Set<() => void>()
const put = (p: Partial<SharedState>) => { st = { ...st, ...p }; subs.forEach((f) => f()) }
export const useShared = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => st)
export const isShared = () => st.mode === 'shared'
export const closeNotice = () => put({ notice: undefined })
let meId = ''
/** Id of the signed-in user, once joined. */
export const myId = () => meId

const sources: Source[] = []
export const addSource = (s: Source) => { sources.push(s) }

interface Row { id: string; kind: string; value: unknown; deleted: boolean; rev: number; updated_by?: string }
const known = new Map<string, Rec>()
const seeds = new Map<string, Rec>()
const revs = new Map<string, number>()
const plain = (r: Rec) => JSON.stringify(r.value ?? r.ref)
const now = () => new Map(sources.flatMap((s) => s.read()).map((r) => [r.id, r]))

/** What changed here since the last save. */
function dirty() {
  const cur = now()
  const out: { rec: Rec; gone: boolean }[] = []
  for (const [id, r] of cur) { const k = known.get(id); if (!k || (k.ref !== r.ref && plain(k) !== plain(r))) out.push({ rec: r, gone: false }) }
  for (const [id, r] of known) if (!cur.has(id)) out.push({ rec: r, gone: true })
  return out
}

let timer: number | undefined
let busy = false
let fails = 0
/** A store changed: save soon. */
export function touched() {
  if (st.mode !== 'shared') return
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void flush(), 1500)
}
async function flush() {
  if (busy) { touched(); return }
  const list = dirty()
  if (!list.length) return
  busy = true
  put({ saving: true })
  const batch: typeof list = []
  let size = 0
  for (const x of list) { const n = x.gone ? 100 : plain(x.rec).length; if (batch.length && (size + n > 1_500_000 || batch.length >= 200)) break; batch.push(x); size += n }
  const { data, error } = await supabase.rpc('tm_save', { p_rows: batch.map(({ rec, gone }) => ({ id: rec.id, kind: rec.kind, site: rec.site ?? null, deleted: gone, base: revs.get(rec.id) ?? 0, value: gone ? null : rec.value ?? rec.ref })) })
  busy = false
  if (error) {
    if (error.code === '42501') { await undo(batch.map((x) => x.rec.id)); put({ saving: false, problem: undefined, notice: error.message }); return }
    put({ saving: true, problem: 'Not saved yet, trying again' })
    // Longer pauses each time, and none while the app sleeps: waking tries again.
    window.clearTimeout(timer)
    if (isAwake()) timer = window.setTimeout(() => void flush(), Math.min(120_000, 4000 * 2 ** fails++))
    return
  }
  fails = 0
  const lost: string[] = []
  for (const r of (data ?? []) as { id: string; ok: boolean; rev: number }[]) {
    const x = batch.find((b) => b.rec.id === r.id)!
    if (!r.ok) { lost.push(r.id); continue }
    revs.set(r.id, r.rev)
    if (x.gone) known.delete(r.id); else known.set(r.id, x.rec)
  }
  if (lost.length) { await undo(lost); put({ notice: 'Someone else changed the same thing a moment before you. Their change is kept; please make yours again.' }) }
  const more = dirty().length > 0
  put({ saving: more, problem: undefined })
  if (more) touched()
}

/** Put records back to what the database has, or to the demo record when it has none. */
async function undo(ids: string[]) {
  const rows = await fetchRows(ids)
  if (!rows) return
  const got = new Set(rows.map((r) => r.id))
  take(rows)
  deliver(ids.filter((id) => !got.has(id)).map((id) => { const s = seeds.get(id); return { id, kind: id.slice(0, id.indexOf(':')), value: s ? JSON.parse(plain(s)) : null } }))
}

/** Hand records to the stores and remember them as saved. */
function deliver(list: { id: string; kind: string; value: unknown }[]) {
  if (!list.length) return
  sources.forEach((s) => s.write(list))
  const cur = now()
  for (const x of list) { const r = cur.get(x.id); if (r) known.set(x.id, r); else known.delete(x.id) }
}
function take(rows: Row[]) {
  rows.forEach((r) => revs.set(r.id, r.rev))
  deliver(rows.map((r) => ({ id: r.id, kind: r.kind, value: r.deleted ? null : r.value })))
}

const COLS = 'id, kind, value, deleted, rev, updated_by'
async function fetchRows(ids: string[]): Promise<Row[] | null> {
  const out: Row[] = []
  for (let i = 0; i < ids.length; i += 60) {
    const { data, error } = await supabase.from('tm_records').select(COLS).in('id', ids.slice(i, i + 60))
    if (error) return null
    out.push(...(data as Row[]))
  }
  return out
}
let top = 0
/** Bring in what others changed. Revisions can become visible slightly out of order, so it looks a little way back. */
async function pull() {
  const { data, error } = await supabase.from('tm_records').select('id, rev').gt('rev', Math.max(0, top - 200)).order('rev').limit(1000)
  if (error || !data) return
  const fresh = (data as { id: string; rev: number }[]).filter((r) => (revs.get(r.id) ?? 0) < r.rev)
  top = Math.max(top, ...(data as { rev: number }[]).map((r) => r.rev))
  if (!fresh.length) return
  const mine = new Set(dirty().map((d) => d.rec.id)) // a change of mine not saved yet: saving it decides
  const rows = await fetchRows(fresh.map((r) => r.id).filter((id) => !mine.has(id)))
  if (rows) take(rows.sort((a, b) => a.rev - b.rev))
}
let pulling: number | undefined
const pullSoon = () => { window.clearTimeout(pulling); pulling = window.setTimeout(() => void pull(), 300) }

const claim = (token: string) => { try { return String(JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).app_user ?? '') } catch { return '' } }
let joining: Promise<void> | null = null
/** Called by the Time Machine pages for the signed-in user. */
export function join(userId: string): Promise<void> {
  if (st.mode === 'shared') { meId = userId; return Promise.resolve() }
  return (joining ??= start(userId).finally(() => { joining = null }))
}
async function start(userId: string) {
  put({ mode: 'joining', problem: undefined })
  const alone = (problem: string) => put({ mode: 'local', problem, saving: false })
  const token = await getDbToken()
  if (!token) return alone(getDbTokenFailure() ?? 'The database did not answer.')
  const rows: Row[] = []
  for (;;) {
    const { data, error } = await supabase.from('tm_records').select(COLS).gt('rev', rows.at(-1)?.rev ?? 0).order('rev').limit(300)
    if (error) return alone('The shared data could not be read.')
    rows.push(...(data as Row[]))
    if (data.length < 300) break
  }
  meId = claim(token) || userId
  st = { ...st, mode: 'shared' } // the stores stop writing to this browser from here on
  sources.forEach((s) => s.toSeed())
  for (const [id, r] of now()) { known.set(id, r); seeds.set(id, r) }
  take(rows)
  top = rows.at(-1)?.rev ?? 0
  put({ mode: 'shared', problem: undefined })
  sources.forEach((s) => s.joined?.())
  keepLive('tm-records', (c) => { c.on('postgres_changes', { event: '*', schema: 'public', table: 'tm_records' }, pullSoon).subscribe((s) => { if (s === 'SUBSCRIBED') pullSoon() }) })
}
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (st.mode !== 'shared') return; if (document.visibilityState === 'hidden') void flush(); else pullSoon() }) // one small read on coming back, in case the live connection is blocked
  onAwake((on) => { if (on && st.mode === 'shared') void flush() }) // what could not be saved before the sleep
  window.addEventListener('beforeunload', (e) => { if (st.mode === 'shared' && (busy || dirty().length)) { void flush(); e.preventDefault() } })
}

/* ---------- what is only in this browser, from before */
const DONE = 'tm.local.shared'
/** Records this browser held from before that nobody else has. */
export function onlyHere(): Rec[] {
  if (st.mode !== 'shared') return []
  try { if (localStorage.getItem(DONE)) return [] } catch { return [] }
  return sources.flatMap((s) => s.old?.() ?? []).filter((r) => { const seed = seeds.get(r.id); return !revs.has(r.id) && (!seed || plain(seed) !== plain(r)) })
}
export function shareOld(list: Rec[]) {
  const fresh = list.filter((r) => !revs.has(r.id))
  sources.forEach((s) => s.write(fresh.map((r) => ({ id: r.id, kind: r.kind, value: JSON.parse(plain(r)) }))))
  touched()
}
export const forgetOld = () => { try { localStorage.setItem(DONE, new Date().toISOString()) } catch { /* asked again next time */ } subs.forEach((f) => f()) }

/* ---------- files */
const BUCKET = 'tm-files'
export async function sendFile(path: string, body: Blob) {
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { upsert: true, contentType: body.type || undefined })
  if (error) throw new Error(`The file could not be saved: ${error.message}`)
}
export async function getFile(path: string): Promise<Blob | null> {
  const { data, error } = await supabase.storage.from(BUCKET).download(path)
  return error ? null : data
}
export const dropFile = (path: string) => supabase.storage.from(BUCKET).remove([path]).then(() => undefined)
