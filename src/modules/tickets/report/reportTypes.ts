import type { ColumnType } from './reportEngine'

/** What dialogs need to know about a column. */
export interface ReportColumnMeta {
  id: string
  label: string
  type: ColumnType
  /** Always visible (cannot be hidden). */
  locked?: boolean
  /** Suggested values for the filter value box (e.g. statuses, people). */
  options?: string[]
}

export const MIN_COL_WIDTH = 60
export const MAX_COL_WIDTH = 800
