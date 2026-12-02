import { useEffect, useId, useMemo, useState } from 'react'
import {
  alpha,
  Box,
  Button,
  Dialog,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  type Theme,
  Alert,
  Snackbar,
} from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import TuneRoundedIcon from '@mui/icons-material/TuneRounded'
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded'
import CameraAltRoundedIcon from '@mui/icons-material/CameraAltRounded'
import EditRoundedIcon from '@mui/icons-material/EditRounded'
import { PriorityIndicator, StatusIndicator } from './TicketIndicators'
import {
  PRIORITY_LABEL,
  TICKETING_SYSTEM,
  TICKET_SOURCE_LABEL,
  isCompleted,
  siteName,
  snapshotMatchesTicket,
  ticketContextLabel,
  type Snapshot,
  type Ticket,
  type TicketPriority,
} from '../../data/tickets'
import { formatDateTime } from '../../utils/format'
import { useTickets } from '../../state/TicketsContext'
import { useWorkflow } from '../../state/WorkflowContext'
import { useTicketActions, type RunOptions } from './WorkflowActions'
import type { WorkflowTransition } from '../../data/workflows'
import { SlaBreachedChip } from './SlaBreachedChip'
import { userName } from '../../auth/users'
import { CloseWithSubtasksDialog, isSubtaskOpen, ParentTicketLink, SubtaskList } from './TicketSubtasks'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import TicketWorkflowButton from './TicketWorkflowButton'
import TicketActionBar, { type ReplyTarget } from './TicketActionBar'
import TicketActivity from './TicketActivity'
import TicketCommentThread from './TicketCommentThread'
import TicketTeamPanel from './TicketTeamPanel'
import ImprovementVerification, { captureEarthAfter } from './ImprovementVerification'
import SnapshotMarkup, { type MarkupShape } from './SnapshotMarkup'
import { PriorityOption, fieldSx } from './TicketCreateLayout'
import TicketAdditionalTab, { BREACH_OPTIONS, useTicketAdditional } from './TicketAdditionalTab'
import { closeButtonSx, dialogIconSx, toolButtonSx } from '../../components/ui/figma'
import { TOKENS } from '../../theme/theme'
import TicketManagementIcon from '../../components/icons/TicketManagementIcon'

export type DetailTab = 'snapshot' | 'subtasks' | 'team' | 'additional' | 'comments' | 'activity'

interface Props {
  ticket: Ticket
  me: string
  canEdit: boolean
  canChangeState: boolean
  editing: boolean
  initialTab: DetailTab
  onClose: () => void
  onOpenCamera?: (ticket: Ticket) => void
  /** Opens another ticket in this dialog (main ticket ↔ sub-task). */
  onOpenTicket?: (id: string) => void
}

const menuZ = (t: { zIndex: { modal: number } }) => t.zIndex.modal + 10
const menuProps = { sx: { zIndex: menuZ } }
const DEFAULT_DUE_TIME = '18:00'

const overlayButtonSx = {
  width: 40,
  height: 40,
  borderRadius: '10px',
  color: '#fff',
  bgcolor: 'rgba(8, 12, 20, 0.5)',
  backdropFilter: 'blur(6px)',
  '&:hover': { bgcolor: 'rgba(8, 12, 20, 0.65)' },
}

function formatDueDate(value: string) {
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}-${month}-${year}` : value
}

function SnapshotPanel({
  ticket,
  editing,
  draft,
  onDraft,
}: {
  ticket: Ticket
  editing: boolean
  draft: Snapshot | null
  onDraft: (snapshot: Snapshot) => void
}) {
  const storedBefore = snapshotMatchesTicket(ticket, ticket.snapshots.before) ? ticket.snapshots.before : undefined
  const before = draft ?? storedBefore
  const after = snapshotMatchesTicket(ticket, ticket.snapshots.after) ? ticket.snapshots.after : undefined
  const frames = [
    before && { key: 'before', label: 'Creation', shot: before },
    after && { key: 'after', label: 'Completion', shot: after },
  ].filter(Boolean) as { key: string; label: string; shot: Snapshot }[]
  const [selected, setSelected] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [marking, setMarking] = useState(false)

  if (isCompleted(ticket)) return <ImprovementVerification ticket={ticket} />

  const current = frames[Math.min(selected, frames.length - 1)]
  if (!current) {
    return (
      <Box
        sx={(t) => ({
          flex: 1,
          minHeight: 220,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.5,
          border: `1px dashed ${t.palette.divider}`,
          borderRadius: '16px',
        })}
      >
        <ImageOutlinedIcon sx={{ fontSize: 30, color: 'text.disabled' }} />
        <Typography sx={{ fontWeight: 600 }}>No snapshot captured</Typography>
      </Box>
    )
  }

  const isCreation = current.key === 'before'
  const canMark = editing && isCreation && !marking
  const base = current.shot.original ?? current.shot.src

  const finishMarkup = (shapes: MarkupShape[], image: string | null) => {
    const { original, markup, ...rest } = current.shot
    void markup
    if (shapes.length > 0 && image) {
      onDraft({ ...rest, src: image, original: original ?? rest.src, markup: shapes })
    } else {
      onDraft({ ...rest, src: original ?? rest.src })
    }
    setMarking(false)
  }

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box
        sx={(t) => ({
          position: 'relative',
          flex: 1,
          minHeight: 240,
          overflow: 'hidden',
          borderRadius: '16px',
          bgcolor: alpha(t.palette.text.primary, 0.08),
        })}
      >
        <Box
          component="img"
          src={marking ? base : current.shot.src}
          alt={`${current.label} snapshot`}
          onClick={() => !marking && setZoomed(true)}
          sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', cursor: marking ? 'default' : 'zoom-in' }}
        />
        {marking && <SnapshotMarkup src={base} initialShapes={(current.shot.markup as MarkupShape[] | undefined) ?? []} onCancel={() => setMarking(false)} onDone={finishMarkup} />}
        {!marking && (
          <Typography
            component="span"
            sx={{
              position: 'absolute',
              left: 12,
              top: 12,
              px: 1.5,
              py: 0.75,
              borderRadius: '10px',
              fontSize: 14,
              fontWeight: 500,
              lineHeight: 1.3,
              color: '#fff',
              bgcolor: 'rgba(8, 12, 20, 0.5)',
              backdropFilter: 'blur(6px)',
            }}
          >
            {formatDateTime(current.shot.at)}
          </Typography>
        )}
        {canMark && (
          <Tooltip title="Mark up snapshot">
            <IconButton onClick={() => setMarking(true)} aria-label="Mark up snapshot" sx={{ ...overlayButtonSx, position: 'absolute', right: 12, bottom: 12 }}>
              <EditRoundedIcon sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
        )}
      </Box>
      {frames.length > 1 && (
        <Stack direction="row" spacing={1}>
          {frames.map((f, i) => (
            <Box
              key={f.key}
              component="button"
              type="button"
              onClick={() => {
                setSelected(i)
                setMarking(false)
              }}
              aria-label={`Show ${f.label.toLowerCase()} snapshot`}
              aria-pressed={i === selected}
              sx={(t) => ({
                p: 0,
                width: 96,
                lineHeight: 0,
                cursor: 'pointer',
                bgcolor: 'transparent',
                borderRadius: '8px',
                overflow: 'hidden',
                border: `2px solid ${i === selected ? t.palette.primary.main : t.palette.divider}`,
              })}
            >
              <Box component="img" src={f.shot.src} alt="" sx={{ width: '100%', aspectRatio: '8 / 5', objectFit: 'cover' }} />
            </Box>
          ))}
        </Stack>
      )}
      <Dialog open={zoomed} onClose={() => setZoomed(false)} maxWidth="lg" fullWidth sx={{ zIndex: (t) => t.zIndex.modal + 10 }}>
        <Box component="img" src={current.shot.src} alt={`${current.label} snapshot`} sx={{ width: '100%', display: 'block' }} />
      </Dialog>
    </Box>
  )
}

function ReadField({ label, value, copy, multiline }: { label: string; value: string; copy?: boolean; multiline?: boolean }) {
  return (
    <TextField
      variant="outlined"
      label={label}
      value={value}
      fullWidth
      multiline={multiline}
      slotProps={{
        inputLabel: { shrink: true },
        input: {
          readOnly: true,
          endAdornment: copy ? (
            <InputAdornment position="end">
              <Tooltip title="Copy">
                <IconButton size="small" aria-label={`Copy ${label}`} onClick={() => void navigator.clipboard?.writeText(value)}>
                  <ContentCopyRoundedIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            </InputAdornment>
          ) : undefined,
        },
      }}
      sx={fieldSx}
    />
  )
}

function AdditionalPanel({ ticket, hideEditable = false }: { ticket: Ticket; hideEditable?: boolean }) {
  const coords = ticket.cameraId
    ? `P ${ticket.yaw.toFixed(1)}° · T ${ticket.pitch.toFixed(1)}° · Z ${ticket.zoom.toFixed(1)}×`
    : `${ticket.lat.toFixed(5)}, ${ticket.lng.toFixed(5)}`
  const site = ticket.siteId ? siteName(ticket.siteId) : ''
  const breach = BREACH_OPTIONS.find((o) => o.value === ticket.additional?.onBreach)?.label
  const links = ticket.additional?.links ?? []
  const relationLabel = (relation: string) => (relation === 'blocks' ? 'Blocks this ticket' : relation === 'blocked_by' ? 'Blocked by this ticket' : '')

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gap: 3, pt: 1 }}>
      <ReadField label="Source" value={TICKET_SOURCE_LABEL[ticket.source]} />
      {ticket.cameraId && <ReadField label="Camera Name" value={ticketContextLabel(ticket)} />}
      {site && <ReadField label="Site" value={site} />}
      {ticket.zone && <ReadField label="Zone" value={ticket.zone} />}
      <ReadField label={ticket.cameraId ? 'Pin Orientation' : 'Coordinates'} value={coords} copy />
      <ReadField label="Reporter" value={ticket.creator} />
      <ReadField label="Inspection Management System" value={ticket.platformName ?? TICKETING_SYSTEM} />
      <ReadField label="Created" value={formatDateTime(ticket.createdAt)} />
      <ReadField label="Completed" value={ticket.completedAt ? formatDateTime(ticket.completedAt) : '—'} />
      {!hideEditable && breach && <ReadField label="On Breach" value={breach} />}
      {!hideEditable && ticket.additional?.onBreach === 'notify_custom' && (
        <ReadField
          label="Notify on Breach"
          value={[...(ticket.additional.notifyUsers ?? []).map(userName), ...(ticket.additional.notifyEmails ?? [])].join(', ') || '—'}
        />
      )}
      {ticket.slaBreachedAt && <ReadField label="SLA Breached" value={formatDateTime(ticket.slaBreachedAt)} />}
      {!hideEditable && links.length > 0 && (
        <ReadField
          label="Ticket Dependencies"
          multiline
          value={links.map((l) => `${l.title}${relationLabel(l.relation) ? ` — ${relationLabel(l.relation)}` : ''}`).join('\n')}
        />
      )}
    </Box>
  )
}

export default function TicketDetailView({ ticket, me, canEdit, canChangeState, editing, initialTab, onClose, onOpenCamera, onOpenTicket }: Props) {
  const uid = useId()
  const { updateDetails, tickets, resolveSubtasks, changeTicketType, attachSnapshot } = useTickets()
  const { stateLabel, versionFor, ticketTypes, typeLabel } = useWorkflow()
  const ticketActions = useTicketActions(me)
  const isSubtask = Boolean(ticket.parentTicketId)
  const parent = isSubtask ? tickets.find((t) => t.id === ticket.parentTicketId) : undefined
  const subtasks = useMemo(() => tickets.filter((t) => t.parentTicketId === ticket.id), [tickets, ticket.id])
  const openSubtasks = subtasks.filter(isSubtaskOpen)
  // Sub-tasks have no camera or location, so they open on Comments instead of Snapshot.
  // Earth tickets photograph the map. Older Earth tickets were raised without snapshots: no Snapshot tab
  // for those, they open on Team instead.
  const isEarth = ticket.source === 'EARTH' || !ticket.cameraId
  const earthWithoutSnapshots = isEarth && !ticket.snapshots.before && !ticket.snapshotConfig.captureCreation
  const [tab, setTab] = useState<DetailTab>(
    isSubtask && (initialTab === 'snapshot' || initialTab === 'additional') ? 'comments' : earthWithoutSnapshots && initialTab === 'snapshot' ? 'team' : initialTab,
  )
  const [closing, setClosing] = useState<{ action: WorkflowTransition; options?: RunOptions } | null>(null)
  const [title, setTitle] = useState(ticket.title)
  const [description, setDescription] = useState(ticket.description)
  const [priority, setPriority] = useState<TicketPriority>(ticket.priority)
  const [dueDate, setDueDate] = useState(ticket.additional?.dueDate ?? '')
  const [dueTime, setDueTime] = useState(ticket.additional?.dueTime ?? '')
  // Edit mode: On Breach, notify list and ticket dependencies (the deadline itself is edited in the header).
  const additionalState = useTicketAdditional(title, ticket.additional)
  const { setDueDate: syncDueDate, setDueTime: syncDueTime } = additionalState
  useEffect(() => {
    syncDueDate(dueDate)
    syncDueTime(dueDate ? dueTime || DEFAULT_DUE_TIME : '')
    // keep the breach validation in step with the header deadline
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueDate, dueTime])
  const [typeKey, setTypeKey] = useState(ticket.type)
  const completed = isCompleted(ticket)
  const typeOptions = ticketTypes.filter((type) => type.key !== 'subtask' && (type.isActive || type.key === ticket.type))
  const [snapshotDraft, setSnapshotDraft] = useState<Snapshot | null>(null)
  // Earth tickets: take the completion frame as soon as the work is completed (same map view as creation).
  const completedNow = isCompleted(ticket)
  useEffect(() => {
    if (isEarth && completedNow && !ticket.snapshots.after) void captureEarthAfter(ticket, attachSnapshot)
  }, [isEarth, completedNow, ticket, attachSnapshot])
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null)
  const next = canChangeState ? ticketActions.actionsFor(ticket) : []
  const currentStateLabel = stateLabel(ticket)
  const canOpenCamera = !isSubtask && Boolean(onOpenCamera && (ticket.cameraId || ticket.siteId))

  // An action that finishes the main ticket first asks what happens to its open sub-tasks.
  const finishes = (action: WorkflowTransition) => {
    const group = versionFor(ticket)?.definition.states.find((state) => state.key === action.to)?.group
    return group === 'done' || group === 'accepted'
  }
  const runAction = (target: Ticket, action: WorkflowTransition, options?: RunOptions) => {
    if (!isSubtask && openSubtasks.length > 0 && finishes(action)) {
      setClosing({ action, options })
      return
    }
    ticketActions.run(target, action, options)
  }

  const [saving, setSaving] = useState(false)
  const [saveResult, setSaveResult] = useState<{ ok: boolean; message: string } | null>(null)
  const saveDetails = async () => {
    if (!title.trim() || saving) return
    if (!additionalState.validate()) {
      setTab('additional')
      setSaveResult({ ok: false, message: additionalState.breachError || 'Check the Additional tab: every linked ticket needs a relationship.' })
      return
    }
    setSaving(true)
    const nextAdditional = { ...additionalState.toAdditional(), dueDate, dueTime: dueDate ? dueTime || DEFAULT_DUE_TIME : '' }
    const additionalChanged =
      JSON.stringify({ o: nextAdditional.onBreach, l: nextAdditional.links, u: nextAdditional.notifyUsers ?? [], e: nextAdditional.notifyEmails ?? [] }) !==
      JSON.stringify({ o: ticket.additional?.onBreach ?? '', l: ticket.additional?.links ?? [], u: ticket.additional?.notifyUsers ?? [], e: ticket.additional?.notifyEmails ?? [] })
    const detailsChanged =
      additionalChanged ||
      title.trim() !== ticket.title ||
      description.trim() !== ticket.description ||
      priority !== ticket.priority ||
      dueDate !== (ticket.additional?.dueDate ?? '') ||
      (dueDate ? dueTime || DEFAULT_DUE_TIME : '') !== (ticket.additional?.dueDate ? ticket.additional?.dueTime ?? '' : '') ||
      Boolean(snapshotDraft)
    const typeChanged = !isSubtask && typeKey !== ticket.type
    try {
      if (detailsChanged || !typeChanged) await updateDetails(
      ticket.id,
      {
        title: title.trim(),
        description: description.trim(),
        priority,
        additional: nextAdditional,
        ...(snapshotDraft ? { creationSnapshot: snapshotDraft } : {}),
      },
      me,
      )
      if (typeChanged) await changeTicketType(ticket.id, typeKey, '')
      setSaveResult({ ok: true, message: 'Ticket details saved' })
    } catch (error) {
      setSaveResult({ ok: false, message: error instanceof Error && error.message ? `Not saved: ${error.message}` : 'Not saved. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  const onDueDateChange = (value: string) => {
    setDueDate(value)
    if (!value) setDueTime('')
    else if (!dueTime) setDueTime(DEFAULT_DUE_TIME)
  }

  const tabId = (value: DetailTab) => `${uid}-tab-${value}`

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 2, pb: 1.25, px: { xs: 2, sm: 3 } }}>
        <Box aria-hidden sx={(t) => ({ ...dialogIconSx(t), '& svg': { fontSize: 26 } })}>
          <TicketManagementIcon />
        </Box>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          {editing ? (
            <TextField
              variant="outlined"
              label="Title"
              fullWidth
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              error={!title.trim()}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'aria-label': 'Title' } }}
              sx={fieldSx}
            />
          ) : (
            <Typography
              component="h2"
              title={ticket.title}
              noWrap
              sx={{ fontSize: TOKENS.size.title3, fontWeight: TOKENS.weight.heading, lineHeight: 1.2 }}
            >
              {ticket.title}
            </Typography>
          )}
          {isSubtask && ticket.parentTicketId && <ParentTicketLink parent={parent} parentId={ticket.parentTicketId} onOpen={onOpenTicket} />}
        </Box>

        {editing ? (
          <TextField
            select
            variant="outlined"
            fullWidth={false}
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TicketPriority)}
            slotProps={{
              inputLabel: { shrink: true },
              select: { MenuProps: menuProps, renderValue: (value) => <PriorityOption priority={value as TicketPriority} /> },
            }}
            sx={{ ...fieldSx, width: 150, flexShrink: 0 }}
          >
            {(Object.keys(PRIORITY_LABEL) as TicketPriority[]).map((p) => (
              <MenuItem key={p} value={p}>
                <PriorityOption priority={p} />
              </MenuItem>
            ))}
          </TextField>
        ) : (
          <PriorityIndicator priority={priority} />
        )}

        <StatusIndicator stateName={currentStateLabel} status={ticket.status} />
        {ticket.slaBreached && <SlaBreachedChip />}
        {ticketActions.dialog}
        <CloseWithSubtasksDialog
          open={closing !== null}
          subtasks={openSubtasks}
          onCancel={() => {
            closing?.options?.onSettled?.()
            setClosing(null)
          }}
          onConfirm={async (decisions) => {
            await resolveSubtasks(ticket.id, decisions)
            const pending = closing
            setClosing(null)
            if (pending) ticketActions.run(ticket, pending.action, pending.options)
          }}
        />

        {canOpenCamera && (
          <Tooltip title="Open camera live view" placement="bottom">
            <IconButton
              onClick={() => onOpenCamera?.(ticket)}
              aria-label="Open camera live view"
              sx={(t) => ({ ...toolButtonSx(t), flexShrink: 0, '& svg': { fontSize: 18 } })}
            >
              <CameraAltRoundedIcon />
            </IconButton>
          </Tooltip>
        )}
        <TicketWorkflowButton ticket={ticket} />
        <IconButton onClick={onClose} aria-label="Close" sx={(t) => closeButtonSx(t)}>
          <CloseRoundedIcon />
        </IconButton>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, px: { xs: 2, sm: 3.5 }, pt: 1.25, pb: 0.5, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
        <TextField
          variant="outlined"
          label="Description"
          multiline
          minRows={2}
          maxRows={2}
          fullWidth
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          slotProps={{ input: { readOnly: !editing }, inputLabel: { shrink: true } }}
          sx={{ ...fieldSx, flex: '1 1 260px', minWidth: 0 }}
        />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, flexShrink: 0, width: { xs: '100%', md: 'auto' } }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            {editing ? (
              <>
                <TextField
                  variant="outlined"
                  label="Due Date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => onDueDateChange(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ ...fieldSx, width: 172, flexShrink: 0, '& input': { colorScheme: (t: Theme) => t.palette.mode } }}
                />
                <TextField
                  variant="outlined"
                  label="Due Time"
                  type="time"
                  value={dueTime}
                  disabled={!dueDate}
                  onChange={(e) => setDueTime(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ ...fieldSx, width: 132, flexShrink: 0, '& input': { colorScheme: (t: Theme) => t.palette.mode } }}
                />
              </>
            ) : (
              <>
                <TextField
                  variant="outlined"
                  label="Due Date"
                  value={dueDate ? formatDueDate(dueDate) : '—'}
                  slotProps={{ input: { readOnly: true }, inputLabel: { shrink: true } }}
                  sx={{ ...fieldSx, width: 172, flexShrink: 0 }}
                />
                <TextField
                  variant="outlined"
                  label="Due Time"
                  value={dueDate && dueTime ? dueTime : '—'}
                  slotProps={{ input: { readOnly: true }, inputLabel: { shrink: true } }}
                  sx={{ ...fieldSx, width: 132, flexShrink: 0 }}
                />
              </>
            )}
          </Box>
          {editing && !isSubtask ? (
            <TextField
              select
              variant="outlined"
              label="Ticket Type"
              value={typeKey}
              onChange={(e) => setTypeKey(e.target.value)}
              disabled={completed}
              helperText={
                completed
                  ? 'Reopen the ticket to change its type'
                  : typeKey !== ticket.type && ticket.approvalWorker && ticket.workflowState === 'pending_post_approval'
                    ? `Pending approval is cancelled and the ticket goes back to ${ticket.approvalWorker}`
                    : undefined
              }
              slotProps={{ inputLabel: { shrink: true }, select: { MenuProps: menuProps } }}
              sx={fieldSx}
            >
              {typeOptions.map((type) => (
                <MenuItem key={type.key} value={type.key}>
                  {type.label}
                </MenuItem>
              ))}
            </TextField>
          ) : (
            <TextField
              variant="outlined"
              label="Ticket Type"
              value={typeLabel(ticket.type)}
              slotProps={{ input: { readOnly: true }, inputLabel: { shrink: true } }}
              sx={fieldSx}
            />
          )}
        </Box>
        {editing && canEdit && (
          <Button
            variant="contained"
            onClick={() => void saveDetails()}
            disabled={!title.trim() || saving}
            sx={{ flexShrink: 0, minHeight: 34, alignSelf: 'center' }}
          >
            {saving ? 'Saving…' : 'Save details'}
          </Button>
        )}
        <Snackbar
          open={Boolean(saveResult)}
          autoHideDuration={saveResult?.ok ? 2500 : 6000}
          onClose={() => setSaveResult(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          sx={{ zIndex: (t) => t.zIndex.modal + 10 }}
        >
          <Alert severity={saveResult?.ok ? 'success' : 'error'} variant="filled" onClose={() => setSaveResult(null)} sx={{ alignItems: 'center' }}>
            {saveResult?.message}
          </Alert>
        </Snackbar>
      </Box>

      <Tabs
        value={tab}
        onChange={(_, v: DetailTab) => setTab(v)}
        aria-label="Ticket sections"
        variant="scrollable"
        scrollButtons="auto"
        sx={{
          mx: { xs: 2, sm: 3 },
          mt: 1,
          '& .MuiTab-root': { minWidth: 0, mr: { xs: 0.5, sm: 2 }, px: 1.75, gap: 1 },
          '& .MuiTab-root .MuiSvgIcon-root': { fontSize: 18 },
        }}
      >
        {!isSubtask && !earthWithoutSnapshots && <Tab value="snapshot" id={tabId('snapshot')} aria-controls={`${uid}-panel`} icon={<ImageOutlinedIcon />} iconPosition="start" label="Snapshot" />}
        {subtasks.length > 0 && (
          <Tab
            value="subtasks"
            id={tabId('subtasks')}
            aria-controls={`${uid}-panel`}
            icon={<AccountTreeOutlinedIcon />}
            iconPosition="start"
            label={`Sub-tasks (${subtasks.length - openSubtasks.length}/${subtasks.length})`}
          />
        )}
        <Tab value="team" id={tabId('team')} aria-controls={`${uid}-panel`} icon={<GroupOutlinedIcon />} iconPosition="start" label="Team" />
        {/* Sub-tasks show Team, Comments and Activity only (spec §8.2). */}
        {!isSubtask && <Tab value="additional" id={tabId('additional')} aria-controls={`${uid}-panel`} icon={<TuneRoundedIcon />} iconPosition="start" label="Additional" />}
        <Tab
          value="comments"
          id={tabId('comments')}
          aria-controls={`${uid}-panel`}
          icon={<ChatBubbleOutlineRoundedIcon />}
          iconPosition="start"
          label={`Comments${ticket.comments.length ? ` (${ticket.comments.length})` : ''}`}
        />
        <Tab value="activity" id={tabId('activity')} aria-controls={`${uid}-panel`} icon={<HistoryRoundedIcon />} iconPosition="start" label="Activity" />
      </Tabs>

      <Box
        id={`${uid}-panel`}
        role="tabpanel"
        aria-labelledby={tabId(tab)}
        sx={{ px: { xs: 2, sm: 3.5 }, py: 2, flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}
      >
        {tab === 'snapshot' && <SnapshotPanel ticket={ticket} editing={editing && canEdit && !isEarth} draft={snapshotDraft} onDraft={setSnapshotDraft} />}
        {tab === 'subtasks' && <SubtaskList subtasks={subtasks} onOpen={onOpenTicket} />}
        {tab === 'team' && <TicketTeamPanel ticket={ticket} me={me} />}
        {tab === 'additional' &&
          (editing && canEdit && !isSubtask ? (
            <Stack spacing={3}>
              <Box sx={{ minHeight: 320 }}>
                <TicketAdditionalTab state={additionalState} fieldSx={fieldSx} menuProps={menuProps} hideDeadline excludeId={ticket.id} />
              </Box>
              <AdditionalPanel ticket={ticket} hideEditable />
            </Stack>
          ) : (
            <AdditionalPanel ticket={ticket} />
          ))}
        {tab === 'comments' && <TicketCommentThread ticket={ticket} me={me} onReply={setReplyTo} />}
        {tab === 'activity' && <TicketActivity ticket={ticket} />}
      </Box>

      <TicketActionBar ticket={ticket} me={me} actions={next} onRun={runAction} isApprovalSubmit={(action) => ticketActions.submitsForApproval(ticket, action)} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} />
    </Box>
  )
}
