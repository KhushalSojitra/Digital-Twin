import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTicketReads } from '../../state/TicketReadsContext'
import { SlaBreachedChip } from './SlaBreachedChip'
import { usePreference } from '../../state/PreferencesContext'
import { useInbox } from '../../state/InboxContext'
import { RELATED_LABEL } from '../../data/inbox'
import WaitingDot, { WAITING_COLOR } from './WaitingDot'
import {
  Badge,
  Box,
  Button,
  ButtonBase,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
  Alert,
} from '@mui/material'
import { PRIORITY_RANK, SCOPES, activeFilterCount, applyTicketQuery, matchesScope, type TicketFilterState, type TicketScope } from './ticketFilters'
import { PRIORITY_COLOR, PRIORITY_LABEL, STATUS_COLOR, UNASSIGNED, isUnassigned, ticketContextLabel, type Ticket } from '../../data/tickets'
import { formatDateTime } from '../../utils/format'
import { useWorkflow } from '../../state/WorkflowContext'
import { useTickets } from '../../state/TicketsContext'
import { useTicketActions } from './WorkflowActions'
import { ticketDialogPaperSx } from '../../theme/hud'
import { themeColors } from '../../theme/theme'
import TicketManagementIcon from '../../components/icons/TicketManagementIcon'
import { closeButtonSx, dialogIconSx } from '../../components/ui/figma'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded'
import EditRoundedIcon from '@mui/icons-material/EditRounded'
import VideocamRoundedIcon from '@mui/icons-material/VideocamRounded'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded'
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded'
import SwapVertRoundedIcon from '@mui/icons-material/SwapVertRounded'
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded'
import ViewQuiltRoundedIcon from '@mui/icons-material/ViewQuiltRounded'
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import IosShareRoundedIcon from '@mui/icons-material/IosShareRounded'
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded'
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded'
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded'
import UnfoldMoreRoundedIcon from '@mui/icons-material/UnfoldMoreRounded'
import UnfoldLessRoundedIcon from '@mui/icons-material/UnfoldLessRounded'
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded'
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded'
import FirstPageRoundedIcon from '@mui/icons-material/FirstPageRounded'
import LastPageRoundedIcon from '@mui/icons-material/LastPageRounded'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import EventRepeatRoundedIcon from '@mui/icons-material/EventRepeatRounded'
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import EventOutlinedIcon from '@mui/icons-material/EventOutlined'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import TicketFilters from './TicketFilters'
import TicketUpdateDot from './TicketUpdateDot'
import { TicketDeleteDialog } from './TicketMarkerMenu'
import { ScheduleTicketDialog, TicketSchedulesPanel, useTicketSchedules } from './TicketScheduling'
import { userByName } from '../../auth/users'
import { useAuth } from '../../auth/AuthContext'
import {
  allGroupKeys,
  countConditions,
  emptyFilter,
  flattenGroups,
  groupRows,
  matchesFilter,
  sortRows,
  type CellValue,
  type ColumnState,
  type ColumnType,
  type FlatItem,
  type ReportConfig,
  type SortLevel,
} from './report/reportEngine'
import { MAX_COL_WIDTH, MIN_COL_WIDTH, type ReportColumnMeta } from './report/reportTypes'
import SortDialog, { MAX_SORT_LEVELS } from './report/SortDialog'
import FilterDialog from './report/FilterDialog'
import GroupDialog from './report/GroupDialog'
import ColumnsDialog from './report/ColumnsDialog'
import ExportDialog from './report/ExportDialog'
import AuditDialog from './report/AuditDialog'
import ScheduledReportsDialog from './report/ScheduledReportsDialog'
import ViewsMenu, { ViewFormDialog } from './report/ViewsMenu'
import { reportMenuZ } from './report/ReportDialog'
import { diffConfig, logAudit, useReportSchedules, useReportViews, type AuditCategory, type ReportView } from './report/reportData'
import { downloadTable, FORMAT_LABEL, type ExportFormat, type ExportTable } from './report/exportFile'

// ------------------------------------------------------------------ columns

interface TicketColumn extends ReportColumnMeta {
  width: number
  defaultVisible: boolean
  /** Value used by filters, grouping and export. */
  value: (t: Ticket) => CellValue
  /** Value used for sorting (defaults to value). */
  sortValue?: (t: Ticket) => CellValue
  /** Text for grouping, export and grid cards. */
  text: (t: Ticket) => string
  render: (t: Ticket) => ReactNode
}

const COLUMN_ORDER: Array<{ id: string; label: string; type: ColumnType; width: number; defaultVisible: boolean; locked?: boolean }> = [
  { id: 'title', label: 'Title', type: 'text', width: 230, defaultVisible: true, locked: true },
  { id: 'description', label: 'Description', type: 'text', width: 260, defaultVisible: false },
  { id: 'type', label: 'Ticket Type', type: 'text', width: 130, defaultVisible: false },
  { id: 'status', label: 'Status', type: 'text', width: 140, defaultVisible: true },
  { id: 'priority', label: 'Priority', type: 'text', width: 110, defaultVisible: true },
  { id: 'nextAction', label: 'Next Action', type: 'text', width: 140, defaultVisible: true },
  { id: 'assignee', label: 'Assignee', type: 'text', width: 140, defaultVisible: true },
  { id: 'reporter', label: 'Reporter', type: 'text', width: 140, defaultVisible: true },
  { id: 'location', label: 'Location / Camera', type: 'text', width: 170, defaultVisible: true },
  { id: 'dueOn', label: 'Due', type: 'date', width: 150, defaultVisible: false },
  { id: 'slaBreached', label: 'SLA Breached', type: 'boolean', width: 120, defaultVisible: false },
  { id: 'subtask', label: 'Sub-task', type: 'boolean', width: 100, defaultVisible: false },
  { id: 'createdOn', label: 'Created On', type: 'date', width: 160, defaultVisible: false },
  { id: 'completedOn', label: 'Completed On', type: 'date', width: 160, defaultVisible: false },
]

const PAGE_SIZES = [10, 15, 25, 50, 100]

export const DEFAULT_REPORT_CONFIG: ReportConfig = {
  columns: COLUMN_ORDER.map((c) => ({ id: c.id, visible: c.defaultVisible, width: c.width })),
  sort: [],
  filter: emptyFilter(),
  group: [],
  layout: 'list',
  pageSize: 15,
}

/** Older saved configs may miss newer columns: append them (hidden). */
function normalizeConfig(c: ReportConfig | null | undefined): ReportConfig {
  const base = c && Array.isArray(c.columns) ? c : DEFAULT_REPORT_CONFIG
  const known = new Set(COLUMN_ORDER.map((x) => x.id))
  const cols = base.columns.filter((x) => known.has(x.id))
  for (const def of COLUMN_ORDER) if (!cols.some((x) => x.id === def.id)) cols.push({ id: def.id, visible: false, width: def.width })
  return {
    columns: cols.map((x) => (x.id === 'title' ? { ...x, visible: true } : x)),
    sort: Array.isArray(base.sort) ? base.sort.filter((s) => known.has(s.col)) : [],
    filter: base.filter?.kind === 'group' ? base.filter : emptyFilter(),
    group: Array.isArray(base.group) ? base.group.filter((g) => known.has(g)) : [],
    layout: base.layout === 'grid' ? 'grid' : 'list',
    pageSize: PAGE_SIZES.includes(base.pageSize) ? base.pageSize : 15,
  }
}

/** Why a ticket is in the Inbox: who mentioned, replied to or assigned it, with a one-line preview. */
function InboxReasonLine({ ticketId }: { ticketId: string }) {
  const { reasonFor } = useInbox()
  const reason = reasonFor(ticketId)
  if (!reason) return null
  const full = reason.preview ? `${reason.label} · ${reason.preview}` : reason.label
  return (
    <Typography noWrap title={full} sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}>
      <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
        {reason.label}
      </Box>
      {reason.preview ? ` · ${reason.preview}` : ''}
    </Typography>
  )
}

/** The ways the signed-in user is involved in a ticket (creator, assignee, watcher, ...). */
function RelatedChips({ ticketId }: { ticketId: string }) {
  const { relatedReasons } = useInbox()
  const reasons = relatedReasons(ticketId)
  if (reasons.length === 0) return null
  return (
    <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, flexWrap: 'wrap', rowGap: 0.5 }}>
      {reasons.map((reason) => (
        <Box
          key={reason}
          component="span"
          sx={(th) => ({ px: 0.75, borderRadius: '999px', fontSize: 11, fontWeight: 600, lineHeight: '18px', color: 'text.secondary', border: `1px solid ${th.palette.divider}`, bgcolor: 'action.hover' })}
        >
          {RELATED_LABEL[reason]}
        </Box>
      ))}
    </Stack>
  )
}

interface Props {
  open: boolean
  tickets: Ticket[]
  filters: TicketFilterState
  onFiltersChange: (next: TicketFilterState) => void
  hideFilters?: Array<keyof TicketFilterState>
  me: string
  canEdit: boolean
  onClose: () => void
  onOpen: (ticket: Ticket) => void
  onEdit: (ticket: Ticket) => void
  onHistory: (ticket: Ticket) => void
  onGoToLocation?: (ticket: Ticket) => void
  /** Opens the camera a ticket was raised on; only offered for camera-associated tickets. */
  onGoToCamera?: (ticket: Ticket) => void
  /** Switches the view (e.g. to Inbox from the bell); each new nonce applies once. */
  scopeRequest?: { scope: TicketScope; nonce: number } | null
  /**
   * Opened from a camera's live view: every tab (Inbox, Assigned to Me, Related… included) lists only
   * this camera's tickets (and their sub-tasks). From the Earth view every ticket is listed.
   */
  cameraScoped?: boolean
  /** Named after the title when the list is not all tickets. */
  scopeLabel?: string
}

const popoverZ = (t: { zIndex: { modal: number } }) => t.zIndex.modal + 6
const isInboxScope = (scope: TicketScope) => scope === 'inbox' || scope === 'related'
/** Views whose badge counts unread tickets rather than all tickets. */
const countsUnread = (scope: TicketScope) => scope === 'inbox' || scope === 'assigned_me'
const dayLabel = (iso: string | undefined | null) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' }) : '')

/** Session key a copied view link leaves for the dialog (see EarthModule). */
export const LINKED_VIEW_KEY = 'oe.ticketView'

function ToolIcon({ title, badge, active, onClick, children, label }: { title: string; badge?: number; active?: boolean; onClick: (e: React.MouseEvent<HTMLElement>) => void; children: ReactNode; label?: string }) {
  return (
    <Tooltip title={title}>
      <IconButton
        size="small"
        onClick={onClick}
        aria-label={label ?? title}
        color={active ? 'primary' : 'default'}
        sx={{ border: 1, borderColor: active ? 'primary.main' : 'divider', borderRadius: '10px', p: 0.75 }}
      >
        <Badge color="primary" badgeContent={badge} invisible={!badge}>
          {children}
        </Badge>
      </IconButton>
    </Tooltip>
  )
}

export default function TicketManageDialog({
  open,
  tickets,
  filters,
  onFiltersChange,
  hideFilters,
  me,
  canEdit,
  onClose,
  onOpen,
  onEdit,
  onHistory,
  onGoToLocation,
  onGoToCamera,
  scopeRequest,
  cameraScoped = false,
  scopeLabel,
}: Props) {
  const theme = useTheme()
  const isXs = useMediaQuery(theme.breakpoints.down('sm'))
  const { currentUser } = useAuth()
  const myId = currentUser?.id ?? null
  const { stateLabel, actionsFor: workflowActionsFor, mayRun, typeLabel } = useWorkflow()
  const { tickets: allTickets, loadStatus, loadError, reloadTickets, duplicateTicket } = useTickets()
  const ticketActions = useTicketActions(me)
  const [deleting, setDeleting] = useState<Ticket | null>(null)
  const [view, setView] = useState<'tickets' | 'scheduled'>('tickets')
  const [scheduling, setScheduling] = useState<Ticket | null>(null)
  const schedules = useTicketSchedules(open)
  const scheduledIds = useMemo(() => new Set(schedules.schedules.map((s) => s.sourceTicketId)), [schedules.schedules])
  const isAdmin = userByName(me)?.role === 'Administrator'
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [menu, setMenu] = useState<{ anchor: HTMLElement; ticket: Ticket } | null>(null)
  const [exportSub, setExportSub] = useState<HTMLElement | null>(null)
  const [moreEl, setMoreEl] = useState<HTMLElement | null>(null)
  const [dialog, setDialog] = useState<null | 'sort' | 'filter' | 'group' | 'columns' | 'export' | 'audit' | 'reports' | 'createView' | 'editView'>(null)
  const [editViewTarget, setEditViewTarget] = useState<ReportView | null>(null)
  const [deleteViewTarget, setDeleteViewTarget] = useState<ReportView | null>(null)
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)
  const [scope, setScope] = usePreference<TicketScope>('manage.scope', 'all', (v) => SCOPES.some((s) => s.id === v))
  const [currentViewId, setCurrentViewId] = usePreference<string>('manage.view', '', (v) => typeof v === 'string')
  const [myDefaultId, setMyDefaultId] = usePreference<string>('manage.defaultView', '', (v) => typeof v === 'string')
  const [working, setWorking] = usePreference<{ viewId: string; config: ReportConfig } | false>('manage.working', false, (v) => v === false || (!!v && typeof v.viewId === 'string' && !!v.config))
  const [auditSettings, setAuditSettings] = usePreference<Record<string, boolean>>('manage.auditSettings', {}, (v) => !!v && typeof v === 'object')
  const views = useReportViews(open, myId, DEFAULT_REPORT_CONFIG)
  const reportSchedules = useReportSchedules(open && dialog === 'reports', myId)
  const [linkedView, setLinkedView] = useState<ReportView | null>(null)
  const inbox = useInbox()
  const { hasUpdate } = useTicketReads()
  const scopeContext = useMemo(() => ({ inboxIds: inbox.inboxTicketIds, relatedIds: inbox.relatedTicketIds }), [inbox.inboxTicketIds, inbox.relatedTicketIds])

  const audit = useCallback((category: AuditCategory, action: string, detail = '') => void logAudit(myId, category, action, detail, auditSettings), [myId, auditSettings])

  const requestedScope = scopeRequest?.scope
  const requestNonce = scopeRequest?.nonce
  useEffect(() => {
    if (requestedScope === undefined) return
    setScope(requestedScope)
    setView('tickets')
    setPage(1)
    // each request is applied once per nonce; the preference setter is stable enough to omit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedScope, requestNonce])

  // A view opened from a copied link.
  useEffect(() => {
    if (!open) return
    const id = sessionStorage.getItem(LINKED_VIEW_KEY)
    if (!id) return
    sessionStorage.removeItem(LINKED_VIEW_KEY)
    void views.fetchOne(id).then((v) => {
      if (!v) {
        setToast({ ok: false, text: 'That view no longer exists.' })
        return
      }
      if (v.owner !== myId && !v.sharedDefault) setLinkedView(v)
      setCurrentViewId(v.id)
      setWorking(false)
      setView('tickets')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // ----------------------------------------------------------------- views & config
  const allViews = useMemo(() => (linkedView && !views.views.some((v) => v.id === linkedView.id) ? [...views.views, linkedView] : views.views), [views.views, linkedView])
  const sharedDefault = allViews.find((v) => v.sharedDefault)
  const currentView =
    allViews.find((v) => v.id === currentViewId) ??
    allViews.find((v) => v.id === myDefaultId) ??
    sharedDefault ??
    allViews.find((v) => v.owner === myId) ??
    null
  const savedConfig = useMemo(() => normalizeConfig(currentView?.config), [currentView])
  const config = useMemo(
    () => (working && currentView && working.viewId === currentView.id ? normalizeConfig(working.config) : savedConfig),
    [working, currentView, savedConfig],
  )
  const dirty = Boolean(currentView) && JSON.stringify(config) !== JSON.stringify(savedConfig)
  const colLabel = useCallback((id: string) => COLUMN_ORDER.find((c) => c.id === id)?.label ?? id, [])

  const applyConfig = (next: ReportConfig, log = true) => {
    if (!currentView) return
    if (log) for (const [cat, action, detail] of diffConfig(config, next, colLabel)) audit(cat, action, detail)
    setWorking({ viewId: currentView.id, config: next })
    setPage(1)
  }
  const patchConfig = (patch: Partial<ReportConfig>, log = true) => applyConfig({ ...config, ...patch }, log)

  const switchView = (v: ReportView) => {
    setCurrentViewId(v.id)
    setWorking(false)
    setExpanded(new Set())
    setPage(1)
    audit('views', 'Switched View', v.name)
  }

  // ----------------------------------------------------------------- column definitions
  const nextActionLabel = useCallback(
    (t: Ticket) => {
      const parent = t.parentTicketId ? allTickets.find((p) => p.id === t.parentTicketId) : undefined
      const actions = workflowActionsFor(t).filter((action) => mayRun(t, action.id, me, parent))
      if (actions.length === 0) return ''
      return actions.length > 1 ? `${actions[0].label} +${actions.length - 1}` : actions[0].label
    },
    [allTickets, workflowActionsFor, mayRun, me],
  )

  const dot = (color: string) => <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />

  const columns: TicketColumn[] = useMemo(() => {
    const due = (t: Ticket) => (t.additional?.dueDate ? `${t.additional.dueDate}${t.additional.dueTime ? `T${t.additional.dueTime}` : ''}` : '')
    const plain = (text: string, muted = false): ReactNode => (
      <Typography noWrap color={muted ? 'text.secondary' : 'text.primary'} sx={{ fontSize: 13 }} title={text}>
        {text || '—'}
      </Typography>
    )
    const defs: Record<string, Omit<TicketColumn, keyof ReportColumnMeta | 'width' | 'defaultVisible'>> = {
      title: {
        value: (t) => t.title,
        text: (t) => t.title,
        render: (t) => (
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
              <ButtonBase
                onClick={() => onOpen(t)}
                sx={{ minWidth: 0, textAlign: 'left', fontSize: 13.5, fontWeight: hasUpdate(t) ? 800 : 500, borderRadius: '4px', '&:hover': { color: 'primary.main' } }}
                title={t.title}
              >
                <Typography noWrap sx={{ fontSize: 'inherit', fontWeight: 'inherit', color: 'inherit' }}>
                  {t.title}
                </Typography>
              </ButtonBase>
              <WaitingDot ticketId={t.id} />
              <TicketUpdateDot ticket={t} />
              {t.slaBreached && <SlaBreachedChip compact />}
              {scheduledIds.has(t.id) && (
                <Tooltip title="Auto scheduled">
                  <EventRepeatRoundedIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                </Tooltip>
              )}
            </Stack>
            {scope === 'inbox' && <InboxReasonLine ticketId={t.id} />}
            {scope === 'related' && <RelatedChips ticketId={t.id} />}
          </Box>
        ),
      },
      description: { value: (t) => t.description ?? '', text: (t) => t.description ?? '', render: (t) => plain(t.description ?? '', true) },
      type: { value: (t) => typeLabel(t.type), text: (t) => typeLabel(t.type), render: (t) => plain(typeLabel(t.type)) },
      status: {
        value: (t) => stateLabel(t),
        text: (t) => stateLabel(t),
        render: (t) => (
          <Stack direction="row" spacing={0.875} sx={{ alignItems: 'center' }}>
            {dot(STATUS_COLOR[t.status])}
            <Typography noWrap sx={{ fontSize: 13 }}>
              {stateLabel(t)}
            </Typography>
          </Stack>
        ),
      },
      priority: {
        value: (t) => PRIORITY_LABEL[t.priority],
        sortValue: (t) => PRIORITY_RANK[t.priority],
        text: (t) => PRIORITY_LABEL[t.priority],
        render: (t) => (
          <Stack direction="row" spacing={0.875} sx={{ alignItems: 'center' }}>
            {dot(PRIORITY_COLOR[t.priority])}
            <Typography noWrap sx={{ fontSize: 13 }}>
              {PRIORITY_LABEL[t.priority]}
            </Typography>
          </Stack>
        ),
      },
      nextAction: { value: (t) => nextActionLabel(t), text: (t) => nextActionLabel(t), render: (t) => plain(nextActionLabel(t), !nextActionLabel(t)) },
      assignee: {
        value: (t) => (isUnassigned(t.assignee) ? '' : t.assignee),
        text: (t) => (isUnassigned(t.assignee) ? UNASSIGNED : t.assignee),
        render: (t) => (
          <Typography noWrap sx={{ fontSize: 13, color: isUnassigned(t.assignee) ? 'warning.main' : 'text.primary' }}>
            {isUnassigned(t.assignee) ? UNASSIGNED : t.assignee}
          </Typography>
        ),
      },
      reporter: { value: (t) => t.creator ?? '', text: (t) => t.creator ?? '', render: (t) => plain(t.creator ?? '') },
      location: { value: (t) => ticketContextLabel(t), text: (t) => ticketContextLabel(t), render: (t) => plain(ticketContextLabel(t)) },
      dueOn: {
        value: (t) => due(t),
        text: (t) => (t.additional?.dueDate ? `${dayLabel(t.additional.dueDate)}${t.additional.dueTime ? ` ${t.additional.dueTime}` : ''}` : ''),
        render: (t) => plain(t.additional?.dueDate ? `${dayLabel(t.additional.dueDate)}${t.additional.dueTime ? ` ${t.additional.dueTime}` : ''}` : '', true),
      },
      slaBreached: { value: (t) => Boolean(t.slaBreached), text: (t) => (t.slaBreached ? 'Yes' : 'No'), render: (t) => (t.slaBreached ? <SlaBreachedChip compact /> : plain('No', true)) },
      subtask: { value: (t) => Boolean(t.parentTicketId), text: (t) => (t.parentTicketId ? 'Yes' : 'No'), render: (t) => plain(t.parentTicketId ? 'Yes' : 'No', true) },
      createdOn: { value: (t) => t.createdAt, text: (t) => formatDateTime(t.createdAt), render: (t) => plain(formatDateTime(t.createdAt), true) },
      completedOn: { value: (t) => t.completedAt ?? '', text: (t) => (t.completedAt ? formatDateTime(t.completedAt) : ''), render: (t) => plain(t.completedAt ? formatDateTime(t.completedAt) : '', true) },
    }
    return COLUMN_ORDER.map((c) => ({ ...c, ...defs[c.id] }))
    // render functions read live state (hasUpdate, scope); rebuilt with them
  }, [stateLabel, typeLabel, nextActionLabel, hasUpdate, scope, scheduledIds, onOpen])

  const colById = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns])
  const valueOf = useCallback((t: Ticket, col: string) => colById.get(col)?.value(t) ?? null, [colById])
  const sortValueOf = useCallback((t: Ticket, col: string) => {
    const c = colById.get(col)
    return c ? (c.sortValue ?? c.value)(t) : null
  }, [colById])
  const typeOf = useCallback((col: string) => colById.get(col)?.type ?? 'text', [colById])
  const textOf = useCallback((t: Ticket, col: string) => colById.get(col)?.text(t) ?? '', [colById])

  // ----------------------------------------------------------------- rows
  const queried = useMemo(() => {
    const q = search.trim().toLowerCase()
    const base = applyTicketQuery(tickets, { tab: 'all', search: '', filters, me, assignedToMe: false })
    if (!q) return base
    return base.filter((t) => [t.title, t.description, t.assignee, t.creator, ticketContextLabel(t), t.zone, stateLabel(t)].some((value) => (value ?? '').toLowerCase().includes(q)))
  }, [tickets, search, filters, me, stateLabel])

  const visibleTickets = useMemo(() => {
    if (!cameraScoped) return allTickets
    const ids = new Set(tickets.map((t) => t.id))
    return allTickets.filter((t) => ids.has(t.id) || (t.parentTicketId !== undefined && ids.has(t.parentTicketId)))
  }, [cameraScoped, allTickets, tickets])
  const sourceFor = useCallback(
    (s: TicketScope) => (isInboxScope(s) ? visibleTickets : s === 'assigned_me' ? queried.concat(visibleTickets.filter((t) => t.parentTicketId && t.assignee === me)) : queried),
    [visibleTickets, queried, me],
  )
  const scopeCounts = useMemo(
    () =>
      Object.fromEntries(
        SCOPES.map((s) => [s.id, sourceFor(s.id).filter((t) => matchesScope(t, s.id, me, scopeContext)).filter((t) => !countsUnread(s.id) || hasUpdate(t)).length]),
      ) as Record<TicketScope, number>,
    [sourceFor, me, scopeContext, hasUpdate],
  )

  /** Scope → condition filter → multi-level sort (group columns sort first). */
  const pipeline = useCallback(
    (cfg: ReportConfig) => {
      const scoped = sourceFor(scope).filter((t) => matchesScope(t, scope, me, scopeContext))
      const filtered = countConditions(cfg.filter) ? scoped.filter((t) => matchesFilter(t, cfg.filter, valueOf, typeOf)) : scoped
      const levels: SortLevel[] = [...cfg.group.filter((g) => !cfg.sort.some((s) => s.col === g)).map((col) => ({ col, dir: 'asc' as const })), ...cfg.sort]
      if (levels.length === 0) return scope === 'inbox' ? [...filtered].sort((a, b) => inbox.inboxOrder(a.id) - inbox.inboxOrder(b.id)) : filtered
      return sortRows(filtered, levels, sortValueOf)
    },
    [sourceFor, scope, me, scopeContext, valueOf, typeOf, sortValueOf, inbox],
  )
  const rows = useMemo(() => pipeline(config), [pipeline, config])
  const groups = useMemo(() => groupRows(rows, config.group, textOf), [rows, config.group, textOf])
  const items: FlatItem<Ticket>[] = useMemo(
    () => (config.group.length ? flattenGroups(groups, expanded) : rows.map((row) => ({ kind: 'row' as const, row, depth: 0 }))),
    [config.group.length, groups, expanded, rows],
  )
  const pageSize = config.pageSize
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageItems = items.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const from = items.length === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const to = Math.min(currentPage * pageSize, items.length)

  const shownColumns = config.columns.filter((c) => c.visible).map((c) => ({ state: c, def: colById.get(c.id)! })).filter((c) => c.def)
  const quickCount = activeFilterCount(filters)
  const conditionCount = countConditions(config.filter)
  const meta: ReportColumnMeta[] = useMemo(() => {
    const distinct = (col: string) => [...new Set(allTickets.map((t) => textOf(t, col)).filter(Boolean))].sort()
    return columns.map((c) => ({ id: c.id, label: c.label, type: c.type, locked: c.locked, options: c.type === 'text' && ['type', 'status', 'priority', 'assignee', 'reporter', 'location', 'nextAction'].includes(c.id) ? distinct(c.id) : undefined }))
  }, [columns, allTickets, textOf])

  // ----------------------------------------------------------------- table interactions
  const headerSort = (col: string) => {
    const at = config.sort.findIndex((s) => s.col === col)
    let next: SortLevel[]
    if (at < 0) next = config.sort.length >= MAX_SORT_LEVELS ? config.sort : [...config.sort, { col, dir: 'asc' }]
    else if (config.sort[at].dir === 'asc') next = config.sort.map((s, i) => (i === at ? { ...s, dir: 'desc' } : s))
    else next = config.sort.filter((_, i) => i !== at)
    patchConfig({ sort: next })
  }
  const [dragCol, setDragCol] = useState<string | null>(null)
  const dropCol = (target: string) => {
    if (!dragCol || dragCol === target) return
    const next = [...config.columns]
    const a = next.findIndex((c) => c.id === dragCol)
    const b = next.findIndex((c) => c.id === target)
    const [item] = next.splice(a, 1)
    next.splice(b, 0, item)
    patchConfig({ columns: next })
    setDragCol(null)
  }
  const [liveWidth, setLiveWidth] = useState<{ id: string; width: number } | null>(null)
  const resizing = useRef<{ id: string; startX: number; startW: number } | null>(null)
  const startResize = (e: React.PointerEvent, c: ColumnState) => {
    e.preventDefault()
    e.stopPropagation()
    resizing.current = { id: c.id, startX: e.clientX, startW: c.width }
    const move = (ev: PointerEvent) => {
      const r = resizing.current
      if (!r) return
      setLiveWidth({ id: r.id, width: Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, Math.round(r.startW + ev.clientX - r.startX))) })
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      const r = resizing.current
      resizing.current = null
      setLiveWidth(null)
      if (!r) return
      const width = Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, Math.round(r.startW + ev.clientX - r.startX)))
      if (width !== r.startW) patchConfig({ columns: config.columns.map((x) => (x.id === r.id ? { ...x, width } : x)) })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const [tableBox, tableBoxRef] = useState<HTMLDivElement | null>(null)
  const [overflowX, setOverflowX] = useState(false)
  const [paperBox, setPaperBox] = useState<{ top: number; height: number } | null>(null)
  useEffect(() => {
    const el = tableBox
    if (!el) return
    const check = () => {
      setOverflowX(el.scrollWidth > el.clientWidth + 1)
      const paper = el.closest('.MuiDialog-paper')?.getBoundingClientRect()
      if (paper) setPaperBox((b) => (b && b.top === paper.top && b.height === paper.height ? b : { top: paper.top, height: paper.height }))
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    window.addEventListener('resize', check)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', check)
    }
  }, [tableBox])
  const widthOf = (c: ColumnState) => (liveWidth?.id === c.id ? liveWidth.width : c.width)

  const pageRowIds = pageItems.filter((i): i is { kind: 'row'; row: Ticket; depth: number } => i.kind === 'row').map((i) => i.row.id)
  const allPageSelected = pageRowIds.length > 0 && pageRowIds.every((id) => selected.has(id))
  const toggleSelect = (ids: string[], on: boolean) =>
    setSelected((s) => {
      const next = new Set(s)
      for (const id of ids) if (on) next.add(id)
      else next.delete(id)
      return next
    })
  useEffect(() => {
    if (!open) setSelected(new Set())
  }, [open])

  // ----------------------------------------------------------------- export
  const tableFor = useCallback(
    (list: Ticket[], cfg: ReportConfig, title: string): ExportTable => {
      const cols = cfg.columns.filter((c) => c.visible).map((c) => colById.get(c.id)).filter((c): c is TicketColumn => Boolean(c))
      return { title, headers: cols.map((c) => c.label), rows: list.map((t) => cols.map((c) => c.text(t))) }
    },
    [colById],
  )
  const buildTable = useCallback(
    (viewId: string) => {
      if (viewId === 'current') return tableFor(rows, config, `Tickets - ${currentView?.name ?? 'Current view'}`)
      const v = allViews.find((x) => x.id === viewId)
      const cfg = normalizeConfig(v?.config)
      return tableFor(pipeline(cfg), cfg, `Tickets - ${v?.name ?? 'View'}`)
    },
    [tableFor, rows, config, currentView, allViews, pipeline],
  )
  const exportSelected = async (format: ExportFormat) => {
    const list = rows.filter((t) => selected.has(t.id))
    const table = tableFor(list, config, `Tickets - selected (${list.length})`)
    try {
      await downloadTable(table, format)
      audit('export', 'Report Exported', `${FORMAT_LABEL[format]} · ${list.length} selected tickets`)
    } catch (e) {
      setToast({ ok: false, text: e instanceof Error ? e.message : 'Export failed.' })
    }
  }

  // ----------------------------------------------------------------- menus
  const menuTicket = menu?.ticket ?? null
  const closeMenu = () => {
    setMenu(null)
    setExportSub(null)
  }
  const menuItems = menuTicket
    ? [
        { key: 'open', label: 'View', icon: <VisibilityRoundedIcon fontSize="small" />, run: () => onOpen(menuTicket) },
        canEdit && { key: 'edit', label: 'Edit', icon: <EditRoundedIcon fontSize="small" />, run: () => onEdit(menuTicket) },
        canEdit &&
          !menuTicket.parentTicketId && {
            key: 'duplicate',
            label: 'Duplicate',
            icon: <ContentCopyRoundedIcon fontSize="small" />,
            run: () =>
              void duplicateTicket(menuTicket.id)
                .then((t) => setToast({ ok: true, text: `Created "${t.title}"` }))
                .catch((e) => setToast({ ok: false, text: e instanceof Error ? e.message : 'The ticket could not be duplicated.' })),
          },
        onGoToLocation && { key: 'location', label: 'Go to Location', icon: <MyLocationRoundedIcon fontSize="small" />, run: () => onGoToLocation(menuTicket) },
        onGoToCamera && menuTicket.cameraId && { key: 'camera', label: 'Go to Camera', icon: <VideocamRoundedIcon fontSize="small" />, run: () => onGoToCamera(menuTicket) },
        { key: 'history', label: 'History', icon: <HistoryRoundedIcon fontSize="small" />, run: () => onHistory(menuTicket) },
      ].filter(Boolean) as Array<{ key: string; label: string; icon: ReactNode; run: () => void }>
    : []
  const menuWorkflow = menuTicket && canEdit ? ticketActions.actionsFor(menuTicket) : []
  const exportCount = menuTicket ? (selected.has(menuTicket.id) ? selected.size : 1) : 0

  // ----------------------------------------------------------------- view actions
  const saveCurrent = async () => {
    if (!currentView) return
    if (currentView.owner !== myId) {
      setDialog('createView')
      return
    }
    try {
      await views.update(currentView.id, { config })
      setWorking(false)
      audit('views', 'View Updated', currentView.name)
      setToast({ ok: true, text: `Saved "${currentView.name}"` })
    } catch (e) {
      setToast({ ok: false, text: e instanceof Error ? e.message : 'The view could not be saved.' })
    }
  }
  const discard = () => {
    for (const [cat, action, detail] of diffConfig(config, savedConfig, colLabel)) audit(cat, action, detail)
    setWorking(false)
  }

  const filterSummary = config.sort.map((s) => `${colLabel(s.col)} ${s.dir === 'asc' ? '↑' : '↓'}`).join(', ')

  // ----------------------------------------------------------------- render helpers
  const groupHeader = (g: (typeof groups)[number], colSpan: number) => {
    const isOpen = expanded.has(g.key)
    const ids = g.rows.map((r) => r.id)
    const allOn = ids.every((id) => selected.has(id))
    return (
      <TableRow key={g.key} sx={{ bgcolor: 'action.hover' }}>
        <TableCell padding="checkbox" sx={{ position: 'sticky', left: 0, zIndex: 2, ...tint('rgba(128,128,128,0.08)') }}>
          <Checkbox size="small" checked={allOn} indeterminate={!allOn && ids.some((id) => selected.has(id))} onChange={(e) => toggleSelect(ids, e.target.checked)} slotProps={{ input: { 'aria-label': `Select ${g.label}` } }} />
        </TableCell>
        <TableCell colSpan={colSpan} sx={{ py: 0.75 }}>
          <ButtonBase
            onClick={() =>
              setExpanded((s) => {
                const next = new Set(s)
                if (next.has(g.key)) next.delete(g.key)
                else next.add(g.key)
                return next
              })
            }
            sx={{ pl: g.depth * 3, gap: 1, borderRadius: '6px' }}
            aria-expanded={isOpen}
          >
            {isOpen ? <KeyboardArrowDownRoundedIcon fontSize="small" /> : <ChevronRightRoundedIcon fontSize="small" />}
            <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>{g.label}</Typography>
            <Chip size="small" label={colLabel(g.col)} variant="outlined" sx={{ height: 20, fontSize: 11 }} />
            <Chip size="small" label={`${g.rows.length} item${g.rows.length === 1 ? '' : 's'}`} sx={{ height: 20, fontSize: 11, fontWeight: 600 }} />
          </ButtonBase>
        </TableCell>
      </TableRow>
    )
  }

  const card = (t: Ticket) => {
    const img = t.snapshots.before?.src
    const isSel = selected.has(t.id)
    return (
      <Box
        key={t.id}
        sx={(th) => ({
          border: 1,
          borderColor: isSel ? 'primary.main' : 'divider',
          borderRadius: '16px',
          overflow: 'hidden',
          bgcolor: 'background.paper',
          boxShadow: th.palette.mode === 'dark' ? '0 2px 10px rgba(0,0,0,0.35)' : '0 2px 10px rgba(17,20,23,0.08)',
          display: 'flex',
          flexDirection: 'column',
        })}
      >
        <ButtonBase onClick={() => onOpen(t)} sx={{ display: 'block', height: 110, bgcolor: 'action.hover', position: 'relative' }} aria-label={`Open ${t.title}`}>
          {img ? (
            <Box component="img" src={img} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', color: 'text.disabled' }}>
              <ImageOutlinedIcon />
            </Stack>
          )}
          <Box sx={{ position: 'absolute', top: 6, left: 6 }} onClick={(e) => e.stopPropagation()}>
            <Checkbox size="small" checked={isSel} onChange={(e) => toggleSelect([t.id], e.target.checked)} sx={{ bgcolor: 'background.paper', borderRadius: '6px', p: 0.25 }} slotProps={{ input: { 'aria-label': `Select ${t.title}` } }} />
          </Box>
        </ButtonBase>
        <Box sx={{ p: 1.25, flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: hasUpdate(t) ? 800 : 600, fontSize: 14, flex: 1 }} title={t.title}>
              {t.title}
            </Typography>
            <IconButton size="small" onClick={(e) => setMenu({ anchor: e.currentTarget, ticket: t })} aria-label={`Actions for ${t.title}`}>
              <MoreVertRoundedIcon fontSize="small" />
            </IconButton>
          </Stack>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', my: 0.5, flexWrap: 'wrap', rowGap: 0.5 }}>
            <Chip size="small" label={stateLabel(t)} icon={<Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: STATUS_COLOR[t.status], ml: '8px !important' }} />} sx={{ height: 22, fontSize: 11.5 }} />
            <Chip size="small" label={PRIORITY_LABEL[t.priority]} icon={<Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: PRIORITY_COLOR[t.priority], ml: '8px !important' }} />} sx={{ height: 22, fontSize: 11.5 }} variant="outlined" />
            {t.slaBreached && <SlaBreachedChip compact />}
          </Stack>
          {[
            [<PersonOutlineRoundedIcon key="a" sx={{ fontSize: 15 }} />, isUnassigned(t.assignee) ? UNASSIGNED : t.assignee],
            [<PlaceOutlinedIcon key="l" sx={{ fontSize: 15 }} />, ticketContextLabel(t)],
            [<EventOutlinedIcon key="d" sx={{ fontSize: 15 }} />, t.additional?.dueDate ? `Due ${dayLabel(t.additional.dueDate)}${t.additional.dueTime ? ` ${t.additional.dueTime}` : ''}` : `Created ${dayLabel(t.createdAt)}`],
          ].map(([icon, text], i) => (
            <Stack key={i} direction="row" spacing={0.75} sx={{ alignItems: 'center', color: 'text.secondary', minWidth: 0 }}>
              {icon}
              <Typography noWrap sx={{ fontSize: 12.5 }}>
                {text}
              </Typography>
            </Stack>
          ))}
        </Box>
        <Stack direction="row" spacing={0.5} sx={{ px: 1.25, py: 0.75, borderTop: 1, borderColor: 'divider', flexWrap: 'wrap', rowGap: 0.5 }}>
          <Chip size="small" label={typeLabel(t.type)} sx={{ height: 20, fontSize: 11 }} color="primary" variant="outlined" />
          <Chip size="small" label={t.creator || '—'} sx={{ height: 20, fontSize: 11 }} />
        </Stack>
      </Box>
    )
  }

  const scopeTab = (id: string, label: ReactNode, count: number | null, active: boolean, onClick: () => void, unread = false) => (
    <ButtonBase
      key={id}
      role="tab"
      aria-selected={active}
      onClick={onClick}
      sx={(th) => ({
        flexShrink: 0,
        gap: 0.75,
        px: 1.5,
        height: 30,
        borderRadius: '999px',
        fontSize: 13,
        fontWeight: 500,
        whiteSpace: 'nowrap',
        color: active ? '#fff' : 'text.primary',
        bgcolor: active ? 'primary.main' : 'transparent',
        border: `1px solid ${active ? th.palette.primary.main : th.palette.divider}`,
        '&:hover': { bgcolor: active ? 'primary.main' : 'action.hover' },
        '&:focus-visible': { outline: `2px solid ${th.palette.primary.main}`, outlineOffset: 2 },
      })}
    >
      {label}
      {count !== null && (
        <Box
          component="span"
          aria-label={unread ? `${count} unread` : undefined}
          sx={{
            minWidth: 20,
            px: 0.5,
            borderRadius: '999px',
            fontSize: 11.5,
            fontWeight: 600,
            lineHeight: '18px',
            textAlign: 'center',
            bgcolor: active ? 'rgba(255,255,255,0.22)' : unread && count > 0 ? WAITING_COLOR : 'action.selected',
            color: !active && unread && count > 0 ? '#1c1c1e' : undefined,
          }}
        >
          {count}
        </Box>
      )}
    </ButtonBase>
  )

  // Sticky edge columns need an opaque fill only while the table scrolls sideways; otherwise they stay
  // transparent so the dialog's gradient shows through (no white strips in the light theme).
  const tc = themeColors(theme.palette.mode)
  // Paint the dialog's own gradient, pinned to the dialog's box, so sticky cells match exactly.
  const dialogFill = {
    bgcolor: tc.paper,
    backgroundImage: `linear-gradient(180deg, ${tc.cardTop} 0%, ${tc.cardBottom} 100%)`,
    backgroundAttachment: 'fixed',
    backgroundSize: paperBox ? `100% ${paperBox.height}px` : '100% 100%',
    backgroundPosition: paperBox ? `0 ${paperBox.top}px` : '0 0',
    backgroundRepeat: 'no-repeat',
  }
  // Sticky edge cells always paint the dialog's own gradient (pinned to the dialog box), so they hide text
  // scrolling under them and still look identical to the background.
  const stickyBg = dialogFill
  const tint = (rgba: string) => ({ ...dialogFill, backgroundImage: `linear-gradient(${rgba},${rgba}), ${dialogFill.backgroundImage}` })
  const headBg = dialogFill
  const leftEdge = overflowX ? { boxShadow: (th: { palette: { divider: string } }) => `1px 0 0 ${th.palette.divider}` } : {}
  const edgeShadow = overflowX ? { boxShadow: (th: { palette: { divider: string } }) => `-1px 0 0 ${th.palette.divider}` } : {}
  const colSpan = shownColumns.length + 1

  return (
    <Dialog open={open} onClose={onClose} fullWidth fullScreen={isXs} maxWidth={false} slotProps={{ paper: { sx: ticketDialogPaperSx } }}>
      {/* header */}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1, px: { xs: 1.5, sm: 2.5 }, pt: 2, pb: 1.25 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flexShrink: 0 }}>
          <Box aria-hidden sx={(t) => ({ ...dialogIconSx(t), '& svg': { fontSize: 26 } })}>
            <TicketManagementIcon />
          </Box>
          <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600, lineHeight: 1.2 }}>
            Ticket Management{scopeLabel ? ` · ${scopeLabel}` : ''}
          </Typography>
          <Box
            sx={(th) => ({
              px: 1,
              py: 0.25,
              borderRadius: '999px',
              fontSize: 12,
              fontWeight: 600,
              color: 'primary.main',
              bgcolor: th.palette.mode === 'dark' ? 'rgba(10,132,255,0.16)' : 'rgba(10,132,255,0.1)',
              border: `1px solid ${th.palette.primary.main}55`,
            })}
          >
            Total {tickets.length}
          </Box>
        </Stack>
        <Box sx={{ flex: 1 }} />
        <IconButton onClick={onClose} aria-label="Close" sx={(t) => closeButtonSx(t)}>
          <CloseRoundedIcon />
        </IconButton>
      </Stack>

      {/* toolbar */}
      {view === 'tickets' && (
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1, px: { xs: 1.5, sm: 2.5 }, pb: 1.25 }}>
          {myId && (
            <ViewsMenu
              views={allViews}
              me={myId}
              currentId={currentView?.id ?? null}
              myDefaultId={myDefaultId || null}
              dirty={dirty}
              onSelect={switchView}
              onStar={(v) => {
                setMyDefaultId(myDefaultId === v.id ? '' : v.id)
                audit('views', 'Default Changed', myDefaultId === v.id ? 'No personal default' : v.name)
              }}
              onCreate={() => setDialog('createView')}
              onEdit={(v) => {
                setEditViewTarget(v)
                setDialog('editView')
              }}
              onCopyLink={(v) => {
                const url = `${window.location.origin}/earth?ticketView=${v.id}`
                void navigator.clipboard?.writeText(url)
                setToast({ ok: true, text: 'Link copied' })
              }}
              onClone={(v) =>
                void views
                  .create(`${v.name} (copy)`.slice(0, 50), v.description, v.id === currentView?.id ? config : normalizeConfig(v.config))
                  .then((nv) => {
                    audit('views', 'View Cloned', `${v.name} → ${nv.name}`)
                    switchView(nv)
                  })
                  .catch((e) => setToast({ ok: false, text: e instanceof Error ? e.message : 'Clone failed.' }))
              }
              onShare={(v) =>
                void views
                  .setShared(v.id, !v.sharedDefault)
                  .then(() => {
                    audit('views', 'Default Changed', v.sharedDefault ? `${v.name} no longer default for all users` : `${v.name} is the default for all users`)
                    setToast({ ok: true, text: v.sharedDefault ? 'No longer the default for all users' : `"${v.name}" is now the default for all users` })
                  })
                  .catch((e) => setToast({ ok: false, text: e instanceof Error ? e.message : 'Could not change the default.' }))
              }
              onDelete={(v) => setDeleteViewTarget(v)}
            />
          )}
          {dirty && (
            <>
              <Button size="small" variant="contained" onClick={() => void saveCurrent()} sx={{ height: 30, textTransform: 'none' }}>
                Save current view
              </Button>
              <Button size="small" variant="outlined" onClick={() => setDialog('createView')} sx={{ height: 30, textTransform: 'none' }}>
                Save new view
              </Button>
              <Button size="small" color="inherit" variant="outlined" onClick={discard} sx={{ height: 30, textTransform: 'none' }}>
                Discard
              </Button>
            </>
          )}
          {searchOpen || search ? (
            <TextField
              size="small"
              autoFocus
              placeholder="Search tickets…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              onBlur={() => !search && setSearchOpen(false)}
              sx={{ width: { xs: '100%', sm: 260 }, '& .MuiInputBase-root': { height: 32 } }}
              slotProps={{
                htmlInput: { 'aria-label': 'Search tickets' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" />
                    </InputAdornment>
                  ),
                  endAdornment: search ? (
                    <IconButton size="small" aria-label="Clear search" onClick={() => setSearch('')}>
                      <CloseRoundedIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  ) : undefined,
                },
              }}
            />
          ) : (
            <ToolIcon title="Search" onClick={() => setSearchOpen(true)}>
              <SearchRoundedIcon fontSize="small" />
            </ToolIcon>
          )}
          <ToolIcon title="Sort" badge={config.sort.length} active={config.sort.length > 0} onClick={() => setDialog('sort')}>
            <SwapVertRoundedIcon fontSize="small" />
          </ToolIcon>
          <ToolIcon title="Filter" badge={conditionCount + quickCount} active={conditionCount + quickCount > 0} onClick={() => setDialog('filter')}>
            <FilterAltRoundedIcon fontSize="small" />
          </ToolIcon>
          <ToolIcon title="Show/Hide Columns" label="Show/Hide Columns" onClick={() => setDialog('columns')}>
            <ViewQuiltRoundedIcon fontSize="small" />
          </ToolIcon>
          {config.group.length > 0 && (
            <ToolIcon
              title={expanded.size ? 'Collapse all groups' : 'Expand all groups'}
              onClick={() => setExpanded(expanded.size ? new Set() : new Set(allGroupKeys(groups)))}
            >
              {expanded.size ? <UnfoldLessRoundedIcon fontSize="small" /> : <UnfoldMoreRoundedIcon fontSize="small" />}
            </ToolIcon>
          )}
          <Box sx={{ flex: 1 }} />
          <Stack direction="row" sx={{ border: 1, borderColor: 'divider', borderRadius: '10px', overflow: 'hidden' }}>
            {(['list', 'grid'] as const).map((layout) => (
              <Tooltip key={layout} title={layout === 'list' ? 'List view' : 'Grid view'}>
                <IconButton
                  size="small"
                  aria-label={layout === 'list' ? 'List view' : 'Grid view'}
                  aria-pressed={config.layout === layout}
                  onClick={() => config.layout !== layout && patchConfig({ layout }, false)}
                  sx={{ borderRadius: 0, p: 0.75, bgcolor: config.layout === layout ? 'primary.main' : undefined, color: config.layout === layout ? 'primary.contrastText' : undefined, '&:hover': { bgcolor: config.layout === layout ? 'primary.main' : 'action.hover' } }}
                >
                  {layout === 'list' ? <ViewListRoundedIcon fontSize="small" /> : <GridViewRoundedIcon fontSize="small" />}
                </IconButton>
              </Tooltip>
            ))}
          </Stack>
          <Tooltip title="More actions">
            <IconButton size="small" aria-label="More actions" onClick={(e) => setMoreEl(e.currentTarget)}>
              <MoreVertRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      )}

      {/* view tabs (unchanged behaviour) */}
      <Stack
        direction="row"
        spacing={0.75}
        role="tablist"
        aria-label="Ticket views"
        sx={{ px: { xs: 1.5, sm: 2.5 }, pb: 1.25, overflowX: 'auto', flexShrink: 0, '&::-webkit-scrollbar': { display: 'none' }, scrollbarWidth: 'none' }}
      >
        {SCOPES.map((s) =>
          scopeTab(s.id, s.label, scopeCounts[s.id], view === 'tickets' && scope === s.id, () => {
            setScope(s.id)
            setView('tickets')
            setPage(1)
          }, countsUnread(s.id)),
        )}
        {scopeTab(
          'scheduled',
          <>
            <EventRepeatRoundedIcon sx={{ fontSize: 16 }} />
            Scheduled
          </>,
          tickets.filter((t) => scheduledIds.has(t.id)).length,
          view === 'scheduled',
          () => setView('scheduled'),
        )}
      </Stack>

      {view === 'scheduled' ? (
        <TicketSchedulesPanel schedules={schedules.schedules} status={schedules.status} tickets={tickets} me={me} isAdmin={isAdmin} onChanged={() => void schedules.reload()} onOpenTicket={onOpen} />
      ) : (
        <>
          {config.layout === 'list' ? (
            <TableContainer ref={tableBoxRef} sx={{ flex: 1, minHeight: 0, borderTop: 1, borderColor: 'divider' }}>
              <Table stickyHeader size="small" sx={{ tableLayout: 'fixed', minWidth: '100%', width: 48 + 64 + shownColumns.reduce((n, c) => n + widthOf(c.state), 0) }}>
                <colgroup>
                  <col style={{ width: 48 }} />
                  {shownColumns.map(({ state }) => (
                    <col key={state.id} style={{ width: widthOf(state) }} />
                  ))}
                  <col style={{ width: 64 }} />
                </colgroup>
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox" sx={{ position: 'sticky', left: 0, zIndex: 4, ...headBg, ...leftEdge }}>
                      <Checkbox
                        size="small"
                        checked={allPageSelected}
                        indeterminate={!allPageSelected && pageRowIds.some((id) => selected.has(id))}
                        onChange={(e) => toggleSelect(pageRowIds, e.target.checked)}
                        slotProps={{ input: { 'aria-label': 'Select all tickets on this page' } }}
                      />
                    </TableCell>
                    {shownColumns.map(({ state, def }) => {
                      const si = config.sort.findIndex((s) => s.col === state.id)
                      return (
                        <TableCell
                          key={state.id}
                          draggable
                          onDragStart={() => setDragCol(state.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => dropCol(state.id)}
                          onDragEnd={() => setDragCol(null)}
                          sx={{
                            position: 'relative',
                            py: 1,
                            px: 1.5,
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: 'text.secondary',
                            whiteSpace: 'nowrap',
                            ...headBg,
                            cursor: 'grab',
                            opacity: dragCol === state.id ? 0.5 : 1,
                            userSelect: 'none',
                          }}
                        >
                          <ButtonBase onClick={() => headerSort(state.id)} sx={{ gap: 0.5, maxWidth: '100%', fontSize: 'inherit', fontWeight: 'inherit', color: si >= 0 ? 'text.primary' : 'inherit' }} title={`Sort by ${def.label}`}>
                            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {def.label}
                            </Box>
                            {si >= 0 && (
                              <>
                                {config.sort[si].dir === 'asc' ? <ArrowUpwardRoundedIcon sx={{ fontSize: 14 }} /> : <ArrowDownwardRoundedIcon sx={{ fontSize: 14 }} />}
                                {config.sort.length > 1 && (
                                  <Box component="span" sx={{ minWidth: 16, height: 16, borderRadius: '50%', bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 10, display: 'grid', placeItems: 'center' }}>
                                    {si + 1}
                                  </Box>
                                )}
                              </>
                            )}
                          </ButtonBase>
                          <Box
                            role="separator"
                            aria-label={`Resize ${def.label}`}
                            onPointerDown={(e) => startResize(e, state)}
                            onClick={(e) => e.stopPropagation()}
                            sx={{ position: 'absolute', right: 0, top: 6, bottom: 6, width: 8, cursor: 'col-resize', '&::after': { content: '""', position: 'absolute', right: 3, top: 0, bottom: 0, width: 2, borderRadius: 1, bgcolor: 'divider' }, '&:hover::after': { bgcolor: 'primary.main' } }}
                          />
                        </TableCell>
                      )
                    })}
                    <TableCell align="right" sx={{ position: 'sticky', right: 0, zIndex: 3, pr: { xs: 1.5, sm: 2.5 }, py: 1, fontSize: 12.5, fontWeight: 600, color: 'text.secondary', whiteSpace: 'nowrap', ...headBg, width: 64, ...edgeShadow }}>
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pageItems.map((item) => {
                    if (item.kind === 'group') return groupHeader(item.group, colSpan)
                    const t = item.row
                    const isSel = selected.has(t.id)
                    return (
                      <TableRow key={t.id} hover selected={isSel}>
                        <TableCell padding="checkbox" sx={{ position: 'sticky', left: 0, zIndex: 2, ...(isSel ? tint('rgba(10,132,255,0.10)') : stickyBg), ...leftEdge, '.MuiTableRow-hover:hover > &': tint('rgba(128,128,128,0.08)') }}>
                          <Checkbox size="small" checked={isSel} onChange={(e) => toggleSelect([t.id], e.target.checked)} slotProps={{ input: { 'aria-label': `Select ${t.title}` } }} />
                        </TableCell>
                        {shownColumns.map(({ state, def }, index) => (
                          <TableCell key={state.id} sx={{ py: 1.125, px: 1.5, pl: index === 0 && item.depth ? 1.5 + item.depth * 2.5 : 1.5, overflow: 'hidden' }}>
                            {def.render(t)}
                          </TableCell>
                        ))}
                        <TableCell
                          align="right"
                          sx={{
                            position: 'sticky',
                            right: 0,
                            py: 0.5,
                            pr: { xs: 1, sm: 2 },
                            zIndex: 2,
                            ...(isSel ? tint('rgba(10,132,255,0.10)') : stickyBg),
                            ...edgeShadow,
                            '.MuiTableRow-hover:hover > &': tint('rgba(128,128,128,0.08)'),
                          }}
                        >
                          <IconButton size="small" aria-label={`Actions for ${t.title}`} aria-haspopup="menu" onClick={(e) => setMenu({ anchor: e.currentTarget, ticket: t })}>
                            <MoreHorizRoundedIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              {emptyState()}
            </TableContainer>
          ) : (
            <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', borderTop: 1, borderColor: 'divider', p: { xs: 1.5, sm: 2 } }}>
              <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>
                {pageItems.map((item) =>
                  item.kind === 'group' ? (
                    <Stack key={item.group.key} direction="row" spacing={1} sx={{ gridColumn: '1 / -1', alignItems: 'center', pl: item.group.depth * 2, mt: 0.5 }}>
                      <ButtonBase
                        onClick={() =>
                          setExpanded((s) => {
                            const next = new Set(s)
                            if (next.has(item.group.key)) next.delete(item.group.key)
                            else next.add(item.group.key)
                            return next
                          })
                        }
                        sx={{ gap: 1, borderRadius: '6px' }}
                      >
                        {expanded.has(item.group.key) ? <KeyboardArrowDownRoundedIcon fontSize="small" /> : <ChevronRightRoundedIcon fontSize="small" />}
                        <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{item.group.label}</Typography>
                        <Chip size="small" label={`${item.group.rows.length} items`} sx={{ height: 20, fontSize: 11 }} />
                      </ButtonBase>
                    </Stack>
                  ) : (
                    card(item.row)
                  ),
                )}
              </Box>
              {emptyState()}
            </Box>
          )}

          {/* footer */}
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 1, px: { xs: 1.5, sm: 2.5 }, py: 1, borderTop: 1, borderColor: 'divider' }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              {selected.size > 0 && (
                <Typography variant="body2" sx={{ fontSize: 13, color: 'primary.main', fontWeight: 600 }}>
                  {selected.size} selected{' '}
                  <ButtonBase onClick={() => setSelected(new Set())} sx={{ fontSize: 12, fontWeight: 700, ml: 0.5, color: 'text.secondary' }}>
                    CLEAR
                  </ButtonBase>
                </Typography>
              )}
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: 13 }}>
                {config.group.length ? `${rows.length} ticket${rows.length === 1 ? '' : 's'} in ${groups.length} group${groups.length === 1 ? '' : 's'} · ${from}–${to} of ${items.length} rows` : `${from}–${to} of ${rows.length}`}
              </Typography>
            </Stack>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
              <IconButton size="small" disabled={currentPage <= 1} onClick={() => setPage(1)} aria-label="First page">
                <FirstPageRoundedIcon fontSize="small" />
              </IconButton>
              <IconButton size="small" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} aria-label="Previous page">
                <ChevronLeftRoundedIcon fontSize="small" />
              </IconButton>
              <Typography variant="body2" sx={{ fontSize: 13, px: 0.5 }}>
                Page <b>{currentPage}</b> of {pageCount}
              </Typography>
              <IconButton size="small" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)} aria-label="Next page">
                <ChevronRightRoundedIcon fontSize="small" />
              </IconButton>
              <IconButton size="small" disabled={currentPage >= pageCount} onClick={() => setPage(pageCount)} aria-label="Last page">
                <LastPageRoundedIcon fontSize="small" />
              </IconButton>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: 13 }}>
                Rows per page
              </Typography>
              <Select
                size="small"
                value={pageSize}
                onChange={(e) => patchConfig({ pageSize: Number(e.target.value) }, false)}
                inputProps={{ 'aria-label': 'Rows per page' }}
                MenuProps={{ sx: { zIndex: popoverZ } }}
                sx={{ fontSize: 13, '& .MuiSelect-select': { py: 0.5 } }}
              >
                {PAGE_SIZES.map((size) => (
                  <MenuItem key={size} value={size} sx={{ fontSize: 13 }}>
                    {size}
                  </MenuItem>
                ))}
              </Select>
            </Stack>
          </Stack>
        </>
      )}

      {/* More actions */}
      <Menu open={Boolean(moreEl)} anchorEl={moreEl} onClose={() => setMoreEl(null)} sx={{ zIndex: popoverZ }} slotProps={{ paper: { sx: { minWidth: 220, borderRadius: '14px' } } }}>
        {[
          { key: 'export', label: 'Export', icon: <IosShareRoundedIcon fontSize="small" />, d: 'export' as const },
          { key: 'group', label: 'Grouping', icon: <AccountTreeRoundedIcon fontSize="small" />, d: 'group' as const },
          { key: 'audit', label: 'Audit History', icon: <HistoryRoundedIcon fontSize="small" />, d: 'audit' as const },
          { key: 'reports', label: 'Scheduled Reports', icon: <ScheduleRoundedIcon fontSize="small" />, d: 'reports' as const },
        ].map((m) => (
          <MenuItem
            key={m.key}
            onClick={() => {
              setMoreEl(null)
              setDialog(m.d)
            }}
          >
            <ListItemIcon>{m.icon}</ListItemIcon>
            <ListItemText>{m.label}</ListItemText>
            {m.key === 'group' && config.group.length > 0 && <Chip size="small" label={config.group.length} sx={{ height: 18, fontSize: 11 }} />}
          </MenuItem>
        ))}
      </Menu>

      {/* row menu */}
      <Menu
        open={Boolean(menu)}
        anchorEl={menu?.anchor}
        onClose={closeMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ zIndex: popoverZ }}
        slotProps={{ paper: { sx: { minWidth: 210, borderRadius: '12px' } } }}
      >
        {menuItems.map((item) => (
          <MenuItem
            key={item.key}
            dense
            onClick={() => {
              closeMenu()
              item.run()
            }}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText>{item.label}</ListItemText>
          </MenuItem>
        ))}
        {menuWorkflow.length > 0 && <Divider component="li" />}
        {menuWorkflow.map((action) => (
          <MenuItem
            key={action.id}
            dense
            onClick={() => {
              closeMenu()
              if (menuTicket) ticketActions.run(menuTicket, action)
            }}
          >
            <ListItemText inset>{action.label}</ListItemText>
          </MenuItem>
        ))}
        {canEdit && menuTicket && !menuTicket.parentTicketId && <Divider component="li" />}
        {canEdit && menuTicket && !menuTicket.parentTicketId && (
          <MenuItem
            dense
            onClick={() => {
              closeMenu()
              if (scheduledIds.has(menuTicket.id)) setView('scheduled')
              else setScheduling(menuTicket)
            }}
          >
            <ListItemIcon>
              <EventRepeatRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{scheduledIds.has(menuTicket.id) ? 'View auto schedule' : 'Consider for auto scheduling'}</ListItemText>
          </MenuItem>
        )}
        <Divider component="li" />
        <MenuItem dense onClick={(e) => setExportSub(e.currentTarget)} aria-haspopup="menu">
          <ListItemIcon>
            <IosShareRoundedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Export Selected ({exportCount})</ListItemText>
          <ChevronRightRoundedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
        </MenuItem>
        {canEdit && menuTicket && <Divider component="li" />}
        {canEdit && menuTicket && (
          <MenuItem
            dense
            onClick={() => {
              closeMenu()
              setDeleting(menuTicket)
            }}
            sx={{ color: 'error.main' }}
          >
            <ListItemIcon sx={{ color: 'inherit' }}>
              <DeleteOutlineRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        )}
      </Menu>
      <Menu
        open={Boolean(exportSub)}
        anchorEl={exportSub}
        onClose={() => setExportSub(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ zIndex: reportMenuZ }}
        slotProps={{ paper: { sx: { minWidth: 150, borderRadius: '12px' } } }}
      >
        {(['xlsx', 'json', 'pdf'] as ExportFormat[]).map((f) => (
          <MenuItem
            key={f}
            dense
            onClick={() => {
              const t = menuTicket
              closeMenu()
              if (t && !selected.has(t.id)) {
                const table = tableFor([t], config, `Ticket - ${t.title}`)
                void downloadTable(table, f).then(() => audit('export', 'Report Exported', `${FORMAT_LABEL[f]} · 1 ticket`))
              } else void exportSelected(f)
            }}
          >
            {f === 'xlsx' ? 'Excel' : f.toUpperCase()}
          </MenuItem>
        ))}
      </Menu>

      {/* dialogs */}
      <SortDialog open={dialog === 'sort'} columns={meta} value={config.sort} onSave={(sort) => patchConfig({ sort })} onClose={() => setDialog(null)} />
      <FilterDialog
        open={dialog === 'filter'}
        columns={meta}
        value={config.filter}
        onSave={(filter) => patchConfig({ filter })}
        onClose={() => setDialog(null)}
        quickCount={quickCount}
        quickFilters={<TicketFilters value={filters} onChange={(next) => { onFiltersChange(next); setPage(1) }} hide={hideFilters} />}
      />
      <GroupDialog
        open={dialog === 'group'}
        columns={meta}
        value={config.group}
        onSave={(group) => {
          patchConfig({ group })
          setExpanded(new Set())
        }}
        onClose={() => setDialog(null)}
      />
      <ColumnsDialog open={dialog === 'columns'} columns={meta} value={config.columns} onSave={(cols) => patchConfig({ columns: cols })} onClose={() => setDialog(null)} />
      <ExportDialog
        open={dialog === 'export'}
        views={allViews.map((v) => ({ id: v.id, name: v.name }))}
        currentViewId={currentView?.id ?? ''}
        buildTable={buildTable}
        onExported={(format, table) => audit('export', 'Report Exported', `${FORMAT_LABEL[format]} · ${table.rows.length} tickets · ${table.title.replace(/^Tickets - /, '')}`)}
        onClose={() => setDialog(null)}
      />
      <AuditDialog open={dialog === 'audit'} me={me} settings={auditSettings} onSettings={setAuditSettings} onClose={() => setDialog(null)} />
      <ScheduledReportsDialog
        open={dialog === 'reports'}
        items={reportSchedules.items}
        loaded={reportSchedules.loaded}
        views={views.views.filter((v) => v.owner === myId || v.sharedDefault).map((v) => ({ id: v.id, name: v.name }))}
        scopes={SCOPES.map((s) => ({ id: s.id, label: s.label }))}
        myEmail={currentUser?.email ?? ''}
        onCreate={async (s) => {
          await reportSchedules.create(s)
          audit('schedules', 'Schedule Created', s.name)
        }}
        onUpdate={async (id, s) => {
          await reportSchedules.update(id, s)
          audit('schedules', 'Schedule Updated', s.name)
        }}
        onToggle={async (s) => {
          await reportSchedules.setActive(s.id, !s.active)
          audit('schedules', 'Schedule Updated', `${s.name} ${s.active ? 'paused' : 'resumed'}`)
        }}
        onDelete={async (s) => {
          await reportSchedules.remove(s.id)
          audit('schedules', 'Schedule Deleted', s.name)
        }}
        onClose={() => setDialog(null)}
      />
      <ViewFormDialog
        open={dialog === 'createView'}
        mode="create"
        summary={{ filters: conditionCount, sorting: filterSummary, grouping: config.group.map(colLabel).join(' › ') }}
        onSubmit={async ({ name, description, isDefault }) => {
          const v = await views.create(name, description, config)
          audit('views', 'View Created', name)
          if (isDefault) setMyDefaultId(v.id)
          setCurrentViewId(v.id)
          setWorking(false)
        }}
        onClose={() => setDialog(null)}
      />
      <ViewFormDialog
        open={dialog === 'editView'}
        mode="edit"
        initial={editViewTarget ? { name: editViewTarget.name, description: editViewTarget.description, isDefault: myDefaultId === editViewTarget.id } : undefined}
        summary={{ filters: 0, sorting: '', grouping: '' }}
        onSubmit={async ({ name, description, isDefault }) => {
          if (!editViewTarget) return
          await views.update(editViewTarget.id, { name, description })
          audit('views', 'View Updated', name)
          if (isDefault && myDefaultId !== editViewTarget.id) setMyDefaultId(editViewTarget.id)
          if (!isDefault && myDefaultId === editViewTarget.id) setMyDefaultId('')
        }}
        onClose={() => {
          setDialog(null)
          setEditViewTarget(null)
        }}
      />
      <Dialog open={Boolean(deleteViewTarget)} onClose={() => setDeleteViewTarget(null)} sx={{ zIndex: reportMenuZ }} slotProps={{ paper: { sx: { borderRadius: '18px', p: 1 } } }}>
        <Box sx={{ p: 2, maxWidth: 380 }}>
          <Typography sx={{ fontSize: 18, fontWeight: 600, mb: 1 }}>Delete view?</Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            "{deleteViewTarget?.name}" will be deleted. Scheduled reports using it fall back to your first view.
          </Typography>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            <Button onClick={() => setDeleteViewTarget(null)}>Cancel</Button>
            <Button
              color="error"
              variant="contained"
              onClick={() => {
                const v = deleteViewTarget
                setDeleteViewTarget(null)
                if (!v) return
                void views
                  .remove(v.id)
                  .then(() => {
                    audit('views', 'View Deleted', v.name)
                    if (myDefaultId === v.id) setMyDefaultId('')
                    if (currentView?.id === v.id) {
                      setCurrentViewId('')
                      setWorking(false)
                    }
                  })
                  .catch((e) => setToast({ ok: false, text: e instanceof Error ? e.message : 'Delete failed.' }))
              }}
            >
              Delete
            </Button>
          </Stack>
        </Box>
      </Dialog>

      <TicketDeleteDialog ticket={deleting} onClose={() => setDeleting(null)} />
      {ticketActions.dialog}
      <ScheduleTicketDialog ticket={scheduling} onClose={() => setScheduling(null)} onCreated={() => void schedules.reload()} />
      <Snackbar open={Boolean(toast)} autoHideDuration={3500} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ zIndex: reportMenuZ }}>
        <Alert severity={toast?.ok ? 'success' : 'error'} onClose={() => setToast(null)} variant="filled">
          {toast?.text}
        </Alert>
      </Snackbar>
    </Dialog>
  )

  function emptyState() {
    if (rows.length > 0) return null
    if (loadStatus === 'loading')
      return (
        <Stack role="status" spacing={1.5} sx={{ py: 5, alignItems: 'center' }}>
          <CircularProgress size={22} aria-label="Loading tickets" />
          <Typography variant="body2" color="text.secondary">
            Loading tickets…
          </Typography>
        </Stack>
      )
    if (loadStatus === 'error')
      return (
        <Stack role="alert" spacing={1.5} sx={{ py: 5, px: 2, alignItems: 'center', textAlign: 'center' }}>
          <Typography variant="body2" color="error">
            Tickets could not be loaded{loadError ? `: ${loadError}` : '.'}
          </Typography>
          <Button size="small" variant="outlined" onClick={reloadTickets}>
            Try again
          </Button>
        </Stack>
      )
    return (
      <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
        {tickets.length === 0
          ? 'There are no tickets yet.'
          : scope === 'inbox'
            ? 'You are all caught up. Nothing is waiting on you.'
            : scope === 'related'
              ? 'No tickets are related to you yet.'
              : 'No tickets match these filters.'}
      </Typography>
    )
  }
}
