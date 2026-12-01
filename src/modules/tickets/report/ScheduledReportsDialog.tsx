import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import EditRoundedIcon from '@mui/icons-material/EditRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import PauseRoundedIcon from '@mui/icons-material/PauseRounded'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import NotificationsOffOutlinedIcon from '@mui/icons-material/NotificationsOffOutlined'
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded'
import { ReportDialog, reportMenuZ } from './ReportDialog'
import { FORMAT_LABEL, type ExportFormat } from './exportFile'
import type { ReportSchedule, ScheduleInput } from './reportData'

const menuProps = { MenuProps: { sx: { zIndex: reportMenuZ }, slotProps: { paper: { sx: { maxHeight: 300 } } } } }
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function describeReportSchedule(s: Pick<ReportSchedule, 'frequency' | 'weekday' | 'monthDay' | 'hour' | 'minute'>) {
  const h12 = s.hour % 12 || 12
  const time = `${String(h12).padStart(2, '0')}:${String(s.minute).padStart(2, '0')} ${s.hour < 12 ? 'AM' : 'PM'}`
  const when = s.frequency === 'daily' ? 'Daily' : s.frequency === 'weekly' ? `Every ${WEEKDAYS[s.weekday ?? 1]}` : `Monthly on day ${s.monthDay ?? 1}`
  return `${when} · ${time}`
}

const blank = (): ScheduleInput => ({ name: '', frequency: 'daily', weekday: 1, monthDay: 1, hour: 9, minute: 0, format: 'xlsx', viewId: null, scope: 'all', recipients: [] })

export default function ScheduledReportsDialog({
  open,
  items,
  loaded,
  views,
  scopes,
  myEmail,
  onCreate,
  onUpdate,
  onToggle,
  onDelete,
  onClose,
}: {
  open: boolean
  items: ReportSchedule[]
  loaded: boolean
  views: Array<{ id: string; name: string }>
  scopes: Array<{ id: string; label: string }>
  myEmail: string
  onCreate: (s: ScheduleInput) => Promise<void>
  onUpdate: (id: string, s: ScheduleInput) => Promise<void>
  onToggle: (s: ReportSchedule) => Promise<void>
  onDelete: (s: ReportSchedule) => Promise<void>
  onClose: () => void
}) {
  const [editing, setEditing] = useState<{ id: string | null; value: ScheduleInput } | null>(null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<ReportSchedule | null>(null)

  const close = () => {
    setEditing(null)
    setError('')
    onClose()
  }
  const v = editing?.value
  const set = (patch: Partial<ScheduleInput>) => setEditing((e) => (e ? { ...e, value: { ...e.value, ...patch } } : e))
  const addEmail = () => {
    const addr = email.trim()
    if (!v || !EMAIL.test(addr) || v.recipients.includes(addr)) return
    set({ recipients: [...v.recipients, addr] })
    setEmail('')
  }
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await fn()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
      return false
    } finally {
      setBusy(false)
    }
  }
  const viewName = (id: string | null) => views.find((x) => x.id === id)?.name ?? views[0]?.name ?? 'Default View'

  return (
    <ReportDialog
      open={open}
      icon={<ScheduleRoundedIcon />}
      title="Scheduled Reports"
      subtitle="Ticket Management"
      info="Email a ticket report on a schedule (India time). Recipients get the chosen view as an attachment."
      width={780}
      height={640}
      onClose={close}
      footer={
        editing ? (
          <>
            <Box sx={{ flex: 1 }} />
            <Button onClick={() => setEditing(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              variant="contained"
              disabled={busy || !v?.name.trim() || (v?.recipients.length ?? 0) === 0}
              onClick={async () => {
                if (!editing || !v) return
                const ok = await run(() => (editing.id ? onUpdate(editing.id, { ...v, name: v.name.trim() }) : onCreate({ ...v, name: v.name.trim() })))
                if (ok) setEditing(null)
              }}
            >
              {busy ? 'Saving…' : editing.id ? 'Save schedule' : 'Create schedule'}
            </Button>
          </>
        ) : undefined
      }
    >
      {error && (
        <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {editing && v ? (
        <Stack spacing={1.75}>
          <Button size="small" startIcon={<ChevronLeftRoundedIcon />} onClick={() => setEditing(null)} sx={{ alignSelf: 'flex-start' }}>
            {editing.id ? 'Edit schedule' : 'New schedule'}
          </Button>
          <TextField size="small" label="Schedule name" required value={v.name} onChange={(e) => set({ name: e.target.value.slice(0, 80) })} placeholder="Enter a name for this schedule" />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField select size="small" label="Frequency" value={v.frequency} onChange={(e) => set({ frequency: e.target.value as ScheduleInput['frequency'] })} slotProps={{ select: menuProps }} sx={{ flex: 1 }}>
              <MenuItem value="daily">Daily</MenuItem>
              <MenuItem value="weekly">Weekly</MenuItem>
              <MenuItem value="monthly">Monthly</MenuItem>
            </TextField>
            {v.frequency === 'weekly' && (
              <TextField select size="small" label="Day" value={v.weekday ?? 1} onChange={(e) => set({ weekday: Number(e.target.value) })} slotProps={{ select: menuProps }} sx={{ flex: 1 }}>
                {WEEKDAYS.map((d, i) => (
                  <MenuItem key={d} value={i}>
                    {d}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {v.frequency === 'monthly' && (
              <TextField select size="small" label="Date" value={v.monthDay ?? 1} onChange={(e) => set({ monthDay: Number(e.target.value) })} slotProps={{ select: menuProps }} sx={{ flex: 1 }}>
                {Array.from({ length: 31 }, (_, i) => (
                  <MenuItem key={i + 1} value={i + 1}>
                    {i + 1}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flex: 1.4 }}>
              <TextField select size="small" label="Hours" value={v.hour % 12 || 12} onChange={(e) => set({ hour: (Number(e.target.value) % 12) + (v.hour >= 12 ? 12 : 0) })} slotProps={{ select: menuProps }} sx={{ width: 84 }}>
                {Array.from({ length: 12 }, (_, i) => (
                  <MenuItem key={i + 1} value={i + 1}>
                    {String(i + 1).padStart(2, '0')}
                  </MenuItem>
                ))}
              </TextField>
              <Typography>:</Typography>
              <TextField select size="small" label="Minutes" value={v.minute} onChange={(e) => set({ minute: Number(e.target.value) })} slotProps={{ select: menuProps }} sx={{ width: 84 }}>
                {[0, 15, 30, 45].map((m) => (
                  <MenuItem key={m} value={m}>
                    {String(m).padStart(2, '0')}
                  </MenuItem>
                ))}
              </TextField>
              <ToggleButtonGroup size="small" exclusive value={v.hour >= 12 ? 'pm' : 'am'} onChange={(_, ap) => ap && set({ hour: (v.hour % 12) + (ap === 'pm' ? 12 : 0) })}>
                <ToggleButton value="am">AM</ToggleButton>
                <ToggleButton value="pm">PM</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField select size="small" label="Export Format" value={v.format} onChange={(e) => set({ format: e.target.value as ExportFormat })} slotProps={{ select: menuProps }} sx={{ flex: 1 }}>
              {(Object.keys(FORMAT_LABEL) as ExportFormat[]).map((f) => (
                <MenuItem key={f} value={f}>
                  {FORMAT_LABEL[f]}
                </MenuItem>
              ))}
            </TextField>
            <TextField select size="small" label="Report View" value={v.viewId ?? views[0]?.id ?? ''} onChange={(e) => set({ viewId: e.target.value })} slotProps={{ select: menuProps }} sx={{ flex: 1 }}>
              {views.map((x) => (
                <MenuItem key={x.id} value={x.id}>
                  {x.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField select size="small" label="Tickets" value={v.scope} onChange={(e) => set({ scope: e.target.value })} slotProps={{ select: menuProps }} sx={{ flex: 1 }}>
              {scopes.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.label}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <Box sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: '14px' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
              <MailOutlineRoundedIcon fontSize="small" color="primary" />
              <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>Email recipients</Typography>
            </Stack>
            <Stack direction="row" spacing={1}>
              <TextField
                size="small"
                fullWidth
                label="Email address"
                placeholder="Enter email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addEmail()
                  }
                }}
                error={email.trim() !== '' && !EMAIL.test(email.trim())}
              />
              <Button variant="outlined" onClick={addEmail} disabled={!EMAIL.test(email.trim())}>
                Add
              </Button>
              {myEmail && !v.recipients.includes(myEmail) && (
                <Button size="small" onClick={() => set({ recipients: [...v.recipients, myEmail] })} sx={{ whiteSpace: 'nowrap' }}>
                  Add me
                </Button>
              )}
            </Stack>
            <Stack direction="row" spacing={0.75} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.75 }}>
              {v.recipients.map((r) => (
                <Chip key={r} size="small" label={r} onDelete={() => set({ recipients: v.recipients.filter((x) => x !== r) })} />
              ))}
              {v.recipients.length === 0 && (
                <Typography variant="caption" color="text.secondary">
                  Add at least one recipient.
                </Typography>
              )}
            </Stack>
          </Box>
          <Stack direction="row" spacing={2} sx={{ p: 1.5, borderRadius: '14px', bgcolor: 'action.hover', flexWrap: 'wrap', rowGap: 1 }}>
            <Typography sx={{ fontSize: 13.5, fontWeight: 600, width: '100%' }}>Schedule Summary</Typography>
            {[
              ['When', describeReportSchedule({ ...v, weekday: v.weekday, monthDay: v.monthDay })],
              ['Format', FORMAT_LABEL[v.format]],
              ['View', viewName(v.viewId)],
              ['Tickets', scopes.find((s) => s.id === v.scope)?.label ?? 'All'],
              ['Recipients', `${v.recipients.length} recipient${v.recipients.length === 1 ? '' : 's'}`],
            ].map(([k, val]) => (
              <Box key={k}>
                <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{k}</Typography>
                <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{val}</Typography>
              </Box>
            ))}
          </Stack>
        </Stack>
      ) : (
        <>
          <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5 }}>
            <Typography sx={{ flex: 1, fontSize: 13.5 }}>{items.length ? `${items.length} schedule${items.length === 1 ? '' : 's'}` : 'No schedules yet'}</Typography>
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setEditing({ id: null, value: { ...blank(), viewId: views[0]?.id ?? null, recipients: myEmail ? [myEmail] : [] } })}>
              New
            </Button>
          </Stack>
          {!loaded ? (
            <Stack sx={{ alignItems: 'center', py: 6 }}>
              <CircularProgress size={22} />
            </Stack>
          ) : items.length === 0 ? (
            <Stack sx={{ alignItems: 'center', py: 8, border: 1, borderColor: 'divider', borderRadius: '14px', color: 'text.secondary' }} spacing={1}>
              <NotificationsOffOutlinedIcon />
              <Typography variant="body2">No scheduled reports yet</Typography>
            </Stack>
          ) : (
            <Stack spacing={1}>
              {items.map((s) => (
                <Stack key={s.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '14px' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <Typography sx={{ fontWeight: 600, fontSize: 14 }} noWrap>
                        {s.name}
                      </Typography>
                      <Chip size="small" label={s.active ? 'Active' : 'Paused'} color={s.active ? 'success' : 'default'} variant={s.active ? 'filled' : 'outlined'} />
                    </Stack>
                    <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                      {describeReportSchedule(s)} · {FORMAT_LABEL[s.format]} · {viewName(s.viewId)} · {s.recipients.length} recipient{s.recipients.length === 1 ? '' : 's'}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: s.lastError ? 'error.main' : 'text.secondary' }}>
                      {s.lastError
                        ? `Last attempt failed: ${s.lastError}`
                        : `${s.lastSentAt ? `Last sent ${new Date(s.lastSentAt).toLocaleString()}` : 'Not sent yet'}${s.active && s.nextRunAt ? ` · Next ${new Date(s.nextRunAt).toLocaleString()}` : ''}`}
                    </Typography>
                  </Box>
                  <Tooltip title={s.active ? 'Pause' : 'Resume'}>
                    <IconButton size="small" onClick={() => void run(() => onToggle(s))} aria-label={s.active ? 'Pause schedule' : 'Resume schedule'}>
                      {s.active ? <PauseRoundedIcon fontSize="small" /> : <PlayArrowRoundedIcon fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => setEditing({ id: s.id, value: { ...s } })} aria-label="Edit schedule">
                      <EditRoundedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton size="small" color="error" onClick={() => setConfirmDelete(s)} aria-label="Delete schedule">
                      <DeleteOutlineRoundedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              ))}
            </Stack>
          )}
          {confirmDelete && (
            <Alert
              severity="warning"
              sx={{ mt: 1.5 }}
              action={
                <>
                  <Button color="inherit" size="small" onClick={() => setConfirmDelete(null)}>
                    Cancel
                  </Button>
                  <Button
                    color="error"
                    size="small"
                    onClick={() => {
                      const s = confirmDelete
                      setConfirmDelete(null)
                      void run(() => onDelete(s))
                    }}
                  >
                    Delete
                  </Button>
                </>
              }
            >
              Delete "{confirmDelete.name}"? No more emails will be sent.
            </Alert>
          )}
        </>
      )}
    </ReportDialog>
  )
}
