import { useState, type FormEvent } from 'react'
import { Dialog, useMediaQuery, useTheme } from '@mui/material'
import { ticketDialogPaperSx } from '../../theme/hud'
import { DEFAULT_SNAPSHOT_CONFIG, TICKETING_SYSTEM, UNASSIGNED, type EarthView, type Ticket, type TicketAdditional, type TicketPriority } from '../../data/tickets'
import { useTickets } from '../../state/TicketsContext'
import { DEFAULT_TICKET_TYPE_KEY } from '../../data/ticketTypes'
import TicketCreateLayout from '../tickets/TicketCreateLayout'
import { NO_ADJUST, type SnapshotAdjust } from '../tickets/snapshotFraming'
import { renderEarthAdjusted } from './earthSnapshot'

export interface EarthLocation {
  lat: number
  lng: number
  preview?: string | null
  view?: { zoom: number; pitch: number; bearing: number }
  /** Full map camera of the preview, so the completion frame can repeat it. */
  earthView?: EarthView
}

interface Props {
  location: EarthLocation | null
  creator: string
  onClose: () => void
  onCreated: (ticket: Ticket) => void
}

export default function EarthTicketCreateDialog({ location, creator, onClose, onCreated }: Props) {
  const theme = useTheme()
  const isXs = useMediaQuery(theme.breakpoints.down('sm'))
  return (
    <Dialog
      open={Boolean(location)}
      onClose={onClose}
      fullWidth
      fullScreen={isXs}
      maxWidth={false}
      sx={{ zIndex: (t) => t.zIndex.modal + 4 }}
      slotProps={{ paper: { sx: ticketDialogPaperSx } }}
    >
      {location && <CreateForm key={`${location.lat}:${location.lng}`} location={location} creator={creator} onClose={onClose} onCreated={onCreated} />}
    </Dialog>
  )
}

function CreateForm({ location, creator, onClose, onCreated }: Omit<Props, 'location'> & { location: EarthLocation }) {
  const { addTicket } = useTickets()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<TicketPriority>('medium')
  const [assignee, setAssignee] = useState(UNASSIGNED)
  const [touched, setTouched] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [ticketType, setTicketType] = useState(DEFAULT_TICKET_TYPE_KEY)
  // Snapshot = the map scene on screen; "Adjust view" re-renders the map at the chosen zoom / centre.
  const [snapshotAdjust, setSnapshotAdjust] = useState<SnapshotAdjust>(NO_ADJUST)
  const [snapshotPreview, setSnapshotPreview] = useState<string | null>(location.preview ?? null)
  const [snapshotView, setSnapshotView] = useState(location.earthView)
  const [adjusting, setAdjusting] = useState(false)
  const adjustSnapshot = (adjust: SnapshotAdjust) => {
    setSnapshotAdjust(adjust)
    if (!location.earthView) return
    setAdjusting(true)
    void renderEarthAdjusted(location.earthView, adjust, { lat: location.lat, lng: location.lng })
      .then((r) => {
        if (r.src) {
          setSnapshotPreview(r.src)
          setSnapshotView(r.view)
        }
      })
      .finally(() => setAdjusting(false))
  }

  const submit = async (e: FormEvent, additional?: TicketAdditional) => {
    e.preventDefault()
    setTouched(true)
    if (!title.trim()) return
    setIsSubmitting(true)
    setError('')
    try {
      const created = await addTicket({
        source: 'EARTH',
        title: title.trim(),
        description: description.trim() || 'Raised on Earth at the marked location.',
        type: ticketType,
        priority,
        zone: 'Perimeter',
        assignee,
        creator,
        platform: 'default',
        platformName: TICKETING_SYSTEM,
        // Same as camera tickets: the scene on screen is the creation snapshot; the same map view is
        // captured again when the work is completed.
        snapshotConfig: { ...DEFAULT_SNAPSHOT_CONFIG },
        creationSnapshot:
          snapshotPreview && snapshotView
            ? { src: snapshotPreview, at: new Date().toISOString(), by: creator, yaw: 0, pitch: 0, earthView: snapshotView }
            : undefined,
        lat: location.lat,
        lng: location.lng,
        additional,
      })
      onCreated(created)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ticket could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const coordinates = `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`

  return (
    <TicketCreateLayout
      context={{ icon: 'earth', name: 'Earth Location', subtitle: `Earth • ${coordinates}` }}
      title={title}
      onTitleChange={setTitle}
      description={description}
      onDescriptionChange={setDescription}
      priority={priority}
      onPriorityChange={setPriority}
      assignee={assignee}
      onAssigneeChange={setAssignee}
      touched={touched}
      snapshot={{ mode: 'locked-on' }}
      snapshotPreview={snapshotPreview}
      snapshotBase={location.preview ?? null}
      snapshotAdjust={snapshotAdjust}
      snapshotAspect={location.earthView ? location.earthView.width / location.earthView.height : undefined}
      onSnapshotAdjust={location.preview && location.earthView ? adjustSnapshot : undefined}
      activity={[]}
      error={error}
      isSubmitting={isSubmitting || adjusting}
      onSubmit={submit}
      onClose={onClose}
      ticketType={ticketType}
      onTicketTypeChange={setTicketType}
    />
  )
}
