import { lazy, Suspense, useMemo, useState } from 'react'
import { Badge, Button, Tooltip } from '@mui/material'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import { useAuth } from '../../auth/AuthContext'
import { isCompleted, type Ticket } from '../../data/tickets'
import { useTickets } from '../../state/TicketsContext'
import TicketEditorDialog from '../tickets/TicketEditorDialog'
import { EMPTY_FILTERS } from '../tickets/ticketFilters'
import { useOpenLive } from './CamerasPage'
import { useMe } from './pageParts'
import { projectDrawingIds, type Project } from './projectData'
import { useDocs } from './siteData'
import { goTo } from './workNav'

const ManageTickets = lazy(() => import('../tickets/TicketManageDialog'))

/** Tickets raised in a walk of the site, or on a camera linked to it. Without a site: those of all sites. */
function useSiteTickets(p?: Project) {
  const { tickets } = useTickets(), docs = useDocs()
  return useMemo(() => {
    const drawings = p && new Set(projectDrawingIds(p))
    const cameras = new Set(docs.flatMap((d) => (d.kind === 'cam' && d.device && (!p || d.siteId === p.id) ? [d.device] : [])))
    return tickets.filter((t) => !t.parentTicketId && ((t.walk && (!drawings || drawings.has(t.walk.drawingId))) || (!!t.cameraId && cameras.has(t.cameraId))))
  }, [tickets, docs, p])
}

/**
 * Manage Tickets of Earth, opened here with the tickets of one site or of all (Khushal, 28 Dec). It is the same window, workflow and
 * data, already loaded with the app: nothing is copied, and nothing more is read until it is opened.
 */
export function TicketsButton({ p }: { p?: Project }) {
  const list = useSiteTickets(p), { tickets } = useTickets()
  const { currentUser } = useAuth(), { canEdit } = useMe()
  const live = useOpenLive()
  const [open, setOpen] = useState(false)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [one, setOne] = useState<{ id: string; mode: 'view' | 'edit'; tab: 'details' | 'activity' } | null>(null)
  const active = list.filter((t) => !isCompleted(t)).length
  const show = (mode: 'view' | 'edit', tab: 'details' | 'activity' = 'details') => (t: Ticket) => setOne({ id: t.id, mode, tab })
  const place = (t: Ticket) => { setOne(null); setOpen(false); if (t.walk) goTo({ tab: 'walkthrough', walk: { id: t.walk.walkId, i: t.walk.i, yaw: t.walk.yaw } }); else live(t.cameraId ?? undefined) }
  const ticket = tickets.find((t) => t.id === one?.id) ?? null
  return (
    <>
      <Tooltip title={p ? `Manage the tickets of ${p.name}` : 'Manage the tickets of all sites'}>
        <Button variant="outlined" onClick={() => setOpen(true)} startIcon={<Badge color="primary" badgeContent={active}><ConfirmationNumberOutlinedIcon /></Badge>}>Tickets</Button>
      </Tooltip>
      {open && <Suspense fallback={null}>
        <ManageTickets open cameraScoped scopeLabel={p?.name ?? 'All sites'} tickets={list} filters={filters} onFiltersChange={setFilters} me={currentUser?.displayName ?? ''} canEdit={canEdit}
          onClose={() => setOpen(false)} onOpen={show('view')} onHistory={show('view', 'activity')} onEdit={show('edit')} onGoToLocation={place} onGoToCamera={(t) => { setOpen(false); live(t.cameraId ?? undefined) }} />
      </Suspense>}
      <TicketEditorDialog open={!!ticket} mode={one?.mode ?? 'view'} ticket={ticket} initialTab={one?.tab ?? 'details'} onOpenCamera={place} onClose={() => setOne(null)} />
    </>
  )
}
