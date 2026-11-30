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
  MenuItem,
  Select,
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

  const selectProps = { size: 'small' as const, MenuProps: { sx: { zIndex: menuZ }, slotProps: { paper: { sx: { maxHeight: 300 } } } } }

  return (
    <Dialog open={Boolean(ticket)} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs" sx={{ zIndex: layerZ }}>
      <DialogTitle sx={{ pb: 0.5 }}>Auto scheduling</DialogTitle>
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

        {frequency === 'weekly' && (
          <Stack sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
              Day of week
            </Typography>
            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', rowGap: 0.5 }}>
              {WEEKDAYS.map((name, i) => (
                <Chip
                  key={name}
                  label={name.slice(0, 3)}
                  color={weekday === i ? 'primary' : 'default'}
                  variant={weekday === i ? 'filled' : 'outlined'}
                  onClick={() => setWeekday(i)}
                  aria-pressed={weekday === i}
                />
              ))}
            </Stack>
          </Stack>
        )}

        {frequency === 'monthly' && (
          <Stack sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
              Date of month
            </Typography>
            <Select {...selectProps} value={String(monthDay)} onChange={(e) => setMonthDay(e.target.value === 'last' ? 'last' : Number(e.target.value))}>
              {Array.from({ length: 31 }, (_, i) => (
                <MenuItem key={i + 1} value={String(i + 1)}>
                  {ordinal(i + 1)}
                </MenuItem>
              ))}
              <MenuItem value="last">Last day of the month</MenuItem>
            </Select>
            {typeof monthDay === 'number' && monthDay > 28 && (
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                In months without the {ordinal(monthDay)}, the ticket is created on the last day.
              </Typography>
            )}
          </Stack>
        )}

        {frequency === 'yearly' && (
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Stack sx={{ flex: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                Month
              </Typography>
              <Select
                {...selectProps}
                value={month}
                onChange={(e) => {
                  const m = Number(e.target.value)
                  setMonth(m)
                  setYearDay((d0) => Math.min(d0, DAYS_IN_MONTH[m - 1]))
                }}
              >
                {MONTHS.map((name, i) => (
                  <MenuItem key={name} value={i + 1}>
                    {name}
                  </MenuItem>
                ))}
              </Select>
            </Stack>
            <Stack sx={{ flex: 1 }}>
              <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                Date
              </Typography>
              <Select {...selectProps} value={yearDay} onChange={(e) => setYearDay(Number(e.target.value))}>
                {Array.from({ length: maxYearDay }, (_, i) => (
                  <MenuItem key={i + 1} value={i + 1}>
                    {i + 1}
                  </MenuItem>
                ))}
              </Select>
            </Stack>
          </Stack>
        )}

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
        {deadlineInvalid && (
          <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
            Enter 0–365 days and 0–23 hours, and at least 1 hour in total.
          </Typography>
        )}

        <Box sx={{ mt: 2, p: 1.25, borderRadius: '10px', bgcolor: 'action.hover' }}>
          <Typography variant="body2">
            {describeFrequency(rule)} at 12:00 AM a new ticket is created with the same details and assignee
            {deadlineInvalid ? '.' : `, due ${describeDeadline(d, h)} later.`}
          </Typography>
        </Box>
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
