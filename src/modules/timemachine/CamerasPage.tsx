import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Chip, InputAdornment, MenuItem, Slider, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import AddLocationAltOutlinedIcon from '@mui/icons-material/AddLocationAltOutlined'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import OpenInFullRoundedIcon from '@mui/icons-material/OpenInFullRounded'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import { ALL_DEVICES, getDevice, getSite, selectionForCombo, selectionForDevice, type CameraDevice } from '../../data/cameras'
import { isCompleted } from '../../data/tickets'
import { useCameraSelection } from '../../state/CameraSelectionContext'
import { useTickets } from '../../state/TicketsContext'
import { TOKENS } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import InfoTip from '../tickets/InfoTip'
import { EmptyPage, Sheet, useMe } from './pageParts'
import { allPlaces, currentVersion, type Project } from './projectData'
import { useLocalPicture, walkFiles } from './localUi'
import { LiveFeed } from './LiveFeed'
import { SplitPane } from './SplitPane'
import { docActions, docsOf, newId, useDocs, type SiteCamera } from './siteData'
import { IconBtn } from './tmWizard'
import { TmViewer, useTmSetting } from './tmUi'
import { atSecond, dateLook, fmtAt, matchAt, pictureAt, roomAt, useWalks, walkPath, type WalkDrawing } from './walkData'
import { WalkMap } from './WalkMap'
import { useTicketPins, useWalkTickets } from './WalkTickets'
import { yawIn } from './walkTicketSpots'
import { viewThumb } from './workPictures'
import { SetupButton } from './setupLink'
import { goTo, useNav } from './workNav'

/** Cameras of the live system, by name. */
export const deviceName = (id?: string) => { const d = getDevice(id); return d ? `${d.name} · ${getSite(d.siteId)?.name ?? ''}` : '' }
export const camPins = (cams: SiteCamera[], active?: string) => cams.map((c) => ({ id: c.id, x: c.x, y: c.y, heading: c.heading, type: c.type, active: c.id === active, label: `${c.name}${c.device ? '' : ' (not linked to a live camera)'}` }))

/** Opens the camera in Live View, where tickets, recordings and PTZ already are. */
export function useOpenLive() {
  const { select } = useCameraSelection()
  const navigate = useNavigate()
  return (device?: string) => { const d = getDevice(device); if (!d) return; select((d.kind === 'cctv' ? selectionForCombo(d.siteId) : selectionForDevice(d)).id); navigate('/earth') }
}
const KIND: Record<CameraDevice['kind'], string> = { 360: '360', ptz: 'PTZ', cctv: 'CCTV' }
const HEIGHT = 'max(400px, calc(100vh - 330px))'
const SETUP_H = 'max(400px, calc(100vh - 350px))'
const Middle = ({ children }: { children: ReactNode }) => <Stack spacing={1} sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', p: 3, textAlign: 'center' }}>{children}</Stack>

/** Installed cameras on the floor drawings. Setup: place and link them. Time Machine: a click shows the camera live beside the drawing. */
export function CamerasPage({ p, setup }: { p: Project; setup?: boolean }) {
  const me = useMe()
  const canEdit = !!setup && me.canEdit
  const docs = useDocs(), nav = useNav(), { drawings } = useWalks()
  const cams = docsOf(docs, p.id, 'cam')
  const floors = allPlaces(p).flatMap(({ b, l }) => { const v = currentVersion(l), d = v && drawings.find((x) => x.id === v.drawingId); return d ? [{ id: l.id, d, name: `${p.buildings.length > 1 ? `${b.name} · ` : ''}${l.name}`, n: cams.filter((c) => c.levelId === l.id).length }] : [] }).filter((f) => setup || f.n)
  const first = cams.find((c) => c.id === nav.open) ?? (setup ? undefined : cams.find((c) => c.device) ?? cams[0])
  const [level, setLevel] = useState(first?.levelId ?? cams[0]?.levelId ?? floors[0]?.id ?? '')
  const [open, setOpen] = useState<string | null>(first?.id ?? null)
  const [adding, setAdding] = useState(false)
  /** A pin just dropped, or a placed camera that gets another live camera. */
  const [choose, setChoose] = useState<{ x: number; y: number } | { cam: SiteCamera } | null>(null)
  const floor = floors.find((f) => f.id === level) ?? floors[0]
  const pins = useTicketPins(floor?.d.id ?? '')
  const tickets = useWalkTickets()
  if (!floor && !setup) return <EmptyPage icon={<VideocamOutlinedIcon />} title="No cameras yet" text="Fixed cameras appear here on the floor drawing. A click shows the live picture beside it." action={<SetupButton site={p.id} page="cameras" label="Link cameras in Setup" main />} />
  if (!floor) return <EmptyPage icon={<VideocamOutlinedIcon />} title="No floor drawings yet" text="Cameras are placed on a floor drawing. Add a drawing under Floor Plans first." />
  const here = cams.filter((c) => c.levelId === floor.id)
  const old = here.filter((c) => c.drawingId !== floor.d.id)
  const cam = here.find((c) => c.id === open)
  const goFloor = (id: string) => { setLevel(id); setAdding(false); setOpen(setup ? null : cams.find((c) => c.levelId === id)?.id ?? null) }
  const take = (d: CameraDevice) => {
    if (!choose) return
    const type = d.kind === '360' ? '360' as const : 'cctv' as const
    if ('cam' in choose) { docActions.put({ ...choose.cam, device: d.id, type, name: choose.cam.name === getDevice(choose.cam.device)?.name ? d.name : choose.cam.name }); setChoose(null); return }
    const id = newId('cam')
    docActions.put({ kind: 'cam', id, siteId: p.id, name: d.name, type, levelId: floor.id, drawingId: floor.d.id, x: choose.x, y: choose.y, heading: 0, device: d.id })
    setChoose(null); setAdding(false); setOpen(id)
  }
  const where = new Map(cams.flatMap((c) => (c.device ? [[c.device, floors.find((f) => f.id === c.levelId)?.name ?? 'this site'] as const] : [])))
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', minHeight: 40 }}>
        <TextField select size="small" label="Floor" value={floor.id} onChange={(e) => goFloor(e.target.value)} sx={{ minWidth: 220 }}>{floors.map((f) => <MenuItem key={f.id} value={f.id}>{f.name}{f.n ? ` · ${f.n} camera${f.n === 1 ? '' : 's'}` : ''}</MenuItem>)}</TextField>
        {canEdit && <Button variant={adding ? 'outlined' : 'contained'} startIcon={adding ? <CloseRoundedIcon /> : <AddLocationAltOutlinedIcon />} onClick={() => setAdding(!adding)}>{adding ? 'Cancel' : 'Link camera'}</Button>}
        {adding && <Typography variant="body2" role="status">Click on the drawing where the camera is fixed.</Typography>}
        {old.length > 0 && <Chip size="small" color="warning" label={`${old.length} placed on an older drawing: check the position`} />}
        {!setup && cam && <WatchTools key={cam.id} p={p} c={cam} d={floor.d} tickets={tickets} />}
      </Stack>
      <SplitPane height={setup ? SETUP_H : HEIGHT}
        left={<WalkMap key={floor.d.id} drawing={floor.d} onMapClick={adding ? (x, y) => setChoose({ x: Math.round(x), y: Math.round(y) }) : undefined} pending={choose && 'x' in choose ? { ...choose, color: TOKENS.status.info } : undefined} showDots={false} cams={camPins(here, cam?.id)} onCamClick={(id) => !adding && setOpen(id)} onCamDrag={canEdit ? (id, x, y) => { const c = here.find((q) => q.id === id); if (c) docActions.put({ ...c, x: Math.round(x), y: Math.round(y), drawingId: floor.d.id }) } : undefined} tickets={setup ? undefined : pins} onTicketClick={(id, el) => tickets.openPin(id, el)} />}
        right={setup ? (cam ? <CameraEditor key={cam.id} c={cam} canEdit={canEdit} onChange={() => setChoose({ cam })} onClose={() => setOpen(null)} />
          : <CameraList cams={cams} floors={floors} canEdit={canEdit} onOpen={(c) => { setLevel(c.levelId); setOpen(c.id) }} />)
          : cam ? <Watch key={cam.id} c={cam} d={floor.d} /> : <Middle><Typography variant="body2" color="textSecondary">Click a camera on the drawing to see it live.</Typography></Middle>} />
      {choose && <ChooseCamera now={'cam' in choose ? choose.cam.device : undefined} where={where} onTake={take} onClose={() => setChoose(null)} />}
      {tickets.ui}
    </Stack>
  )
}

const remove = async (c: SiteCamera) => { if (await askConfirm(`Remove ${c.name}?`, 'Only its place on the drawing is removed. The live camera stays.', 'Remove')) docActions.remove(c.id) }

/** The cameras of the live system. The eye shows the live picture first; Select puts the camera on the pin. */
function ChooseCamera({ now, where, onTake, onClose }: { now?: string; where: Map<string, string>; onTake: (d: CameraDevice) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [look, setLook] = useState<CameraDevice | null>(null)
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = ALL_DEVICES.filter((d) => { const t = `${d.name} ${getSite(d.siteId)?.name ?? ''} ${KIND[d.kind]} ${d.zone ?? ''}`.toLowerCase(); return words.every((x) => t.includes(x)) })
  const used = (d: CameraDevice) => (d.id === now ? undefined : where.get(d.id))
  const btn = (d: CameraDevice) => (d.id === now ? <Chip size="small" label="Linked now" /> : used(d) ? <Chip size="small" variant="outlined" label={`On ${used(d)}`} /> : <Button size="small" variant="contained" onClick={() => onTake(d)}>Select</Button>)
  return (
    <Sheet open title={look ? look.name : 'Which camera is here?'} sub={look ? `${getSite(look.siteId)?.name} · ${KIND[look.kind]}` : undefined} onClose={onClose} actions={look ? <><Button onClick={() => setLook(null)}>Close live view</Button>{btn(look)}</> : <Button onClick={onClose}>Cancel</Button>}>
      {look ? <LiveFeed key={look.id} device={look} height={340} /> : <>
        <TextField size="small" autoFocus placeholder="Search cameras" value={q} onChange={(e) => setQ(e.target.value)} slotProps={{ htmlInput: { 'aria-label': 'Search cameras' }, input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> } }} />
        <Box sx={{ height: 360, overflow: 'auto' }}>
          {list.map((d) => (
            <Stack key={d.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 0.75, borderBottom: 1, borderColor: 'divider' }}>
              <Tooltip title={d.status === 'offline' ? 'No signal' : d.status === 'degraded' ? 'Weak signal' : 'Live'}><Box sx={{ width: 9, height: 9, borderRadius: '50%', flexShrink: 0, bgcolor: { online: TOKENS.status.success, degraded: TOKENS.status.warning, offline: TOKENS.data.neutral }[d.status] }} /></Tooltip>
              <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{d.name}</Typography><Typography variant="caption" color="textSecondary" component="div" noWrap>{[KIND[d.kind], getSite(d.siteId)?.name, d.zone].filter(Boolean).join(' · ')}</Typography></Box>
              <IconBtn label={`Live view of ${d.name}`} onClick={() => setLook(d)}><VisibilityOutlinedIcon /></IconBtn>
              {btn(d)}
            </Stack>
          ))}
          {!list.length && <Typography variant="body2" color="textSecondary" sx={{ py: 2 }}>No camera matches.</Typography>}
        </Box></>}
    </Sheet>
  )
}

/** Setup, nothing chosen: every camera placed on this site. */
function CameraList({ cams, floors, canEdit, onOpen }: { cams: SiteCamera[]; floors: { id: string; name: string }[]; canEdit: boolean; onOpen: (c: SiteCamera) => void }) {
  if (!cams.length) return <Middle><VideocamOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary' }} /><Typography variant="body2" color="textSecondary">No cameras here yet. Press Link camera, then click its place on the drawing.</Typography></Middle>
  return (
    <Box sx={{ p: 1.5, height: '100%', overflow: 'auto', boxSizing: 'border-box' }}>
      {cams.map((c) => (
        <Stack key={c.id} direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.75, borderBottom: 1, borderColor: 'divider' }}>
          <Box role="button" tabIndex={0} onClick={() => onOpen(c)} onKeyDown={(e) => e.key === 'Enter' && onOpen(c)} sx={{ flex: 1, minWidth: 0, cursor: 'pointer' }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{c.name}</Typography>
            <Typography variant="caption" color="textSecondary" component="div" noWrap>{floors.find((f) => f.id === c.levelId)?.name ?? 'Floor without a drawing'} · {deviceName(c.device) || 'not linked to a live camera'}</Typography>
          </Box>
          {canEdit && <><IconBtn label={`Edit ${c.name}`} onClick={() => onOpen(c)}><EditOutlinedIcon /></IconBtn><IconBtn label={`Remove ${c.name}`} onClick={() => void remove(c)}><DeleteOutlineRoundedIcon /></IconBtn></>}
        </Stack>
      ))}
    </Box>
  )
}

function CameraEditor({ c, canEdit, onChange, onClose }: { c: SiteCamera; canEdit: boolean; onChange: () => void; onClose: () => void }) {
  const device = getDevice(c.device)
  const put = (x: Partial<SiteCamera>) => docActions.put({ ...c, ...x })
  return (
    <Stack sx={{ height: '100%' }}>
      <Box sx={{ flex: 1, minHeight: 0 }}>{device ? <LiveFeed key={device.id} device={device} height="100%" /> : <Middle><Typography variant="body2" color="textSecondary">Not linked to a live camera.</Typography></Middle>}</Box>
      <Stack spacing={1.5} sx={{ p: 1.5 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <TextField key={c.name} size="small" label="Name" defaultValue={c.name} disabled={!canEdit} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== c.name && put({ name: e.target.value.trim() })} sx={{ flex: 1 }} />
          {canEdit && <Button variant="outlined" onClick={onChange}>{device ? 'Change camera' : 'Select camera'}</Button>}
          {canEdit && <IconBtn label="Remove this camera from the drawing" onClick={() => void remove(c)}><DeleteOutlineRoundedIcon /></IconBtn>}
          <Button onClick={onClose}>Done</Button>
        </Stack>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Typography variant="body2" sx={{ width: 150 }}>{c.type === '360' ? 'Front points to' : 'Looks to'} {c.heading}°</Typography>
          <Slider size="small" aria-label="Direction" min={0} max={359} value={c.heading} disabled={!canEdit} onChange={(_, v) => put({ heading: v as number })} />
          <InfoTip label="About: position and direction">0 is up on the drawing. Drag the camera on the drawing to move it.</InfoTip>
        </Stack>
      </Stack>
    </Stack>
  )
}

/** The last published walk that passed close to the camera, and the direction there that shows the same view. */
function useLastWalk(c: SiteCamera, d: WalkDrawing) {
  const { walks } = useWalks()
  const [near] = useTmSetting('cam.nearM', 3)
  const last = useMemo(() => walks.filter((w) => w.drawingId === d.id && w.status === 'published').sort((a, b) => b.at.localeCompare(a.at)).flatMap((w) => { const path = walkPath(w), q = matchAt(c, path, near, d.unitsPerM).q; return q ? [{ w, q, i: path.indexOf(q) }] : [] })[0], [walks, d.id, c.x, c.y, near]) // eslint-disable-line react-hooks/exhaustive-deps
  const local = useLocalPicture(walkFiles(last?.w), last?.q.t ?? 0, last?.w.frames?.[last.q.i], last?.w.id)
  const t = last && atSecond(last.q.t, last.w.drawingId)
  return { near, last, yaw: last ? yawIn(last.w, last.q, c.heading) : 0, src: last ? local ?? pictureAt(t!.x, t!.y, last.w) : undefined }
}

/** Time Machine: the camera live, or the last walk of the same place, in a card as large as the drawing. */
function Watch({ c, d }: { c: SiteCamera; d: WalkDrawing }) {
  const device = getDevice(c.device)
  const { last, yaw, src } = useLastWalk(c, d)
  const [walk, setWalk] = useState(false)
  const [view, setView] = useState({ yaw, pitch: -5, fov: 85 })
  const showWalk = walk && !!last
  return (
    <Box sx={{ position: 'relative', height: '100%' }}>
      {showWalk ? <TmViewer src={src!} filter={dateLook(last.w.at, last.w.drawingId)} view={view} onViewChange={setView} height="100%" snapshot={false} info={<><strong>{fmtAt(last.w.at)}</strong> · last walk here</>} />
        : device ? <LiveFeed key={device.id} device={device} height="100%" /> : <Middle><Typography variant="body2" color="textSecondary">This camera is not linked to a live camera yet.</Typography></Middle>}
      {last && <ToggleButtonGroup size="small" exclusive value={showWalk ? 'walk' : 'live'} onChange={(_, v) => v && setWalk(v === 'walk')} aria-label="Show" sx={{ position: 'absolute', left: 12, bottom: 12, zIndex: 4, bgcolor: 'background.paper' }}><ToggleButton value="live">Live</ToggleButton><ToggleButton value="walk">Last walk</ToggleButton></ToggleButtonGroup>}
    </Box>
  )
}

function WatchTools({ p, c, d, tickets }: { p: Project; c: SiteCamera; d: WalkDrawing; tickets: ReturnType<typeof useWalkTickets> }) {
  const all = useTickets().tickets
  const live = useOpenLive()
  const device = getDevice(c.device)
  const { near, last, yaw, src } = useLastWalk(c, d)
  const n = device ? all.filter((x) => x.cameraId === device.id && !isCompleted(x)).length : 0
  const ticket = async () => {
    if (!last || !src) return
    const shot = await viewThumb(src, yaw, 0).catch(() => null)
    tickets.create({ ref: { walkId: last.w.id, drawingId: d.id, i: last.i, yaw, pitch: 0, x: c.x, y: c.y, date: last.w.at.slice(0, 10), place: [p.name, allPlaces(p).find(({ l }) => l.id === c.levelId)?.l.name, roomAt(c.x, c.y, d)?.name, c.name].filter(Boolean).join(' · ') }, shot: shot ?? null })
  }
  return (
    <>
      <Box sx={{ flex: 1 }} />
      <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{c.name}</Typography>
      {n > 0 && <Chip size="small" label={`${n} open ticket${n === 1 ? '' : 's'}`} />}
      <IconBtn label={!tickets.canCreate ? 'Viewers cannot create tickets' : last ? 'Create ticket here' : `Create ticket: needs a walk within ${near} m. In the full Live View you can always create one`} disabled={!last || !tickets.canCreate} onClick={() => void ticket()}><ConfirmationNumberOutlinedIcon /></IconBtn>
      <IconBtn label={last ? `Walk here, ${fmtAt(last.w.at)}` : `No walk passed within ${near} m`} disabled={!last} onClick={() => goTo({ tab: 'walkthrough', project: p.id, walk: { id: last!.w.id, i: last!.i, yaw } })}><DirectionsWalkRoundedIcon /></IconBtn>
      <IconBtn label="Open in the full Live View, with recordings and PTZ" disabled={!device} onClick={() => live(c.device)}><OpenInFullRoundedIcon /></IconBtn>
    </>
  )
}
