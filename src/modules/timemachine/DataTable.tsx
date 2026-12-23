import { useDeferredValue, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { alpha, Autocomplete, Badge, Box, Button, Chip, InputAdornment, ListItemText, Menu, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TableSortLabel, TextField, Typography } from '@mui/material'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded'
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded'
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import SwapVertRoundedIcon from '@mui/icons-material/SwapVertRounded'
import ViewColumnOutlinedIcon from '@mui/icons-material/ViewColumnOutlined'
import { TOKENS, cardShadow } from '../../theme/graphite'
import { usePreference } from '../../state/PreferencesContext'
import ColumnsDialog from '../tickets/report/ColumnsDialog'
import FilterDialog from '../tickets/report/FilterDialog'
import GroupDialog from '../tickets/report/GroupDialog'
import SortDialog from '../tickets/report/SortDialog'
import { downloadTable, FORMAT_LABEL, type ExportFormat } from '../tickets/report/exportFile'
import { allGroupKeys, countConditions, emptyFilter, flattenGroups, groupRows, matchesFilter, sortRows, type CellValue, type ColumnType, type FlatItem, type ReportConfig } from '../tickets/report/reportEngine'
import type { ReportColumnMeta } from '../tickets/report/reportTypes'
import { IconBtn } from './tmWizard'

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
  /** Remembers columns, sort, group and filter under this name. */
  id: string
  cols: Col<R>[]
  rows: R[]
  rowKey: (r: R) => string
  onOpen?: (r: R) => void
  actions?: (r: R) => ReactNode
  /** Width kept for the actions column. */
  actionsWidth?: number
  /** Columns that get their own filter box above the table. */
  quick?: string[]
  sort?: ReportConfig['sort']
  group?: string[]
  /** Extra controls on a group's heading. */
  groupActions?: (col: string, rows: R[]) => ReactNode
  left?: ReactNode
  right?: ReactNode
  empty: ReactNode
  /** Space used above and below the table, so it fills the screen. */
  offset?: number
  title: string
}

const isConfig = (v: unknown): v is ReportConfig | null => v === null || (typeof v === 'object' && !Array.isArray(v) && Array.isArray((v as ReportConfig).columns))
/** "All cities", "All statuses" */
const many = (w: string) => (/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /s$/.test(w) ? `${w}es` : `${w}s`)
/** The buttons of a row stay in view when a wide table is scrolled sideways. */
const stay = { position: 'sticky', right: 0, zIndex: 1, bgcolor: 'background.paper' } as const
const PAGES = [50, 100, 250, 500]

/**
 * The list view of Time Machine: made for hundreds of floors and thousands of walks. It uses the filter, sort, group,
 * column and export parts of the ticket reports, so both work the same way.
 */
export function DataTable<R>({ id, cols, rows, rowKey, onOpen, actions, actionsWidth = 60, quick = [], sort = [], group = [], groupActions, left, right, empty, offset = 330, title }: Props<R>) {
  const base: ReportConfig = { columns: cols.map((c) => ({ id: c.id, visible: !c.hidden, width: c.width ?? 130 })), sort, filter: emptyFilter(), group, layout: 'list', pageSize: 100 }
  const [saved, setSaved] = usePreference<ReportConfig | null>(`tm.table.${id}`, null, isConfig)
  // Columns can come and go (own work types), so the remembered set is matched with today's.
  const known = (saved?.columns ?? []).filter((c) => cols.some((x) => x.id === c.id))
  const has = (c: string) => cols.some((x) => x.id === c)
  const cfg: ReportConfig = saved ? { ...saved, columns: [...known, ...base.columns.filter((c) => !known.some((k) => k.id === c.id))], sort: saved.sort.filter((s) => has(s.col)), group: saved.group.filter(has) } : base
  const set = (patch: Partial<ReportConfig>) => { setSaved({ ...cfg, ...patch }); setPage(0) }

  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [page, setPage] = useState(0)
  const [shut, setShut] = useState<ReadonlySet<string>>(new Set())
  const [dialog, setDialog] = useState<'filter' | 'sort' | 'group' | 'columns' | null>(null)
  const [save, setSave] = useState<HTMLElement | null>(null)

  const by = useMemo(() => new Map(cols.map((c) => [c.id, c])), [cols])
  const value = (r: R, c: string) => by.get(c)?.value(r) ?? null
  const order = (r: R, c: string) => { const x = by.get(c); return x ? (x.sort ?? x.value)(r) : null }
  const text = (r: R, c: string) => { const x = by.get(c); if (!x) return ''; if (x.text) return x.text(r); const v = x.value(r); return v === null ? '' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v) }
  const type = (c: string) => by.get(c)?.type ?? 'text'

  const lists = useMemo(() => Object.fromEntries(quick.map((c) => [c, [...new Map([...rows].sort((a, b) => { const x = order(a, c), y = order(b, c); return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true }) }).map((r) => [text(r, c), 1])).keys()].filter(Boolean)])), [rows, cols]) // eslint-disable-line react-hooks/exhaustive-deps
  const typed = useDeferredValue(q)
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = rows.filter((r) => Object.entries(picked).every(([c, v]) => !v.length || v.includes(text(r, c)))
    && (!words.length || (() => { const all = cols.filter((c) => !c.visual).map((c) => text(r, c.id)).join(' ').toLowerCase(); return words.every((w) => all.includes(w)) })())
    && matchesFilter(r, cfg.filter, value, type))
  const sorted = sortRows(found, [...cfg.group.filter((g) => !cfg.sort.some((s) => s.col === g)).map((col) => ({ col, dir: 'asc' as const })), ...cfg.sort], order)
  const groups = groupRows(sorted, cfg.group, text)
  const items: FlatItem<R>[] = cfg.group.length ? flattenGroups(groups, new Set(allGroupKeys(groups).filter((k) => !shut.has(k)))) : sorted.map((row) => ({ kind: 'row', row, depth: 0 }))
  const pages = Math.max(1, Math.ceil(items.length / cfg.pageSize))
  const at = Math.min(page, pages - 1)
  const shown = items.slice(at * cfg.pageSize, (at + 1) * cfg.pageSize)
  const columns = cfg.columns.filter((c) => c.visible).map((c) => ({ ...c, def: by.get(c.id)! }))
  const meta: ReportColumnMeta[] = cols.filter((c) => !c.visual || dialog === 'columns').map((c) => ({ id: c.id, label: c.label, type: c.type ?? 'text', options: dialog === 'filter' && (c.type ?? 'text') === 'text' ? [...new Set(rows.map((r) => text(r, c.id)).filter(Boolean))].slice(0, 300) : undefined }))
  const conditions = countConditions(cfg.filter)
  const filtered = conditions > 0 || words.length > 0 || Object.values(picked).some((v) => v.length)
  const clear = () => { setQ(''); setPicked({}); set({ filter: emptyFilter() }) }
  const headSort = (c: string) => { const now = cfg.sort.length === 1 && cfg.sort[0].col === c ? cfg.sort[0].dir : null; set({ sort: now === 'asc' ? [{ col: c, dir: 'desc' }] : now === 'desc' ? sort : [{ col: c, dir: 'asc' }] }) }
  const download = (f: ExportFormat) => { setSave(null); const cs = columns.filter((c) => !c.def.visual); void downloadTable({ title, headers: cs.map((c) => c.def.label), rows: sorted.map((r) => cs.map((c) => text(r, c.id))) }, f) }
  const tool = (label: string, icon: ReactNode, n: number, on: () => void) => <IconBtn label={n ? `${label} (${n})` : label} active={n > 0} onClick={on}><Badge badgeContent={n} color="secondary" sx={{ '& .MuiBadge-badge': { top: -4, right: -4 } }}>{icon}</Badge></IconBtn>

  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField size="small" placeholder="Search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} sx={{ width: 200 }} slotProps={{ htmlInput: { 'aria-label': `Search ${title}` }, input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> } }} />
        {quick.filter((c) => lists[c].length > 1).map((c) => (
          <Autocomplete key={c} multiple size="small" limitTags={1} disableCloseOnSelect options={lists[c]} value={picked[c] ?? []} onChange={(_, v) => { setPicked({ ...picked, [c]: v }); setPage(0) }} sx={{ width: 190 }}
            renderValue={(v, get) => v.slice(0, 1).map((x, i) => { const { key, ...rest } = get({ index: i }); return <Chip key={key} {...rest} size="small" label={v.length > 1 ? `${v.length} chosen` : x} onDelete={undefined} sx={{ maxWidth: 110 }} /> })}
            renderInput={(p) => <TextField {...p} placeholder={(picked[c] ?? []).length ? '' : `All ${many(by.get(c)!.label.toLowerCase())}`} slotProps={{ ...p.slotProps, htmlInput: { ...p.slotProps?.htmlInput, 'aria-label': `Filter by ${by.get(c)!.label.toLowerCase()}` } }} />} />
        ))}
        {left}
        <Box sx={{ flex: 1 }} />
        {filtered && <Button size="small" onClick={clear}>Clear filters</Button>}
        {tool('Filter', <FilterAltOutlinedIcon />, conditions, () => setDialog('filter'))}
        {tool('Sort', <SwapVertRoundedIcon />, 0, () => setDialog('sort'))}
        {tool('Group', <AccountTreeOutlinedIcon />, 0, () => setDialog('group'))}
        {tool('Columns', <ViewColumnOutlinedIcon />, 0, () => setDialog('columns'))}
        <IconBtn label="Download this list" onClick={(e) => setSave(e.currentTarget)}><DownloadRoundedIcon /></IconBtn>
        {right}
      </Stack>
      <Box sx={(t) => ({ borderRadius: `${TOKENS.radius.lg}px`, boxShadow: cardShadow(t.palette.mode), bgcolor: 'background.paper', overflow: 'hidden' })}>
        <Box sx={{ overflow: 'auto', maxHeight: `max(320px, calc(100vh - ${offset}px))` }}>
          <Table size="small" stickyHeader sx={{ tableLayout: 'fixed', width: '100%', minWidth: columns.reduce((n, c) => n + c.width, 0) + (actions ? actionsWidth : 0), '& td, & th': { px: 1.25, py: 0.25, height: 36, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, '& th': { textOverflow: 'clip' } }}>
            <TableHead>
              <TableRow>
                {columns.map((c) => { const s = cfg.sort.find((x) => x.col === c.id); return <TableCell key={c.id} sx={{ width: c.width }} sortDirection={s?.dir}>{c.def.visual ? c.def.label : <TableSortLabel active={!!s} direction={s?.dir ?? 'asc'} onClick={() => headSort(c.id)}>{c.def.label}</TableSortLabel>}</TableCell> })}
                {actions && <TableCell sx={{ width: actionsWidth, right: 0, zIndex: 3 }} />}
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((x) => {
                if (x.kind === 'group') {
                  const g = x.group, open = !shut.has(g.key)
                  const toggle = () => { const n = new Set(shut); if (open) n.add(g.key); else n.delete(g.key); setShut(n) }
                  return (
                    <TableRow key={g.key} sx={(t) => ({ bgcolor: alpha(t.palette.text.primary, 0.05) })}>
                      <TableCell colSpan={columns.length + (actions ? 1 : 0)}>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', pl: g.depth * 2.5 }}>
                          <IconBtn label={open ? `Close ${g.label}` : `Open ${g.label}`} onClick={toggle}><ExpandMoreRoundedIcon sx={{ transform: open ? 'none' : 'rotate(-90deg)', transition: 'transform 140ms' }} /></IconBtn>
                          <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{g.label}</Typography>
                          <Typography variant="body2" color="textSecondary" sx={{ pl: 0.5, flex: 1 }}>{g.rows.length}</Typography>
                          {groupActions?.(g.col, g.rows)}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  )
                }
                const r = x.row
                return (
                  <TableRow key={rowKey(r)} hover onClick={onOpen && (() => onOpen(r))} tabIndex={onOpen ? 0 : undefined} onKeyDown={onOpen && ((e: KeyboardEvent) => { if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(r) })} sx={{ cursor: onOpen ? 'pointer' : undefined }}>
                    {columns.map((c, n) => <TableCell key={c.id} title={c.def.render ? undefined : text(r, c.id)} sx={{ pl: n ? undefined : `${10 + x.depth * 20}px !important` }}>{c.def.render ? c.def.render(r) : text(r, c.id) || '—'}</TableCell>)}
                    {actions && <TableCell onClick={(e) => e.stopPropagation()} sx={stay}><Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end', alignItems: 'center' }}>{actions(r)}</Stack></TableCell>}
                  </TableRow>
                )
              })}
              {!found.length && <TableRow><TableCell colSpan={columns.length + 1} sx={{ py: '40px !important', textAlign: 'center' }}>{rows.length ? 'Nothing matches these filters.' : empty}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 1.5, height: 40, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="body2" color="textSecondary" sx={{ flex: 1 }}>{found.length === rows.length ? rows.length.toLocaleString() : `${found.length.toLocaleString()} of ${rows.length.toLocaleString()}`}{pages > 1 ? ` · page ${at + 1} of ${pages}` : ''}</Typography>
          {items.length > PAGES[0] && <TextField select size="small" variant="standard" value={cfg.pageSize} onChange={(e) => set({ pageSize: Number(e.target.value) })} slotProps={{ htmlInput: { 'aria-label': 'Rows per page' }, input: { disableUnderline: true } }}>{PAGES.map((n) => <MenuItem key={n} value={n}>{n} rows</MenuItem>)}</TextField>}
          {pages > 1 && <><IconBtn label="Previous page" disabled={!at} onClick={() => setPage(at - 1)}><ChevronLeftRoundedIcon /></IconBtn><IconBtn label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}><ChevronRightRoundedIcon /></IconBtn></>}
        </Stack>
      </Box>
      <Menu anchorEl={save} open={!!save} onClose={() => setSave(null)}>{(['xlsx', 'pdf'] as ExportFormat[]).map((f) => <MenuItem key={f} onClick={() => download(f)}><ListItemText>{FORMAT_LABEL[f]}</ListItemText></MenuItem>)}</Menu>
      <FilterDialog open={dialog === 'filter'} columns={meta} value={cfg.filter} onSave={(filter) => set({ filter })} onClose={() => setDialog(null)} />
      <SortDialog open={dialog === 'sort'} columns={meta} value={cfg.sort} onSave={(s) => set({ sort: s })} onClose={() => setDialog(null)} />
      <GroupDialog open={dialog === 'group'} columns={meta} value={cfg.group} onSave={(g) => set({ group: g })} onClose={() => setDialog(null)} />
      <ColumnsDialog open={dialog === 'columns'} columns={meta} value={cfg.columns} onSave={(c) => set({ columns: c })} onClose={() => setDialog(null)} />
    </Stack>
  )
}
