import { useDeferredValue, useMemo, useState, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { alpha, Autocomplete, Badge, Box, Button, ButtonBase, Chip, Divider, IconButton, InputAdornment, ListItemIcon, ListItemText, Menu, MenuItem, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow, TableSortLabel, TextField, Tooltip, Typography } from '@mui/material'
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded'
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded'
import FirstPageRoundedIcon from '@mui/icons-material/FirstPageRounded'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import IosShareRoundedIcon from '@mui/icons-material/IosShareRounded'
import LastPageRoundedIcon from '@mui/icons-material/LastPageRounded'
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import SwapVertRoundedIcon from '@mui/icons-material/SwapVertRounded'
import UnfoldLessRoundedIcon from '@mui/icons-material/UnfoldLessRounded'
import UnfoldMoreRoundedIcon from '@mui/icons-material/UnfoldMoreRounded'
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded'
import ViewQuiltRoundedIcon from '@mui/icons-material/ViewQuiltRounded'
import { useAuth } from '../../auth/AuthContext'
import { askConfirm } from '../../components/AskDialog'
import { TOKENS, cardShadow } from '../../theme/graphite'
import { usePreference } from '../../state/PreferencesContext'
import ColumnsDialog from '../tickets/report/ColumnsDialog'
import ExportDialog from '../tickets/report/ExportDialog'
import FilterDialog from '../tickets/report/FilterDialog'
import GroupDialog from '../tickets/report/GroupDialog'
import { reportMenuZ } from '../tickets/report/ReportDialog'
import SortDialog from '../tickets/report/SortDialog'
import ViewsMenu, { ViewFormDialog } from '../tickets/report/ViewsMenu'
import type { ReportView } from '../tickets/report/reportData'
import { allGroupKeys, countConditions, emptyFilter, flattenGroups, groupRows, matchesFilter, sortRows, type CellValue, type ColumnType, type FlatItem, type ReportConfig } from '../tickets/report/reportEngine'
import { MAX_COL_WIDTH, MIN_COL_WIDTH, type ReportColumnMeta } from '../tickets/report/reportTypes'
import type { MoreItem } from './MoreMenu'

export interface Col<R> {
  id: string
  label: string
  type?: ColumnType
  width?: number
  value: (r: R) => CellValue
  /** Order to sort by when the text alone sorts wrongly (floors, stages). */
  sort?: (r: R) => CellValue
  text?: (r: R) => string
  render?: (r: R) => ReactNode
  hidden?: boolean
  /** Kept out of search and export (pictures). */
  visual?: boolean
}

interface Props<R> {
  /** Remembers the views, columns, sort, group and filter under this name. */
  id: string
  cols: Col<R>[]
  rows: R[]
  rowKey: (r: R) => string
  onOpen?: (r: R) => void
  actions?: (r: R) => ReactNode
  /** Width kept for the actions column. */
  actionsWidth?: number
  /** Columns offered as simple pick lists in the filter window, on its "Quick filters" tab. */
  quick?: string[]
  /** One more choice on that tab. */
  extra?: { node: ReactNode; on: boolean; clear: () => void }
  sort?: ReportConfig['sort']
  group?: string[]
  layout?: ReportConfig['layout']
  /** Own card for the grid view. Without it a card lists the visible columns. */
  card?: (r: R) => ReactNode
  cardWidth?: number
  /** Extra controls on a group's heading. */
  groupActions?: (col: string, rows: R[]) => ReactNode
  /** A line between the toolbar and the list, such as a legend. */
  below?: (layout: ReportConfig['layout']) => ReactNode
  /** Explains how a number is counted. */
  info?: ReactNode
  /** Opens the settings of this list; stands before list/grid. */
  gear?: { label: string; onClick: () => void }
  /** Inside a card: no card of its own. */
  flat?: boolean
  /** More choices behind ⋮, after Export and Grouping. */
  more?: MoreItem[]
  /** The main button of the page, last in the toolbar. */
  right?: ReactNode
  empty: ReactNode
  /** Space used above and below the list, so it fills the screen. */
  offset?: number
  title: string
  /** What a row is, in the export window. */
  what?: string
}

interface Memory { views: ReportView[]; current: string; star: string; work: ReportConfig | null }
const NONE: Memory = { views: [], current: '', star: '', work: null }
const isMemory = (v: unknown): v is Memory => !!v && typeof v === 'object' && Array.isArray((v as Memory).views)
/** The buttons of a row stay in view when a wide table is scrolled sideways. */
const stay = { position: 'sticky', right: 0, zIndex: 1, bgcolor: 'background.paper' } as const
const PAGES = [10, 15, 25, 50, 100, 250, 500]
const FIRST = 'default'

/** Same button as in the report toolbar of Ticket Management. */
export function Tool({ title, n = 0, active, onClick, children }: { title: string; n?: number; active?: boolean; onClick: (e: MouseEvent<HTMLElement>) => void; children: ReactNode }) {
  return (
    <Tooltip title={title}>
      <IconButton size="small" onClick={onClick} aria-label={title} color={active ? 'primary' : 'default'} sx={{ border: 1, borderColor: active ? 'primary.main' : 'divider', borderRadius: '10px', p: 0.75 }}>
        <Badge color="primary" badgeContent={n} invisible={!n}>{children}</Badge>
      </IconButton>
    </Tooltip>
  )
}

/**
 * Every list of Time Machine. The toolbar is the one of the base Report module (Khushal, 28 Dec): saved view, search, sort,
 * filter, columns; list or grid and ⋮ (export, grouping) on the right; pages below. Filters are only inside the filter
 * window. Made for hundreds of floors and thousands of walks.
 */
export function DataTable<R>({ id, cols, rows, rowKey, onOpen, actions, actionsWidth = 60, quick = [], extra, sort = [], group = [], layout = 'list', card, cardWidth = 260, groupActions, below, info, gear, flat, more = [], right, empty, offset = 330, title, what = 'Rows' }: Props<R>) {
  const me = useAuth().currentUser?.id ?? ''
  const start: ReportConfig = { columns: cols.map((c) => ({ id: c.id, visible: !c.hidden, width: c.width ?? 130 })), sort, filter: emptyFilter(), group, layout, pageSize: 100 }
  const has = (c: string) => cols.some((x) => x.id === c)
  // Columns can come and go (own work types), so a remembered set is matched with today's.
  const fit = (c: ReportConfig | null | undefined): ReportConfig => {
    if (!c || !Array.isArray(c.columns)) return start
    const known = c.columns.filter((x) => has(x.id))
    return { columns: [...known, ...start.columns.filter((x) => !known.some((k) => k.id === x.id))], sort: (c.sort ?? []).filter((s) => has(s.col)), filter: c.filter?.kind === 'group' ? c.filter : emptyFilter(), group: (c.group ?? []).filter(has), layout: c.layout === 'grid' ? 'grid' : 'list', pageSize: PAGES.includes(c.pageSize) ? c.pageSize : 100 }
  }
  const [mem, setMem] = usePreference<Memory>(`tm.list.${id}`, NONE, isMemory)
  const own = mem.views.map((v) => ({ ...v, owner: me }))
  const views: ReportView[] = [...(own.some((v) => v.id === FIRST) ? [] : [{ id: FIRST, owner: me, name: 'Default View', description: '', config: start, sharedDefault: false }]), ...own]
  const view = views.find((v) => v.id === mem.current) ?? views.find((v) => v.id === mem.star) ?? views[0]
  const kept = fit(view.config)
  const cfg = mem.work ? fit(mem.work) : kept
  const same = (c: ReportConfig) => JSON.stringify({ ...c, filter: countConditions(c.filter) ? c.filter : 0 })
  const dirty = !!mem.work && same(cfg) !== same(kept)

  const [q, setQ] = useState('')
  const [searching, setSearching] = useState(false)
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [page, setPage] = useState(0)
  const [shut, setShut] = useState<ReadonlySet<string>>(new Set())
  const [dialog, setDialog] = useState<'filter' | 'sort' | 'group' | 'columns' | 'export' | 'create' | 'edit' | null>(null)
  const [editing, setEditing] = useState<ReportView | null>(null)
  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const [drag, setDrag] = useState<string | null>(null)
  const [wide, setWide] = useState<{ id: string; width: number } | null>(null)

  const set = (patch: Partial<ReportConfig>) => { setMem((m) => ({ ...m, current: view.id, work: { ...cfg, ...patch } })); setPage(0) }
  const show = (v: ReportView) => { setMem((m) => ({ ...m, current: v.id, work: null })); setShut(new Set()); setPage(0) }
  const put = (v: ReportView, rest: Partial<Memory> = {}) => setMem((m) => ({ ...m, ...rest, views: m.views.some((x) => x.id === v.id) ? m.views.map((x) => (x.id === v.id ? v : x)) : [...m.views, v] }))
  const make = (name: string, description: string, config: ReportConfig): ReportView => ({ id: `v${Date.now().toString(36)}`, owner: me, name, description, config, sharedDefault: false })

  const by = useMemo(() => new Map(cols.map((c) => [c.id, c])), [cols])
  const label = (c: string) => by.get(c)?.label ?? c
  const value = (r: R, c: string) => by.get(c)?.value(r) ?? null
  const order = (r: R, c: string) => { const x = by.get(c); return x ? (x.sort ?? x.value)(r) : null }
  const text = (r: R, c: string) => { const x = by.get(c); if (!x) return ''; if (x.text) return x.text(r); const v = x.value(r); return v === null ? '' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v) }
  const type = (c: string) => by.get(c)?.type ?? 'text'

  const lists = useMemo(() => Object.fromEntries(quick.filter(has).map((c) => [c, [...new Map([...rows].sort((a, b) => { const x = order(a, c), y = order(b, c); return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true }) }).map((r) => [text(r, c), 1])).keys()].filter(Boolean)])), [rows, cols]) // eslint-disable-line react-hooks/exhaustive-deps
  const typed = useDeferredValue(q)
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean)
  /** Rows a view gives, in its order; with the search and quick filters on screen. */
  const run = (c: ReportConfig) => sortRows(rows.filter((r) => Object.entries(picked).every(([k, v]) => !v.length || v.includes(text(r, k)))
    && (!words.length || (() => { const all = cols.filter((x) => !x.visual).map((x) => text(r, x.id)).join(' ').toLowerCase(); return words.every((w) => all.includes(w)) })())
    && matchesFilter(r, c.filter, value, type)), [...c.group.filter((g) => !c.sort.some((s) => s.col === g)).map((col) => ({ col, dir: 'asc' as const })), ...c.sort], order)
  const sorted = run(cfg)
  const groups = groupRows(sorted, cfg.group, text)
  const keys = allGroupKeys(groups)
  const items: FlatItem<R>[] = cfg.group.length ? flattenGroups(groups, new Set(keys.filter((k) => !shut.has(k)))) : sorted.map((row) => ({ kind: 'row', row, depth: 0 }))
  const pages = Math.max(1, Math.ceil(items.length / cfg.pageSize))
  const at = Math.min(page, pages - 1)
  const shown = items.slice(at * cfg.pageSize, (at + 1) * cfg.pageSize)
  const visible = (c: ReportConfig) => c.columns.filter((x) => x.visible).map((x) => ({ ...x, width: wide?.id === x.id ? wide.width : x.width, def: by.get(x.id)! }))
  const columns = visible(cfg)
  const meta: ReportColumnMeta[] = cols.filter((c) => !c.visual || dialog === 'columns').map((c) => ({ id: c.id, label: c.label, type: c.type ?? 'text', options: dialog === 'filter' && (c.type ?? 'text') === 'text' ? [...new Set(rows.map((r) => text(r, c.id)).filter(Boolean))].slice(0, 300) : undefined }))
  const conditions = countConditions(cfg.filter)
  const boxes = Object.keys(lists).filter((c) => lists[c].length > 1 || picked[c]?.length)
  const quickOn = Object.values(picked).filter((v) => v.length).length + (extra?.on ? 1 : 0)
  const clearQuick = () => { setPicked({}); extra?.clear(); setPage(0) }
  const clear = () => { setQ(''); setSearching(false); clearQuick(); if (conditions) set({ filter: emptyFilter() }) }
  const headSort = (c: string) => { const now = cfg.sort.length === 1 && cfg.sort[0].col === c ? cfg.sort[0].dir : null; set({ sort: now === 'asc' ? [{ col: c, dir: 'desc' }] : now === 'desc' ? sort : [{ col: c, dir: 'asc' }] }) }
  const buildTable = (viewId: string) => { const c = viewId === 'current' ? cfg : fit(views.find((v) => v.id === viewId)?.config), cs = visible(c).filter((x) => !x.def.visual); return { title: viewId === 'current' ? title : `${title} - ${views.find((v) => v.id === viewId)?.name}`, headers: cs.map((x) => x.def.label), rows: run(c).map((r) => cs.map((x) => text(r, x.id))) } }
  const drop = (target: string) => { if (drag && drag !== target) { const next = [...cfg.columns], [x] = next.splice(next.findIndex((c) => c.id === drag), 1); next.splice(cfg.columns.findIndex((c) => c.id === target), 0, x); set({ columns: next }) } setDrag(null) }
  const pull = (e: ReactPointerEvent, c: { id: string; width: number }) => {
    e.preventDefault(); e.stopPropagation()
    const now = (ev: PointerEvent) => Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, Math.round(c.width + ev.clientX - e.clientX)))
    const move = (ev: PointerEvent) => setWide({ id: c.id, width: now(ev) })
    const up = (ev: PointerEvent) => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setWide(null); if (now(ev) !== c.width) set({ columns: cfg.columns.map((x) => (x.id === c.id ? { ...x, width: now(ev) } : x)) }) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }
  const toggle = (k: string) => setShut((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })
  const cell = (r: R, c: { id: string; def: Col<R> }) => (c.def.render ? c.def.render(r) : text(r, c.id) || '—')
  const openKey = (r: R) => onOpen && ((e: KeyboardEvent) => { if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(r) })
  const heading = (g: (typeof groups)[number]) => (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', pl: g.depth * 2.5 }}>
      <ButtonBase onClick={() => toggle(g.key)} aria-expanded={!shut.has(g.key)} aria-label={`${shut.has(g.key) ? 'Open' : 'Close'} ${g.label}`} sx={{ gap: 1, borderRadius: '6px' }}>
        <ExpandMoreRoundedIcon fontSize="small" sx={{ transform: shut.has(g.key) ? 'rotate(-90deg)' : 'none', transition: 'transform 140ms' }} />
        <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{g.label}</Typography>
        <Chip size="small" label={g.rows.length} sx={{ height: 20 }} />
      </ButtonBase>
      <Box sx={{ flex: 1 }} />
      {groupActions?.(g.col, g.rows)}
    </Stack>
  )
  /** Grid card for lists without their own: the first column on top, the others below it. */
  const plain = (r: R) => {
    const pic = columns.find((c) => c.def.visual), [head, ...rest] = columns.filter((c) => c !== pic)
    return (
      <Box onClick={onOpen && (() => onOpen(r))} tabIndex={onOpen ? 0 : undefined} onKeyDown={openKey(r)} sx={(t) => ({ height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 0.75, p: 1.5, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode), cursor: onOpen ? 'pointer' : undefined, typography: 'body2' })}>
        {head && <Stack direction="row" spacing={1} sx={{ alignItems: 'center', fontWeight: TOKENS.weight.medium }}><Box sx={{ flex: 1, minWidth: 0 }}>{cell(r, head)}</Box>{pic && cell(r, pic)}</Stack>}
        {rest.map((c) => <Stack key={c.id} direction="row" spacing={1} sx={{ alignItems: 'center', minHeight: 24 }}><Typography variant="caption" color="textSecondary" noWrap sx={{ width: 96, flexShrink: 0 }}>{c.def.label}</Typography><Box title={c.def.render ? undefined : text(r, c.id)} sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cell(r, c)}</Box></Stack>)}
        {actions && <Stack direction="row" spacing={0.5} onClick={(e) => e.stopPropagation()} sx={{ mt: 'auto', justifyContent: 'flex-end', alignItems: 'center', '&:empty': { display: 'none' } }}>{actions(r)}</Stack>}
      </Box>
    )
  }
  const nothing = !sorted.length && (
    <Stack spacing={1} sx={{ py: 5, alignItems: 'center', typography: 'body2', whiteSpace: 'normal' }}>
      <Box>{rows.length || quickOn || extra?.on ? 'Nothing matches.' : empty}</Box>
      {(conditions > 0 || quickOn > 0 || words.length > 0) && <Button size="small" variant="outlined" onClick={clear}>Clear search and filters</Button>}
    </Stack>
  )
  const tall = { overflow: 'auto', maxHeight: `max(320px, calc(100vh - ${offset}px))` }
  const height = { height: 30 }

  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={0.75} useFlexGap role="toolbar" aria-label={title} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <ViewsMenu views={views} me={me} currentId={view.id} myDefaultId={mem.star || null} dirty={dirty} onSelect={show}
          onStar={(v) => setMem((m) => ({ ...m, star: m.star === v.id ? '' : v.id }))}
          onCreate={() => setDialog('create')} onEdit={(v) => { setEditing(v); setDialog('edit') }}
          onClone={(v) => { const n = make(`${v.name} (copy)`.slice(0, 50), v.description, v.id === view.id ? cfg : fit(v.config)); put(n, { current: n.id, work: null }) }}
          onDelete={async (v) => { if (await askConfirm(`Delete the view ${v.name}?`, 'Only the view goes. The list stays as it is.', 'Delete')) setMem((m) => ({ ...m, views: m.views.filter((x) => x.id !== v.id), current: m.current === v.id ? '' : m.current, star: m.star === v.id ? '' : m.star, work: m.current === v.id ? null : m.work })) }} />
        {dirty && <>
          <Button size="small" variant="contained" sx={height} onClick={() => put({ ...view, config: cfg }, { current: view.id, work: null })}>Save current view</Button>
          <Button size="small" variant="outlined" sx={height} onClick={() => setDialog('create')}>Save new view</Button>
          <Button size="small" color="inherit" variant="outlined" sx={height} onClick={() => { setMem((m) => ({ ...m, work: null })); setPage(0) }}>Discard</Button>
        </>}
        {searching || q ? (
          <TextField size="small" autoFocus placeholder="Search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} onBlur={() => !q && setSearching(false)} sx={{ width: { xs: '100%', sm: 260 }, '& .MuiInputBase-root': { height: 32 } }}
            slotProps={{ htmlInput: { 'aria-label': `Search ${title}` }, input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment>, endAdornment: q ? <IconButton size="small" aria-label="Clear search" onClick={() => setQ('')}><CloseRoundedIcon sx={{ fontSize: 16 }} /></IconButton> : undefined } }} />
        ) : <Tool title="Search" onClick={() => setSearching(true)}><SearchRoundedIcon fontSize="small" /></Tool>}
        <Tool title="Sort" n={cfg.sort.length} active={cfg.sort.length > 0} onClick={() => setDialog('sort')}><SwapVertRoundedIcon fontSize="small" /></Tool>
        <Tool title="Filter" n={conditions + quickOn} active={conditions + quickOn > 0} onClick={() => setDialog('filter')}><FilterAltRoundedIcon fontSize="small" /></Tool>
        <Tool title="Show/Hide Columns" onClick={() => setDialog('columns')}><ViewQuiltRoundedIcon fontSize="small" /></Tool>
        {keys.length > 0 && <Tool title={shut.size ? 'Expand all groups' : 'Collapse all groups'} onClick={() => setShut(shut.size ? new Set() : new Set(keys))}>{shut.size ? <UnfoldMoreRoundedIcon fontSize="small" /> : <UnfoldLessRoundedIcon fontSize="small" />}</Tool>}
        <Box sx={{ flex: 1 }} />
        {info}
        {gear && <Tool title={gear.label} onClick={gear.onClick}><SettingsOutlinedIcon fontSize="small" /></Tool>}
        <Stack direction="row" sx={{ border: 1, borderColor: 'divider', borderRadius: '10px', overflow: 'hidden' }}>
          {(['list', 'grid'] as const).map((x) => (
            <Tooltip key={x} title={x === 'list' ? 'List view' : 'Grid view'}>
              <IconButton size="small" aria-label={x === 'list' ? 'List view' : 'Grid view'} aria-pressed={cfg.layout === x} onClick={() => cfg.layout !== x && set({ layout: x })}
                sx={{ borderRadius: 0, p: 0.75, ...(cfg.layout === x ? { bgcolor: 'primary.main', color: 'primary.contrastText', '&:hover': { bgcolor: 'primary.main' } } : {}) }}>
                {x === 'list' ? <ViewListRoundedIcon fontSize="small" /> : <GridViewRoundedIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          ))}
        </Stack>
        <Tooltip title="More actions"><IconButton size="small" aria-label="More actions" onClick={(e) => setMenu(e.currentTarget)}><MoreVertRoundedIcon fontSize="small" /></IconButton></Tooltip>
        {right}
      </Stack>
      {below?.(cfg.layout)}
      <Box sx={(t) => (cfg.layout === 'list' ? { borderRadius: `${TOKENS.radius.lg}px`, ...(flat ? { border: 1, borderColor: 'divider' } : { boxShadow: cardShadow(t.palette.mode) }), bgcolor: 'background.paper', overflow: 'hidden' } : {})}>
        {cfg.layout === 'grid' ? (
          <Box sx={{ ...tall, mx: -1, px: 1, pt: 0.5, pb: 1.5 }}>
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: `repeat(auto-fill, minmax(${cardWidth}px, 1fr))` }}>
              {shown.map((x) => (x.kind === 'group' ? <Box key={x.group.key} sx={{ gridColumn: '1 / -1' }}>{heading(x.group)}</Box> : <Box key={rowKey(x.row)} sx={{ minWidth: 0 }}>{card ? card(x.row) : plain(x.row)}</Box>))}
            </Box>
            {nothing}
          </Box>
        ) : (
          <Box sx={tall}>
            <Table size="small" stickyHeader sx={{ tableLayout: 'fixed', width: '100%', minWidth: columns.reduce((n, c) => n + c.width, 0) + (actions ? actionsWidth : 0), '& td, & th': { px: 1.25, py: 0.25, height: 36, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, '& th': { textOverflow: 'clip' } }}>
              <TableHead>
                <TableRow>
                  {columns.map((c) => { const s = cfg.sort.find((x) => x.col === c.id); return (
                    <TableCell key={c.id} draggable={!wide} onDragStart={() => setDrag(c.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(c.id)} onDragEnd={() => setDrag(null)} sx={{ width: c.width, position: 'sticky', opacity: drag === c.id ? 0.5 : 1 }} sortDirection={s?.dir}>
                      {c.def.visual ? c.def.label : <TableSortLabel active={!!s} direction={s?.dir ?? 'asc'} onClick={() => headSort(c.id)}>{c.def.label}</TableSortLabel>}
                      <Box role="separator" aria-label={`Resize ${c.def.label}`} onPointerDown={(e) => pull(e, c)} sx={{ position: 'absolute', right: 0, top: 6, bottom: 6, width: 8, cursor: 'col-resize', '&:hover': { borderRight: 2, borderColor: 'primary.main' } }} />
                    </TableCell>) })}
                  {actions && <TableCell sx={{ width: actionsWidth, right: 0, zIndex: 3 }} />}
                </TableRow>
              </TableHead>
              <TableBody>
                {shown.map((x) => {
                  if (x.kind === 'group') return <TableRow key={x.group.key} sx={(t) => ({ bgcolor: alpha(t.palette.text.primary, 0.05) })}><TableCell colSpan={columns.length + (actions ? 1 : 0)}>{heading(x.group)}</TableCell></TableRow>
                  const r = x.row
                  return (
                    <TableRow key={rowKey(r)} hover onClick={onOpen && (() => onOpen(r))} tabIndex={onOpen ? 0 : undefined} onKeyDown={openKey(r)} sx={{ cursor: onOpen ? 'pointer' : undefined }}>
                      {columns.map((c, n) => <TableCell key={c.id} title={c.def.render ? undefined : text(r, c.id)} sx={{ pl: n ? undefined : `${10 + x.depth * 20}px !important` }}>{cell(r, c)}</TableCell>)}
                      {actions && <TableCell onClick={(e) => e.stopPropagation()} sx={stay}><Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end', alignItems: 'center' }}>{actions(r)}</Stack></TableCell>}
                    </TableRow>
                  )
                })}
                {nothing && <TableRow><TableCell colSpan={columns.length + 1}>{nothing}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </Box>
        )}
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', px: 1.5, minHeight: 44, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="body2" color="textSecondary">{items.length ? `${at * cfg.pageSize + 1}–${Math.min((at + 1) * cfg.pageSize, items.length)} of ${items.length.toLocaleString()}` : '0'}{cfg.group.length ? ` rows · ${sorted.length.toLocaleString()} in ${groups.length} group${groups.length === 1 ? '' : 's'}` : ''}{sorted.length < rows.length ? ` · ${rows.length.toLocaleString()} without filters` : ''}</Typography>
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <IconButton size="small" aria-label="First page" disabled={!at} onClick={() => setPage(0)}><FirstPageRoundedIcon fontSize="small" /></IconButton>
            <IconButton size="small" aria-label="Previous page" disabled={!at} onClick={() => setPage(at - 1)}><ChevronLeftRoundedIcon fontSize="small" /></IconButton>
            <Typography variant="body2" sx={{ px: 0.5 }}>Page <b>{at + 1}</b> of {pages}</Typography>
            <IconButton size="small" aria-label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}><ChevronRightRoundedIcon fontSize="small" /></IconButton>
            <IconButton size="small" aria-label="Last page" disabled={at >= pages - 1} onClick={() => setPage(pages - 1)}><LastPageRoundedIcon fontSize="small" /></IconButton>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography variant="body2" color="textSecondary">Rows per page</Typography>
            <Select size="small" value={cfg.pageSize} onChange={(e) => set({ pageSize: Number(e.target.value) })} inputProps={{ 'aria-label': 'Rows per page' }} sx={{ fontSize: 13, '& .MuiSelect-select': { py: 0.5 } }}>{PAGES.map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}</Select>
          </Stack>
        </Stack>
      </Box>
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)} slotProps={{ paper: { sx: { minWidth: 220, borderRadius: '14px' } } }}>
        <MenuItem onClick={() => { setMenu(null); setDialog('export') }}><ListItemIcon><IosShareRoundedIcon fontSize="small" /></ListItemIcon><ListItemText>Export</ListItemText></MenuItem>
        <MenuItem onClick={() => { setMenu(null); setDialog('group') }}><ListItemIcon><AccountTreeRoundedIcon fontSize="small" /></ListItemIcon><ListItemText>Grouping</ListItemText>{cfg.group.length > 0 && <Chip size="small" label={cfg.group.length} sx={{ height: 18 }} />}</MenuItem>
        {more.length > 0 && <Divider component="li" />}
        {more.map((x) => <MenuItem key={x.label} onClick={() => { const el = menu!; setMenu(null); x.onClick(el) }} sx={x.danger ? { color: 'error.main', '& .MuiListItemIcon-root': { color: 'inherit' } } : undefined}><ListItemIcon>{x.icon}</ListItemIcon><ListItemText>{x.label}</ListItemText></MenuItem>)}
      </Menu>
      <FilterDialog open={dialog === 'filter'} columns={meta} value={cfg.filter} onSave={(filter) => set({ filter })} onClose={() => setDialog(null)} quickCount={quickOn}
        quickFilters={boxes.length || extra ? (
          <Stack spacing={2}>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              {boxes.map((c) => <Autocomplete key={c} multiple size="small" disableCloseOnSelect options={lists[c]} value={picked[c] ?? []} onChange={(_, v) => { setPicked({ ...picked, [c]: v }); setPage(0) }} slotProps={{ popper: { sx: { zIndex: reportMenuZ } } }} renderInput={(p) => <TextField {...p} label={label(c)} placeholder={(picked[c] ?? []).length ? '' : 'All'} slotProps={{ ...p.slotProps, inputLabel: { ...p.slotProps?.inputLabel, shrink: true } }} />} />)}
            </Box>
            {extra?.node}
            {quickOn > 0 && <Button size="small" onClick={clearQuick} sx={{ alignSelf: 'flex-start' }}>Clear quick filters</Button>}
          </Stack>
        ) : undefined} />
      <SortDialog open={dialog === 'sort'} columns={meta} value={cfg.sort} onSave={(s) => set({ sort: s })} onClose={() => setDialog(null)} />
      <GroupDialog open={dialog === 'group'} columns={meta} value={cfg.group} onSave={(g) => { set({ group: g }); setShut(new Set()) }} onClose={() => setDialog(null)} />
      <ColumnsDialog open={dialog === 'columns'} columns={meta} value={cfg.columns} onSave={(c) => set({ columns: c })} onClose={() => setDialog(null)} />
      <ExportDialog open={dialog === 'export'} what={what} views={views.map((v) => ({ id: v.id, name: v.name }))} currentViewId={view.id} buildTable={buildTable} onExported={() => undefined} onClose={() => setDialog(null)} />
      <ViewFormDialog open={dialog === 'create'} mode="create" example="My sites" summary={{ filters: conditions, sorting: cfg.sort.map((s) => `${label(s.col)} ${s.dir === 'asc' ? '↑' : '↓'}`).join(', '), grouping: cfg.group.map(label).join(' › ') }} onClose={() => setDialog(null)}
        onSubmit={async ({ name, description, isDefault }) => { const n = make(name, description, cfg); put(n, { current: n.id, work: null, ...(isDefault ? { star: n.id } : {}) }) }} />
      <ViewFormDialog open={dialog === 'edit'} mode="edit" example="My sites" initial={editing ? { name: editing.name, description: editing.description, isDefault: mem.star === editing.id } : undefined} summary={{ filters: 0, sorting: '', grouping: '' }} onClose={() => setDialog(null)}
        onSubmit={async ({ name, description, isDefault }) => { if (editing) put({ ...editing, name, description }, { star: isDefault ? editing.id : mem.star === editing.id ? '' : mem.star }) }} />
    </Stack>
  )
}
