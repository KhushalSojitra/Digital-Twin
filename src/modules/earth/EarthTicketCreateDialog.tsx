import { useState, type FormEvent } from 'react'
import { Dialog, useMediaQuery, useTheme } from '@mui/material'
import { ticketDialogPaperSx } from '../../theme/hud'
import { DEFAULT_SNAPSHOT_CONFIG, TICKETING_SYSTEM, UNASSIGNED, type EarthView, type Ticket, type TicketAdditional, type TicketPriority } from '../../data/tickets'
import { useTickets } from '../../state/TicketsContext'
import { DEFAULT_TICKET_TYPE_KEY } from '../../data/ticketTypes'
import TicketCreateLayout from '../tickets/TicketCreateLayout'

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
  onPreviewClick?: (location: EarthLocation) => void
}

export default function EarthTicketCreateDialog({ location, creator, onClose, onCreated, onPreviewClick }: Props) {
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
      {location && <CreateForm key={`${location.lat}:${location.lng}`} location={location} creator={creator} onClose={onClose} onCreated={onCreated} onPreviewClick={onPreviewClick} />}
    </Dialog>
  )
}

function CreateForm({ location, creator, onClose, onCreated, onPreviewClick }: Omit<Props, 'location'> & { location: EarthLocation }) {
  const { addTicket } = useTickets()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<TicketPriority>('medium')
  const [assignee, setAssignee] = useState(UNASSIGNED)
  const [touched, setTouched] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [ticketType, setTicketType] = useState(DEFAULT_TICKET_TYPE_KEY)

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
          location.preview && location.earthView
            ? { src: location.preview, at: new Date().toISOString(), by: creator, yaw: 0, pitch: 0, earthView: location.earthView }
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
      snapshot={{ mode: 'unavailable' }}
      snapshotPreview={location.preview}
      onSnapshotClick={location.view ? () => onPreviewClick?.(location) : undefined}
      activity={[]}
      error={error}
      isSubmitting={isSubmitting}
      onSubmit={submit}
      onClose={onClose}
      ticketType={ticketType}
      onTicketTypeChange={setTicketType}
    />
  )
}
