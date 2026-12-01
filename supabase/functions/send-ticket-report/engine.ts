/**
 * Report engine for Ticket Management: filter tree, multi-level sort and grouping over plain rows.
 * No imports, so the scheduled-report edge function (supabase/functions/send-ticket-report) uses a copy.
 */

export type ColumnType = 'text' | 'number' | 'date' | 'boolean'
export type CellValue = string | number | boolean | null

export type FilterOp =
  | 'equals'
  | 'contains'
  | 'starts_with'
  | 'ends_with'
  | 'gt'
  | 'lt'
  | 'gte'
  | 'lte'
  | 'is_true'
  | 'is_false'
  | 'is_empty'
  | 'is_not_empty'

export interface FilterCondition {
  kind: 'cond'
  id: string
  col: string
  op: FilterOp
  value: string
}
export interface FilterGroup {
  kind: 'group'
  id: string
  combinator: 'and' | 'or'
  children: FilterNode[]
}
export type FilterNode = FilterCondition | FilterGroup

export interface SortLevel {
  col: string
  dir: 'asc' | 'desc'
}

export interface ColumnState {
  id: string
  visible: boolean
  width: number
}

export interface ReportConfig {
  columns: ColumnState[]
  sort: SortLevel[]
  filter: FilterGroup
  group: string[]
  layout: 'list' | 'grid'
  pageSize: number
}

export const OP_LABEL: Record<FilterOp, string> = {
  equals: 'Equals',
  contains: 'Contains',
  starts_with: 'Starts with',
  ends_with: 'Ends with',
  gt: 'Greater than',
  lt: 'Less than',
  gte: 'At least',
  lte: 'At most',
  is_true: 'Is true',
  is_false: 'Is false',
  is_empty: 'Is empty',
  is_not_empty: 'Is not empty',
}

export const OPS_FOR: Record<ColumnType, FilterOp[]> = {
  text: ['equals', 'contains', 'starts_with', 'ends_with', 'is_empty', 'is_not_empty'],
  number: ['equals', 'gt', 'lt', 'gte', 'lte', 'is_empty', 'is_not_empty'],
  date: ['equals', 'gt', 'lt', 'gte', 'lte', 'is_empty', 'is_not_empty'],
  boolean: ['is_true', 'is_false'],
}

export const opNeedsValue = (op: FilterOp) => !['is_true', 'is_false', 'is_empty', 'is_not_empty'].includes(op)

export const emptyFilter = (): FilterGroup => ({ kind: 'group', id: 'root', combinator: 'and', children: [] })

export function countConditions(node: FilterNode): number {
  return node.kind === 'cond' ? 1 : node.children.reduce((n, c) => n + countConditions(c), 0)
}

const isEmpty = (v: CellValue) => v === null || v === undefined || v === ''

function dayKey(v: CellValue): string {
  if (isEmpty(v)) return ''
  const s = String(v)
  return s.length >= 10 ? s.slice(0, 10) : s
}

function testCondition(c: FilterCondition, type: ColumnType, v: CellValue): boolean {
  if (c.op === 'is_empty') return isEmpty(v)
  if (c.op === 'is_not_empty') return !isEmpty(v)
  if (type === 'boolean') return c.op === 'is_true' ? v === true : v !== true
  if (!opNeedsValue(c.op)) return true
  const raw = c.value.trim()
  if (raw === '') return true // an unfinished condition does not filter
  if (isEmpty(v)) return false
  if (type === 'number') {
    const a = Number(v)
    const b = Number(raw)
    if (Number.isNaN(b)) return true
    switch (c.op) {
      case 'equals':
        return a === b
      case 'gt':
        return a > b
      case 'lt':
        return a < b
      case 'gte':
        return a >= b
      case 'lte':
        return a <= b
      default:
        return true
    }
  }
  if (type === 'date') {
    const a = dayKey(v)
    const b = raw.slice(0, 10)
    switch (c.op) {
      case 'equals':
        return a === b
      case 'gt':
        return a > b
      case 'lt':
        return a < b
      case 'gte':
        return a >= b
      case 'lte':
        return a <= b
      default:
        return true
    }
  }
  const a = String(v).toLowerCase()
  const b = raw.toLowerCase()
  switch (c.op) {
    case 'equals':
      return a === b
    case 'contains':
      return a.includes(b)
    case 'starts_with':
      return a.startsWith(b)
    case 'ends_with':
      return a.endsWith(b)
    default:
      return true
  }
}

export type ValueOf<R> = (row: R, col: string) => CellValue
export type TypeOf = (col: string) => ColumnType

export function matchesFilter<R>(row: R, node: FilterNode, value: ValueOf<R>, type: TypeOf): boolean {
  if (node.kind === 'cond') {
    if (!node.col) return true
    return testCondition(node, type(node.col), value(row, node.col))
  }
  const active = node.children.filter((c) => c.kind === 'group' ? countConditions(c) > 0 : Boolean(c.col))
  if (active.length === 0) return true
  return node.combinator === 'and'
    ? active.every((c) => matchesFilter(row, c, value, type))
    : active.some((c) => matchesFilter(row, c, value, type))
}

export function compareValues(a: CellValue, b: CellValue): number {
  const ae = isEmpty(a)
  const be = isEmpty(b)
  if (ae && be) return 0
  if (ae) return 1 // empty values last
  if (be) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(b) - Number(a)
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
}

export function sortRows<R>(rows: R[], levels: SortLevel[], value: ValueOf<R>): R[] {
  if (levels.length === 0) return rows
  return [...rows].sort((x, y) => {
    for (const level of levels) {
      const c = compareValues(value(x, level.col), value(y, level.col))
      if (c !== 0) return level.dir === 'asc' ? c : -c
    }
    return 0
  })
}

export interface GroupNode<R> {
  key: string
  col: string
  label: string
  depth: number
  rows: R[]
  children: GroupNode<R>[]
}

export function groupRows<R>(rows: R[], cols: string[], label: (row: R, col: string) => string, depth = 0, prefix = ''): GroupNode<R>[] {
  if (cols.length === 0) return []
  const [col, ...rest] = cols
  const buckets = new Map<string, R[]>()
  for (const row of rows) {
    const l = label(row, col) || '—'
    const list = buckets.get(l)
    if (list) list.push(row)
    else buckets.set(l, [row])
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => (a === '—' ? 1 : b === '—' ? -1 : a.localeCompare(b, undefined, { numeric: true })))
    .map(([l, list]) => {
      const key = `${prefix}${col}=${l}`
      return { key, col, label: l, depth, rows: list, children: groupRows(list, rest, label, depth + 1, `${key}|`) }
    })
}

export type FlatItem<R> = { kind: 'group'; group: GroupNode<R> } | { kind: 'row'; row: R; depth: number }

/** Group headers and the rows of expanded groups, in display order. */
export function flattenGroups<R>(groups: GroupNode<R>[], expanded: ReadonlySet<string>): FlatItem<R>[] {
  const out: FlatItem<R>[] = []
  for (const g of groups) {
    out.push({ kind: 'group', group: g })
    if (!expanded.has(g.key)) continue
    if (g.children.length > 0) out.push(...flattenGroups(g.children, expanded))
    else for (const row of g.rows) out.push({ kind: 'row', row, depth: g.depth + 1 })
  }
  return out
}

export function allGroupKeys<R>(groups: GroupNode<R>[]): string[] {
  return groups.flatMap((g) => [g.key, ...allGroupKeys(g.children)])
}
