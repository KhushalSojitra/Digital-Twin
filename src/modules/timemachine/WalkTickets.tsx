import { useMemo, useState, type FormEvent } from 'react'
import { Dialog, ListItemIcon, ListItemText, Menu, MenuItem, Typography, useMediaQuery, useTheme } from '@mui/material'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import { useAuth } from '../../auth/AuthContext'
import { DEFAULT_SNAPSHOT_CONFIG, isCompleted, STATUS_COLOR, TICKETING_SYSTEM, UNASSIGNED, type Ticket, type TicketAdditional, type TicketPriority, type WalkRef } from '../../data/tickets'
import { DEFAULT_TICKET_TYPE_KEY } from '../../data/ticketTypes'
import { useTickets } from '../../state/TicketsContext'
import { useWorkflow } from '../../state/WorkflowContext'
import { ticketDialogPaperSx } from '../../theme/hud'
import TicketCreateLayout from '../tickets/TicketCreateLayout'
import TicketEditorDialog from '../tickets/TicketEditorDialog'
import { drawingPlace } from './projectData'
import { camYaw, getWalkState, isReal, perMetre, roomAt, walkPath, type PathPoint, type Walk, type WalkDrawing } from './walkData'
import TicketMarkerLayer from '../earth/TicketMarkerLayer'
import { TicketMarkerActionsProvider } from '../tickets/TicketMarkerMenu'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import type { ViewMenu } from './tmUi'

/** What a right-click in a walk's view points at: the exact view, and its picture. */
export interface Spot { ref: WalkRef; shot: string | null }
export function spotOf(walk: Walk, drawing: WalkDrawing, p: PathPoint, i: number, m: ViewMenu): Spot {
  const at = drawingPlace(drawing.id)
  const room = roomAt(p.x, p.y, drawing)?.name
  return {
    ref: { walkId: walk.id, drawingId: drawing.id, i, yaw: m.dir.yaw, pitch: m.dir.pitch, x: p.x, y: p.y, date: walk.at.slice(0, 10), place: [at?.project.name, at?.level.name ?? drawing.name, room].filter(Boolean).join(' · ') },
    shot: m.shot(),
  }
}

/** Direction of a ticket on the drawing itself: a local recording turns with the walker, so its raw angle means little elsewhere. */
function worldYaw(r: WalkRef) {
  const w = getWalkState().walks.find((x) => x.id === r.walkId)
  return w ? camYaw(w, walkPath(w)[r.i], r.yaw) : r.yaw
}
export const yawIn = (walk: Walk, at: PathPoint, world: number) => (((isReal(walk) ? world - at.heading + 180 : world) + 540) % 360) - 180

/** Where to stand and look in a walk to see the place of a ticket. */
export function lookAt(t: Ticket, walk: Walk, path: PathPoint[]) {
  if (!t.walk || !path.length) return null
  const far = (q: PathPoint) => Math.hypot(q.x - t.walk!.x, q.y - t.walk!.y)
  const i = t.walk.walkId === walk.id && path[t.walk.i] ? t.walk.i : path.reduce((b, q, n) => (far(q) < far(path[b]) ? n : b), 0)
  return { i, yaw: yawIn(walk, path[i], worldYaw(t.walk)), pitch: t.walk.pitch }
}

/** Tickets are shown in the picture from the spot where they were raised, up to this far away. Further off, the direction would be wrong. */
const SAME_SPOT_M = 1
/** The same marks as in Live View: tickets of any date at this spot, in the direction they were raised. */
export function TicketMarks({ walk, at, tickets: t }: { walk: Walk; at: PathPoint; tickets: ReturnType<typeof useWalkTickets> }) {
  const { tickets } = useTickets()
  const here = useMemo(() => tickets.filter((q) => q.walk?.drawingId === walk.drawingId && Math.hypot(q.walk.x - at.x, q.walk.y - at.y) <= SAME_SPOT_M * perMetre(walk.drawingId)).map((q) => ({ ...q, yaw: yawIn(walk, at, worldYaw(q.walk!)), pitch: q.walk!.pitch })), [tickets, walk, at])
  const acts = useMemo(() => ({ onView: (q: Ticket) => t.open(q.id), onEdit: (q: Ticket) => t.open(q.id, true), onInfo: (q: Ticket) => t.open(q.id) }), []) // eslint-disable-line react-hooks/exhaustive-deps
  return <TicketMarkerActionsProvider value={acts}><TicketMarkerLayer tickets={here} selectedId={null} draft={t.draftAt?.walkId === walk.id ? t.draftAt : null} siteId="time-machine" onSelect={acts.onView} /></TicketMarkerActionsProvider>
}

/** Tickets raised on a drawing, as pins for its map. Closed ones stay, faded, so the history of a spot is visible. */
export function useTicketPins(drawingId: string) {
  const { tickets } = useTickets()
  return tickets.filter((t) => t.walk?.drawingId === drawingId).map((t) => ({ id: t.id, x: t.walk!.x, y: t.walk!.y, label: t.title, color: STATUS_COLOR[t.status], closed: isCompleted(t) }))
    .map((q, n, all) => ({ ...q, row: all.slice(0, n).filter((o) => Math.hypot(o.x - q.x, o.y - q.y) < 12).length }))
}

/** Right-click menu, the create dialog and the pin menu of one walk screen. */
export function useWalkTickets() {
  const [menu, setMenu] = useState<{ spot: Spot; x: number; y: number; onMark?: () => void } | null>(null)
  const [draft, setDraft] = useState<Spot | null>(null)
  const [pin, setPin] = useState<{ id: string; el: Element; now?: () => Spot | null; show?: (t: Ticket) => void } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [edit, setEdit] = useState(false)
  const { tickets, attachSnapshot } = useTickets()
  const { stateLabel } = useWorkflow()
  const { currentUser } = useAuth()
  const me = currentUser?.displayName ?? 'You'
  const canEdit = currentUser?.role !== 'Viewer'
  const picked = tickets.find((t) => t.id === pin?.id)
  const shown = tickets.find((t) => t.id === open) ?? null
  const after = () => {
    const spot = pin?.now?.()
    if (picked && spot?.shot) attachSnapshot(picked.id, 'after', { src: spot.shot, at: new Date().toISOString(), by: me, yaw: spot.ref.yaw, pitch: spot.ref.pitch })
    setPin(null)
  }
  return {
    openMenu: (spot: Spot, m: ViewMenu, onMark?: () => void) => setMenu({ spot, x: m.x, y: m.y, onMark }),
    create: (spot: Spot) => setDraft(spot),
    openPin: (id: string, el: Element, now?: () => Spot | null, show?: (t: Ticket) => void) => setPin({ id, el, now, show }),
    open: (id: string, editing = false) => { setEdit(editing); setOpen(id) },
    /** The spot being pointed at while the menu or the form is open. */
    draftAt: (draft ?? menu?.spot)?.ref ?? null,
    canCreate: canEdit,
    ui: (
      <>
        <Menu open={!!menu} onClose={() => setMenu(null)} anchorReference="anchorPosition" anchorPosition={menu ? { left: menu.x, top: menu.y } : undefined}>
          <MenuItem disabled={!canEdit} onClick={() => { setDraft(menu!.spot); setMenu(null) }}><ListItemIcon><ConfirmationNumberOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText>Create ticket here</ListItemText></MenuItem>
          {menu?.onMark && <MenuItem onClick={() => { menu.onMark!(); setMenu(null) }}><ListItemIcon><FactCheckOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText>Mark work seen here</ListItemText></MenuItem>}
        </Menu>
        <Menu open={!!pin && !!picked} anchorEl={pin?.el} onClose={() => setPin(null)}>
          {picked && <Typography variant="body2" sx={{ px: 2, pt: 0.5, pb: 1, maxWidth: 300 }}><b>{picked.title}</b><br />{stateLabel(picked)} · {picked.assignee || UNASSIGNED}</Typography>}
          <MenuItem onClick={() => { setEdit(false); setOpen(pin!.id); setPin(null) }}><ListItemIcon><OpenInNewRoundedIcon fontSize="small" /></ListItemIcon><ListItemText>Open ticket</ListItemText></MenuItem>
          {picked && pin?.show && <MenuItem onClick={() => { pin.show!(picked); setPin(null) }}><ListItemIcon><VisibilityOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText>Show in the recording</ListItemText></MenuItem>}
          {canEdit && pin?.now && <MenuItem onClick={after}><ListItemIcon><PhotoCameraOutlinedIcon fontSize="small" /></ListItemIcon><ListItemText>{picked?.snapshots.after ? 'Replace the after photo with this view' : 'Use this view as the after photo'}</ListItemText></MenuItem>}
        </Menu>
        <CreateDialog spot={draft} me={me} onClose={() => setDraft(null)} onCreated={() => setDraft(null)} />
        <TicketEditorDialog open={!!shown} mode={edit ? 'edit' : 'view'} ticket={shown} onClose={() => setOpen(null)} />
      </>
    ),
  }
}

function CreateDialog({ spot, me, onClose, onCreated }: { spot: Spot | null; me: string; onClose: () => void; onCreated: (t: Ticket) => void }) {
  const theme = useTheme()
  const isXs = useMediaQuery(theme.breakpoints.down('sm'))
  return (
    <Dialog open={!!spot} onClose={onClose} fullWidth fullScreen={isXs} maxWidth={false} slotProps={{ paper: { sx: ticketDialogPaperSx } }}>
      {spot && <CreateForm key={`${spot.ref.walkId}${spot.ref.i}${spot.ref.yaw}`} spot={spot} me={me} onClose={onClose} onCreated={onCreated} />}
    </Dialog>
  )
}

function CreateForm({ spot, me, onClose, onCreated }: { spot: Spot; me: string; onClose: () => void; onCreated: (t: Ticket) => void }) {
  const { addTicket } = useTickets()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<TicketPriority>('medium')
  const [assignee, setAssignee] = useState(UNASSIGNED)
  const [type, setType] = useState(DEFAULT_TICKET_TYPE_KEY)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent, additional?: TicketAdditional) => {
    e.preventDefault()
    setTouched(true)
    if (!title.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      onCreated(await addTicket({
        source: 'WALK', walk: spot.ref, creator: me, assignee, priority, type, additional,
        title: title.trim(),
        description: description.trim() || `Raised in the site walk of ${spot.ref.date}, ${spot.ref.place}.`,
        zone: spot.ref.place.split(' · ').at(-1)!,
        platform: 'default', platformName: TICKETING_SYSTEM,
        snapshotConfig: { ...DEFAULT_SNAPSHOT_CONFIG },
        creationSnapshot: spot.shot ? { src: spot.shot, at: new Date().toISOString(), by: me, yaw: spot.ref.yaw, pitch: spot.ref.pitch } : undefined,
      }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ticket could not be saved.')
      setBusy(false)
    }
  }
  return (
    <TicketCreateLayout context={{ icon: 'camera', name: 'Site walk', subtitle: `${spot.ref.place} • ${spot.ref.date}` }}
      title={title} onTitleChange={setTitle} description={description} onDescriptionChange={setDescription} priority={priority} onPriorityChange={setPriority}
      assignee={assignee} onAssigneeChange={setAssignee} touched={touched} snapshot={{ mode: 'locked-on' }} snapshotPreview={spot.shot} snapshotBase={null}
      activity={[]} error={error} isSubmitting={busy} onSubmit={submit} onClose={onClose} ticketType={type} onTicketTypeChange={setType} />
  )
}
