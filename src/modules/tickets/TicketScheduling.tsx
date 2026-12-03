import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import PauseRoundedIcon from '@mui/icons-material/PauseRounded'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import { supabase } from '../../supabaseClient'
import { getDbToken } from '../../dbToken'
import { postTicketAction } from '../../auth/authApi'
import { userName } from '../../auth/users'
import type { Ticket } from '../../data/tickets'

export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface TicketSchedule {
  id: string
  sourceTicketId: string
  createdBy: string
  frequency: Frequency
  weekday: number | null
  monthDay: number | null
  monthLast: boolean
  month: number | null
  deadlineDays: number
  deadlineHours: number
  active: boolean
  lastRunOn: string | null
  nextRunOn: string | null
  runCount: number
  lastError: string | null
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const layerZ = (t: { zIndex: { modal: number } }) => t.zIndex.modal + 8
const menuZ = (t: { zIndex: { modal: number } }) => t.zIndex.modal + 10

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export function describeFrequency(s: Pick<TicketSchedule, 'frequency' | 'weekday' | 'monthDay' | 'monthLast' | 'month'>) {
  switch (s.frequency) {
    case 'daily':
      return 'Every day'
    case 'weekly':
      return `Every ${WEEKDAYS[s.weekday ?? 0]}`
    case 'monthly':
      return s.monthLast ? 'Last day of every month' : `${ordinal(s.monthDay ?? 1)} of every month`
    case 'yearly':
      return `Every year on ${s.monthDay ?? 1} ${MONTHS[(s.month ?? 1) - 1]}`
  }
}

export function describeDeadline(days: number, hours: number) {
  const parts = []
  if (days) parts.push(`${days} day${days === 1 ? '' : 's'}`)
  if (hours) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`)
  return parts.join(' ') || '—'
}

function formatDay(iso: string | null) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

function fromRow(row: Record<string, unknown>): TicketSchedule {
  return {
    id: String(row.id),
    sourceTicketId: String(row.source_ticket_id),
    createdBy: String(row.created_by),
    frequency: row.frequency as Frequency,
    weekday: (row.weekday as number | null) ?? null,
    monthDay: (row.month_day as number | null) ?? null,
    monthLast: Boolean(row.month_last),
    month: (row.month as number | null) ?? null,
    deadlineDays: Number(row.deadline_days ?? 0),
    deadlineHours: Number(row.deadline_hours ?? 0),
    active: Boolean(row.active),
    lastRunOn: (row.last_run_on as string | null) ?? null,
    nextRunOn: (row.next_run_on as string | null) ?? null,
    runCount: Number(row.run_count ?? 0),
    lastError: (row.last_error as string | null) ?? null,
  }
}

/** Schedules are read straight from the database (no server call); mutations go through /api/tickets. */
export function useTicketSchedules(enabled: boolean) {
  const [schedules, setSchedules] = useState<TicketSchedule[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')

  const reload = useCallback(async () => {
    setStatus((s) => (s === 'ready' ? s : 'loading'))
    const token = await getDbToken()
    if (!token) {
      setStatus('error')
      return
    }
    const { data, error } = await supabase.from('ticket_schedules').select('*').order('created_at', { ascending: false })
    if (error) {
      setStatus('error')
      return
    }
    setSchedules((data ?? []).map((row) => fromRow(row as Record<string, unknown>)))
    setStatus('ready')
  }, [])

  useEffect(() => {
    if (enabled) void reload()
  }, [enabled, reload])

  return { schedules, status, reload }
}

// ---------------------------------------------------------------- create dialog

/** Height of the frequency options area: fits the tallest (yearly: 2 rows of months + 4 rows of dates). */
const OPTIONS_HEIGHT = 276

/** In-place picker: a grid of small toggle cells (used instead of dropdowns so nothing opens outside the popup). */
function PickGrid<T extends string | number>({
  columns,
  options,
  value,
  onChange,
}: {
  columns: number
  options: { value: T; label: string; title?: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <Box role="radiogroup" sx={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 0.5 }}>
      {options.map((o) => {
        const selected = o.value === value
        return (
          <Box
            key={String(o.value)}
            component="button"
            type="button"
            role="radio"
            aria-checked={selected}
            title={o.title}
            onClick={() => onChange(o.value)}
            sx={(t) => ({
              height: 32,
              borderRadius: '8px',
              border: 1,
              borderColor: selected ? 'primary.main' : 'divider',
              bgcolor: selected ? 'primary.main' : 'transparent',
              color: selected ? 'primary.contrastText' : 'text.primary',
              font: 'inherit',
              fontSize: 13,
              fontWeight: selected ? 600 : 500,
              cursor: 'pointer',
              transition: 'background-color 120ms, border-color 120ms',
              '&:hover': { borderColor: selected ? 'primary.main' : 'text.secondary', bgcolor: selected ? 'primary.main' : t.palette.action.hover },
              '&:focus-visible': { outline: `2px solid ${t.palette.primary.main}`, outlineOffset: 1 },
            })}
          >
            {o.label}
          </Box>
        )
      })}
    </Box>
  )
}

export function ScheduleTicketDialog({ ticket, onClose, onCreated }: { ticket: Ticket | null; onClose: () => void; onCreated: () => void }) {
  const [frequency, setFrequency] = useState<Frequency>('daily')
  const [weekday, setWeekday] = useState(1)
  const [monthDay, setMonthDay] = useState<number | 'last'>(1)
  const [month, setMonth] = useState(1)
  const [yearDay, setYearDay] = useState(1)
  const [days, setDays] = useState('1')
  const [hours, setHours] = useState('0')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!ticket) return
    setFrequency('daily')
    setWeekday(1)
    setMonthDay(1)
    setMonth(1)
    setYearDay(1)
    setDays('1')
    setHours('0')
    setError(null)
    setSaving(false)
  }, [ticket])

  const d = Math.max(0, Math.floor(Number(days) || 0))
  const h = Math.max(0, Math.floor(Number(hours) || 0))
  const deadlineInvalid = d > 365 || h > 23 || d * 24 + h <= 0
  const maxYearDay = DAYS_IN_MONTH[month - 1]

  const rule = {
    frequency,
    weekday,
    monthDay: frequency === 'yearly' ? yearDay : monthDay === 'last' ? null : monthDay,
    monthLast: frequency === 'monthly' && monthDay === 'last',
    month,
  }

  const submit = async () => {
    if (!ticket || deadlineInvalid) return
    setSaving(true)
    setError(null)
    try {
      await postTicketAction({
        action: 'schedule_create',
        ticketId: ticket.id,
        schedule: {
          frequency,
          ...(frequency === 'weekly' ? { weekday } : {}),
          ...(frequency === 'monthly' ? (monthDay === 'last' ? { monthLast: true } : { monthDay }) : {}),
          ...(frequency === 'yearly' ? { month, monthDay: yearDay } : {}),
          deadlineDays: d,
          deadlineHours: h,
        },
      })
      onCreated()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The schedule could not be saved.')
      setSaving(false)
    }
  }

  const note = [
    `${describeFrequency(rule)} at 12:00 AM a new ticket is created with the same details and assignee${deadlineInvalid ? '.' : `, due ${describeDeadline(d, h)} later.`}`,
    frequency === 'monthly' && typeof monthDay === 'number' && monthDay > 28
      ? `In months without the ${ordinal(monthDay)}, the ticket is created on the last day.`
      : '',
  ].filter(Boolean)

  return (
    <Dialog
      open={Boolean(ticket)}
      onClose={saving ? undefined : onClose}
      maxWidth={false}
      sx={{ zIndex: layerZ }}
      slotProps={{ paper: { sx: { width: 'min(460px, calc(100vw - 32px))' } } }}
    >
      <DialogTitle sx={{ pb: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box component="span" sx={{ flex: 1 }}>
          Auto scheduling
        </Box>
        <Tooltip
          placement="bottom-end"
          slotProps={{ popper: { sx: { zIndex: menuZ } }, tooltip: { sx: { maxWidth: 300, fontSize: 13, lineHeight: 1.45, p: 1.25 } } }}
          title={
            <Stack spacing={0.75}>
              {note.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </Stack>
          }
        >
          <IconButton size="small" aria-label="How this schedule runs" sx={{ color: 'text.secondary' }}>
            <InfoOutlinedIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }} noWrap title={ticket?.title}>
          {ticket?.title}
        </Typography>

        <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
          Frequency
        </Typography>
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          value={frequency}
          onChange={(_, v: Frequency | null) => v && setFrequency(v)}
          sx={{ mb: 2 }}
        >
          <ToggleButton value="daily">Daily</ToggleButton>
          <ToggleButton value="weekly">Weekly</ToggleButton>
          <ToggleButton value="monthly">Monthly</ToggleButton>
          <ToggleButton value="yearly">Yearly</ToggleButton>
        </ToggleButtonGroup>

        {/* Fixed height: the popup keeps one size for every frequency. Choices are picked in place (no dropdowns). */}
        <Box sx={{ height: OPTIONS_HEIGHT, mb: 2, display: 'flex', flexDirection: 'column' }}>
          {frequency === 'daily' && (
            <Box
              sx={{
                flex: 1,
                display: 'grid',
                placeItems: 'center',
                textAlign: 'center',
                borderRadius: '12px',
                border: '1px dashed',
                borderColor: 'divider',
                color: 'text.secondary',
                px: 2,
              }}
            >
              <Typography variant="body2">A new ticket is created every day at 12:00 AM.</Typography>
            </Box>
          )}

          {frequency === 'weekly' && (
            <>
              <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                Day of week
              </Typography>
              <PickGrid
                columns={7}
                options={WEEKDAYS.map((name, i) => ({ value: i, label: name.slice(0, 3), title: name }))}
                value={weekday}
                onChange={setWeekday}
              />
            </>
          )}

          {frequency === 'monthly' && (
            <>
              <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                Date of month
              </Typography>
              <PickGrid<number | 'last'>
                columns={8}
                options={[
                  ...Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1), title: ordinal(i + 1) })),
                  { value: 'last', label: 'Last', title: 'Last day of the month' },
                ]}
                value={monthDay}
                onChange={setMonthDay}
              />
            </>
          )}

          {frequency === 'yearly' && (
            <>
              <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                Month
              </Typography>
              <PickGrid
                columns={6}
                options={MONTHS.map((name, i) => ({ value: i + 1, label: name.slice(0, 3), title: name }))}
                value={month}
                onChange={(m) => {
                  setMonth(m)
                  setYearDay((d0) => Math.min(d0, DAYS_IN_MONTH[m - 1]))
                }}
              />
              <Typography variant="subtitle2" sx={{ mt: 1.5, mb: 0.75 }}>
                Date
              </Typography>
              <PickGrid
                columns={8}
                options={Array.from({ length: maxYearDay }, (_, i) => ({ value: i + 1, label: String(i + 1), title: `${i + 1} ${MONTHS[month - 1]}` }))}
                value={yearDay}
                onChange={setYearDay}
              />
            </>
          )}
        </Box>

        <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
          Deadline after creation
        </Typography>
        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            type="number"
            label="Days"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            slotProps={{ htmlInput: { min: 0, max: 365 } }}
            sx={{ flex: 1 }}
          />
          <TextField
            size="small"
            type="number"
            label="Hours"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            slotProps={{ htmlInput: { min: 0, max: 23 } }}
            sx={{ flex: 1 }}
          />
        </Stack>
        <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5, minHeight: 20, visibility: deadlineInvalid ? 'visible' : 'hidden' }}>
          Enter 0–365 days and 0–23 hours, and at least 1 hour in total.
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={saving || deadlineInvalid}>
          {saving ? 'Saving…' : 'Schedule'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Scheduled tab

export function TicketSchedulesPanel({
  schedules,
  status,
  tickets,
  me,
  isAdmin,
  onChanged,
  onOpenTicket,
}: {
  schedules: TicketSchedule[]
  status: 'idle' | 'loading' | 'ready' | 'error'
  /** Tickets the current view may show (camera-scoped from a live view). */
  tickets: Ticket[]
  me: string
  isAdmin: boolean
  onChanged: () => void
  onOpenTicket: (ticket: Ticket) => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<TicketSchedule | null>(null)
  const byId = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets])
  const rows = schedules.filter((s) => byId.has(s.sourceTicketId))

  const run = async (s: TicketSchedule, op: 'pause' | 'resume' | 'delete') => {
    setBusy(s.id)
    setError(null)
    try {
      await postTicketAction({ action: 'schedule_update', scheduleId: s.id, op })
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The schedule could not be changed.')
    } finally {
      setBusy(null)
    }
  }

  if (status === 'loading' || status === 'idle') {
    return (
      <Stack role="status" spacing={1.5} sx={{ py: 5, alignItems: 'center', flex: 1 }}>
        <CircularProgress size={22} aria-label="Loading schedules" />
      </Stack>
    )
  }
  if (status === 'error') {
    return (
      <Stack role="alert" spacing={1.5} sx={{ py: 5, alignItems: 'center', flex: 1 }}>
        <Typography variant="body2" color="error">
          Schedules could not be loaded.
        </Typography>
        <Button size="small" variant="outlined" onClick={onChanged}>
          Try again
        </Button>
      </Stack>
    )
  }

  return (
    <TableContainer sx={{ flex: 1, minHeight: 0, borderTop: 1, borderColor: 'divider' }}>
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ m: 1.5 }}>
          {error}
        </Alert>
      )}
      <Table stickyHeader size="small">
        <TableHead>
          <TableRow>
            {['Ticket', 'Repeats', 'Deadline', 'Next ticket', 'Last created', 'Scheduled by', 'Status', ''].map((label, i) => (
              <TableCell
                key={label || 'actions'}
                align={i === 7 ? 'right' : 'left'}
                sx={{ pl: i === 0 ? { xs: 1.5, sm: 2.5 } : 1.5, fontSize: 12.5, fontWeight: 600, color: 'text.secondary', whiteSpace: 'nowrap', bgcolor: 'background.paper' }}
              >
                {label}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((s) => {
            const ticket = byId.get(s.sourceTicketId)!
            const creator = userName(s.createdBy)
            const mayChange = isAdmin || creator === me
            return (
              <TableRow key={s.id} hover>
                <TableCell sx={{ pl: { xs: 1.5, sm: 2.5 }, maxWidth: 260 }}>
                  <Typography
                    noWrap
                    component="button"
                    onClick={() => onOpenTicket(ticket)}
                    sx={{ all: 'unset', cursor: 'pointer', fontSize: 13.5, fontWeight: 500, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', '&:hover': { textDecoration: 'underline' } }}
                  >
                    {ticket.title}
                  </Typography>
                </TableCell>
                <TableCell sx={{ fontSize: 13, whiteSpace: 'nowrap' }}>{describeFrequency(s)}</TableCell>
                <TableCell sx={{ fontSize: 13, whiteSpace: 'nowrap' }}>{describeDeadline(s.deadlineDays, s.deadlineHours)}</TableCell>
                <TableCell sx={{ fontSize: 13, whiteSpace: 'nowrap' }}>{s.active ? `${formatDay(s.nextRunOn)}, 12:00 AM` : '—'}</TableCell>
                <TableCell sx={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                  {s.lastError ? (
                    <Tooltip title={s.lastError}>
                      <Typography component="span" color="error" sx={{ fontSize: 13 }}>
                        Failed {formatDay(s.lastRunOn)}
                      </Typography>
                    </Tooltip>
                  ) : s.runCount > 0 ? (
                    `${formatDay(s.lastRunOn)} (${s.runCount} total)`
                  ) : (
                    'Not yet'
                  )}
                </TableCell>
                <TableCell sx={{ fontSize: 13, whiteSpace: 'nowrap' }}>{creator}</TableCell>
                <TableCell>
                  <Chip size="small" label={s.active ? 'Active' : 'Paused'} color={s.active ? 'success' : 'default'} variant={s.active ? 'filled' : 'outlined'} />
                </TableCell>
                <TableCell align="right" sx={{ pr: { xs: 1, sm: 2 }, whiteSpace: 'nowrap' }}>
                  {mayChange && (
                    <>
                      <Tooltip title={s.active ? 'Pause' : 'Resume'}>
                        <span>
                          <IconButton size="small" disabled={busy === s.id} onClick={() => run(s, s.active ? 'pause' : 'resume')} aria-label={s.active ? 'Pause schedule' : 'Resume schedule'}>
                            {s.active ? <PauseRoundedIcon fontSize="small" /> : <PlayArrowRoundedIcon fontSize="small" />}
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <span>
                          <IconButton size="small" disabled={busy === s.id} onClick={() => setDeleting(s)} aria-label="Delete schedule" sx={{ color: 'error.main' }}>
                            <DeleteOutlineRoundedIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      {rows.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 5, px: 2, textAlign: 'center' }}>
          No tickets are auto scheduled yet. Use a ticket's Actions menu → Consider for auto scheduling.
        </Typography>
      )}

      <Dialog open={Boolean(deleting)} onClose={() => setDeleting(null)} maxWidth="xs" sx={{ zIndex: layerZ }}>
        <DialogTitle>Delete schedule?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            No more tickets will be created for "{deleting ? byId.get(deleting.sourceTicketId)?.title : ''}". Tickets already created are kept.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              const s = deleting
              setDeleting(null)
              if (s) void run(s, 'delete')
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </TableContainer>
  )
}
