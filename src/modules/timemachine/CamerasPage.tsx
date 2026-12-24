import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Chip, MenuItem, Slider, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import LiveTvRoundedIcon from '@mui/icons-material/LiveTvRounded'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import { ALL_DEVICES, getDevice, getSite, selectionForCombo, selectionForDevice } from '../../data/cameras'
import { isCompleted } from '../../data/tickets'
import { useCameraSelection } from '../../state/CameraSelectionContext'
import { useTickets } from '../../state/TicketsContext'
import { TOKENS } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import InfoTip from '../tickets/InfoTip'
import { EmptyPage, useMe } from './pageParts'
import { allPlaces, currentVersion, type Project } from './projectData'
import { useLocalPicture, walkFiles } from './localUi'
import { docActions, docsOf, newId, useDocs, type SiteCamera } from './siteData'
import { IconBtn } from './tmWizard'
import { TmCard } from './tmUi'
import { atSecond, fmtAt, matchAt, pictureAt, roomAt, useWalks, walkPath, type WalkDrawing } from './walkData'
import { WalkMap } from './WalkMap'
import { useTicketPins, useWalkTickets, yawIn } from './WalkTickets'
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
const near = 3 // metres: a walk further away from the camera shows another place

/** Installed cameras on the floor drawings. Setup: place and link them. Time Machine: each camera beside the last walk of the same place. */
export function CamerasPage({ p, setup }: { p: Project; setup?: boolean }) {
  const me = useMe()
  const canEdit = !!setup && me.canEdit
  const docs = useDocs(), nav = useNav(), { drawings } = useWalks()
  const cams = docsOf(docs, p.id, 'cam')
  const floors = allPlaces(p).flatMap(({ b, l }) => { const v = currentVersion(l), d = v && drawings.find((x) => x.id === v.drawingId); return d ? [{ id: l.id, d, name: `${p.buildings.length > 1 ? `${b.name} · ` : ''}${l.name}`, n: cams.filter((c) => c.levelId === l.id).length }] : [] }).filter((f) => setup || f.n)
  const first = cams.find((c) => c.id === nav.open)
  const [level, setLevel] = useState(first?.levelId ?? cams[0]?.levelId ?? floors[0]?.id ?? '')
  const [open, setOpen] = useState<string | null>(first?.id ?? null)
  const [adding, setAdding] = useState<SiteCamera['type'] | null>(null)
  const floor = floors.find((f) => f.id === level) ?? floors[0]
  const pins = useTicketPins(floor?.d.id ?? '')
  const tickets = useWalkTickets()
  if (!floor && !setup) return <EmptyPage icon={<VideocamOutlinedIcon />} title="No cameras yet" text="Fixed 360 and CCTV cameras appear here on the floor drawing, each beside the last walk of the same place." action={<SetupButton site={p.id} page="cameras" label="Place cameras in Setup" main />} />
  if (!floor) return <EmptyPage icon={<VideocamOutlinedIcon />} title="No floor drawings yet" text="Cameras are placed on a floor drawing. Add a drawing under Floor Plans first." />
  const here = cams.filter((c) => c.levelId === floor.id)
  const old = here.filter((c) => c.drawingId !== floor.d.id)
  const cam = here.find((c) => c.id === open)
  const place = (x: number, y: number) => {
    if (!adding) return
    const id = newId('cam')
    docActions.put({ kind: 'cam', id, siteId: p.id, name: `${adding === '360' ? '360' : 'CCTV'} ${cams.filter((c) => c.type === adding).length + 1}`, type: adding, levelId: floor.id, drawingId: floor.d.id, x: Math.round(x), y: Math.round(y), heading: 0 })
    setAdding(null); setOpen(id)
  }
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select size="small" label="Floor" value={floor.id} onChange={(e) => { setLevel(e.target.value); setOpen(null); setAdding(null) }} sx={{ minWidth: 220 }}>{floors.map((f) => <MenuItem key={f.id} value={f.id}>{f.name}{f.n ? ` · ${f.n} camera${f.n === 1 ? '' : 's'}` : ''}</MenuItem>)}</TextField>
        {canEdit && <><Button startIcon={<AddRoundedIcon />} variant={adding === '360' ? 'contained' : 'outlined'} onClick={() => setAdding(adding === '360' ? null : '360')}>360 camera</Button><Button startIcon={<AddRoundedIcon />} variant={adding === 'cctv' ? 'contained' : 'outlined'} onClick={() => setAdding(adding === 'cctv' ? null : 'cctv')}>CCTV</Button></>}
        <Typography variant="body2" color="textSecondary">{adding ? 'Click on the drawing where the camera is fixed.' : here.length ? 'Click a camera to open it.' : 'No cameras on this floor yet.'}</Typography>
        <InfoTip label="About: cameras">For the time after handover: each fixed camera at its place on the drawing, with what it sees beside the last walk of the same place. The behind-the-wall pictures of the walks stay available for repairs.</InfoTip>
        {old.length > 0 && <Chip size="small" color="warning" label={`${old.length} placed on an older drawing: check the position`} />}
      </Stack>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: cam ? 'minmax(0, 1fr) 420px' : '1fr' }, alignItems: 'start' }}>
        <Box sx={{ height: 'max(420px, calc(100vh - 330px))', position: 'relative', cursor: adding ? 'crosshair' : undefined }}>
          <WalkMap key={floor.d.id} drawing={floor.d} onMapClick={adding ? place : undefined} showDots={false} cams={camPins(here, cam?.id)} onCamClick={(id) => !adding && setOpen(id)} onCamDrag={canEdit ? (id, x, y) => { const c = here.find((q) => q.id === id); if (c) docActions.put({ ...c, x: Math.round(x), y: Math.round(y), drawingId: floor.d.id }) } : undefined} tickets={pins} onTicketClick={(id, el) => tickets.openPin(id, el)} />
        </Box>
        {cam && <CameraCard key={cam.id} setup={setup} p={p} c={cam} d={floor.d} tickets={tickets} onClose={() => setOpen(null)} />}
      </Box>
      {tickets.ui}
    </Stack>
  )
}

function CameraCard({ setup, p, c, d, tickets, onClose }: { setup?: boolean; p: Project; c: SiteCamera; d: WalkDrawing; tickets: ReturnType<typeof useWalkTickets>; onClose: () => void }) {
  const me = useMe()
  const canEdit = !!setup && me.canEdit
  const { walks } = useWalks()
  const all = useTickets().tickets
  const live = useOpenLive()
  const device = getDevice(c.device)
  const put = (x: Partial<SiteCamera>) => docActions.put({ ...c, ...x })
  // The last published walk that passed close to the camera.
  const last = useMemo(() => walks.filter((w) => w.drawingId === d.id && w.status === 'published').sort((a, b) => b.at.localeCompare(a.at)).flatMap((w) => { const path = walkPath(w), q = matchAt(c, path, near).q; return q ? [{ w, q, i: path.indexOf(q) }] : [] })[0], [walks, d.id, c.x, c.y]) // eslint-disable-line react-hooks/exhaustive-deps
  const local = useLocalPicture(walkFiles(last?.w), last?.q.t ?? 0, last?.w.frames?.[last.q.i], last?.w.id)
  const yaw = last ? yawIn(last.w, last.q, c.heading) : 0
  const t = last && atSecond(last.q.t)
  const src = last ? local ?? pictureAt(t!.x, t!.y) : undefined
  const [walkPic, setWalkPic] = useState<string>(), [camPic, setCamPic] = useState<string>()
  useEffect(() => { let on = true; setWalkPic(undefined); if (src) void viewThumb(src, yaw, 0).then((x) => on && setWalkPic(x)); return () => { on = false } }, [src, yaw])
  useEffect(() => {
    let on = true
    setCamPic(undefined)
    const s = device && getSite(device.siteId)
    if (device?.scene) setCamPic(device.scene)
    else if (s) void viewThumb(s.panorama, device!.view?.yaw ?? c.heading, device!.view?.pitch ?? 0).then((x) => on && setCamPic(x))
    return () => { on = false }
  }, [device, c.heading])
  const open = device ? all.filter((x) => x.cameraId === device.id && !isCompleted(x)).length : 0
  const ticket = async () => {
    if (!last) return
    tickets.create({ ref: { walkId: last.w.id, drawingId: d.id, i: last.i, yaw, pitch: 0, x: c.x, y: c.y, date: last.w.at.slice(0, 10), place: [p.name, allPlaces(p).find(({ l }) => l.id === c.levelId)?.l.name, roomAt(c.x, c.y, d)?.name, c.name].filter(Boolean).join(' · ') }, shot: walkPic ?? null })
  }
  const pic = (title: string, s: string | undefined, none: string) => (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      {s ? <Box component="img" src={s} alt={title} sx={{ width: '100%', aspectRatio: '8/5', objectFit: 'cover', borderRadius: `${TOKENS.radius.md}px`, display: 'block' }} /> : <Stack sx={{ aspectRatio: '8/5', bgcolor: 'action.hover', borderRadius: `${TOKENS.radius.md}px`, alignItems: 'center', justifyContent: 'center', p: 1 }}><Typography variant="caption" color="textSecondary" sx={{ textAlign: 'center' }}>{none}</Typography></Stack>}
      <Typography variant="caption" color="textSecondary">{title}</Typography>
    </Box>
  )
  return (
    <TmCard title={c.name} actions={<>{canEdit && <IconBtn label="Remove this camera from the drawing" onClick={async () => { if (await askConfirm(`Remove ${c.name}?`, 'Only its place on the drawing is removed. The live camera stays.', 'Remove')) docActions.remove(c.id) }}><DeleteOutlineRoundedIcon /></IconBtn>}<Button size="small" onClick={onClose}>Close</Button></>}>
      <Stack direction="row" spacing={1}>
        {pic(device ? 'Camera (demo picture)' : 'Camera', camPic, setup ? 'Link a live camera below' : 'No live camera linked')}
        {pic(last ? `Walk of ${fmtAt(last.w.at).split(',')[0]}, same direction` : 'Last walk', walkPic, last ? 'Reading the picture' : `No walk passed within ${near} m`)}
      </Stack>
      {!setup && <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button variant="contained" size="small" startIcon={<LiveTvRoundedIcon />} disabled={!device} onClick={() => live(c.device)}>Live view{open ? ` · ${open} ticket${open === 1 ? '' : 's'}` : ''}</Button>
        <Tooltip title={!tickets.canCreate ? 'Viewers cannot create tickets' : last ? 'Raised at this place on the drawing, with the walk picture' : 'Needs a walk that passed here. In Live View you can always create one.'}><span><Button size="small" variant="outlined" startIcon={<ConfirmationNumberOutlinedIcon />} disabled={!last || !tickets.canCreate} onClick={() => void ticket()}>Create ticket</Button></span></Tooltip>
        <Button size="small" startIcon={<DirectionsWalkRoundedIcon />} disabled={!last} onClick={() => goTo({ tab: 'walkthrough', project: p.id, walk: { id: last!.w.id, i: last!.i, yaw } })}>Walk here</Button>
      </Stack>}
      {!setup && !device && <SetupButton site={p.id} page="cameras" label="Link a live camera in Setup" />}
      {setup && <><TextField key={c.name} size="small" label="Name" defaultValue={c.name} disabled={!canEdit} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== c.name && put({ name: e.target.value.trim() })} />
      <TextField select size="small" label="Live camera" value={device ? c.device : ''} disabled={!canEdit} onChange={(e) => put({ device: e.target.value || undefined })}>
        <MenuItem value="">Not linked</MenuItem>
        {ALL_DEVICES.filter((x) => (c.type === '360' ? x.kind === '360' : x.kind !== '360')).map((x) => <MenuItem key={x.id} value={x.id}>{deviceName(x.id)}</MenuItem>)}
      </TextField>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <ToggleButtonGroup size="small" exclusive disabled={!canEdit} value={c.type} aria-label="Kind of camera" onChange={(_, v) => v && put({ type: v, device: undefined })}><ToggleButton value="360">360</ToggleButton><ToggleButton value="cctv">CCTV</ToggleButton></ToggleButtonGroup>
        <Box sx={{ flex: 1 }}><Typography variant="caption" color="textSecondary">{c.type === '360' ? 'Its front points to' : 'Looks to'} {c.heading}° (0 = up on the drawing)</Typography><Slider size="small" aria-label="Direction" min={0} max={359} value={c.heading} disabled={!canEdit} onChange={(_, v) => put({ heading: v as number })} /></Box>
      </Stack></>}
    </TmCard>
  )
}
