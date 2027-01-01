import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Box, Button, LinearProgress, Stack, Tooltip, Typography } from '@mui/material'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import { askConfirm } from '../../components/AskDialog'
import { useTickets } from '../../state/TicketsContext'
import { TOKENS, readable } from '../../theme/graphite'
import { DataTable, type Col } from './DataTable'
import { canPoll, checkResults, loadResultFile, reloadResult } from './localUi'
import { MoreMenu, type MoreItem } from './MoreMenu'
import { allPlaces, type Project } from './projectData'
import { IconBtn } from './tmWizard'
import { cameraName, dateLook, pictureAt, fmtAt, fmtSec, stepOf, useWalks, walkActions, walkPath, type Walk, type WalkDrawing, type WalkStatus } from './walkData'
import { fmtDay, getWork, tradeLabel, useWork, workActions } from './workData'
import { useSmallPicture } from './walkPictures'
import { viewThumb } from './workPictures'
import { keptPanos } from './evidencePics'
import { Contact, missedText } from './PlanPages'
import { person, type DueWalk } from './siteData'

const S = TOKENS.status
export const WALK_STATUS: Record<WalkStatus, { label: string; color: string; order: number }> = {
  review: { label: 'Needs review', color: S.warning, order: 0 },
  failed: { label: 'Failed', color: S.danger, order: 1 },
  processing: { label: 'Processing', color: S.info, order: 2 },
  queued: { label: 'Waiting', color: TOKENS.data.neutral, order: 3 },
  published: { label: 'Published', color: S.success, order: 4 },
}

export function Dot({ color, children }: { color: string; children: ReactNode }) {
  return <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}><Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} /><Typography variant="body2" noWrap>{children}</Typography></Stack>
}

const made = new Map<string, Promise<string | undefined>>()
/** Small picture from the middle of the walk. Real videos are not opened for it: that would read every file in the list. */
function WalkPreview({ w }: { w: Walk }) {
  const path = w.status === 'queued' || w.status === 'processing' || w.local ? [] : walkPath(w)
  const small = useSmallPicture(w.real ? w.id : undefined, w.frames?.[Math.floor(path.length / 2)])
  const q = path[Math.floor(path.length / 2)]
  const src = w.real ? undefined : q && pictureAt(q.x, q.y, w)
  const key = src ? `${src}|${Math.round(q.heading / 45)}` : ''
  const [pic, setPic] = useState<string>()
  useEffect(() => {
    if (!src) { setPic(undefined); return }
    let on = true
    if (!made.has(key)) made.set(key, viewThumb(src, Math.round(q.heading / 45) * 45, -8))
    void made.get(key)!.then((x) => on && setPic(x))
    return () => { on = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const show = small ?? pic
  return show ? <Box component="img" src={show} alt="" sx={{ width: 50, height: 31, objectFit: 'cover', borderRadius: '4px', display: 'block', filter: dateLook(w.at, w.drawingId) }} />
    : <Box sx={{ width: 50, height: 31, borderRadius: '4px', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary', '& svg': { fontSize: 18 } }}><DirectionsWalkRoundedIcon /></Box>
}

interface Row { w: Walk; due?: DueWalk; building: string; floor: string; bi: number; order: number; version?: number; camera: string; seconds: number; unsure: number; tickets: number; work: string }

/** Every walk of a site in one list. In Setup with its status and Review; in Time Machine only the published ones. */
export function WalksTable({ p, drawings, walks, onReview, onOpen, offset, right, more, due = [] }: { /** Planned walks that nobody made, or that are due today. */ due?: DueWalk[];  p: Project; drawings: WalkDrawing[]; walks: Walk[]; onReview?: (id: string) => void; onOpen: (w: Walk) => void; offset?: number; right?: ReactNode; more?: MoreItem[] }) {
  const { files } = useWalks()
  const { tickets } = useTickets()
  const work = useWork()
  const rows = useMemo(() => {
    const place = new Map(allPlaces(p).flatMap(({ b, l }, li) => l.versions.map((v) => [v.drawingId, { b: b.name, bi: p.buildings.indexOf(b), l: l.name, order: li, v: l.versions.length > 1 ? v.version : undefined }] as const)))
    const count = new Map<string, number>()
    for (const t of tickets) if (t.walk) count.set(t.walk.walkId, (count.get(t.walk.walkId) ?? 0) + 1)
    const seen = new Map<string, Set<string>>()
    for (const it of work.items) if (it.projectId === p.id) for (const s of it.sightings) if (s.walkId) seen.set(s.walkId, (seen.get(s.walkId) ?? new Set()).add(tradeLabel(it.trade)))
    const camera = new Map(files.map((f) => [f.id, f.serial]))
    const planned = due.map((d): Row => ({ due: d, w: { id: `due|${d.plan.id}|${d.date}`, drawingId: '', files: [], at: d.date, pins: [], status: 'queued', progress: 0, base: [], createdAt: '' }, building: '', floor: d.missed.length > 3 ? `${d.missed.length} of ${d.total} floors` : d.missed.map((m) => m.name).join(', '), bi: 1e9, order: 1e9, camera: '', seconds: 0, unsure: 0, tickets: 0, work: '' }))
    return [...planned, ...walks.map((w): Row => {
      const at = place.get(w.drawingId)
      const busy = w.status === 'queued' || w.status === 'processing'
      const path = busy ? [] : walkPath(w)
      return {
        w, building: at?.b ?? 'Not placed', floor: at?.l ?? drawings.find((d) => d.id === w.drawingId)?.name ?? 'Not placed', bi: at?.bi ?? 1e9, order: at?.order ?? 1e9, version: at?.v,
        camera: cameraName(camera.get(w.files[0]) ?? ''), seconds: path.at(-1)?.t ?? 0, unsure: path.filter((q) => q.conf < 0.6).length, tickets: count.get(w.id) ?? 0, work: [...(seen.get(w.id) ?? [])].join(', '),
      }
    })]
  }, [p, drawings, walks, files, tickets, work.items, due])
  const status = (r: Row) => (r.due ? (r.due.state === 'today' ? { label: 'Due today', color: S.info, order: 1 } : r.due.state === 'asked' ? { label: 'Check asked', color: S.info, order: 1 } : { label: 'Missed', color: S.danger, order: 0 }) : !onReview ? { label: 'Walked', color: S.success, order: 2 } : r.w.edited && r.w.status !== 'queued' && r.w.status !== 'processing' ? { label: 'Submit again', color: S.warning, order: 0 } : WALK_STATUS[r.w.status])
  const n = (v: number) => (v ? String(v) : '')
  const cols: Col<Row>[] = [
    ...(onReview || due.length ? [{ id: 'status', label: 'Status', width: 140, value: (r: Row) => status(r).label, sort: (r: Row) => status(r).order, render: (r: Row) => (!r.due && (r.w.status === 'processing' || r.w.status === 'queued')
      ? <Tooltip title={r.w.local ? `Waiting for results/${r.w.id}/result.json in your folder` : r.w.status === 'queued' ? 'Waiting for the processing server' : `${stepOf(r.w.progress).label} · ${r.w.progress}%`}><Box><Dot color={status(r).color}>{status(r).label}</Dot><LinearProgress variant={r.w.status === 'queued' || r.w.local ? 'indeterminate' : 'determinate'} value={r.w.progress} sx={{ height: 3, borderRadius: 2 }} /></Box></Tooltip>
      : <Dot color={status(r).color}>{status(r).label}</Dot>) }] : []),
    { id: 'photo', label: 'Picture', width: 76, visual: true, value: () => '', render: (r) => (r.due ? null : <WalkPreview w={r.w} />) },
    { id: 'date', label: 'Date', type: 'date', width: 185, value: (r) => r.w.at, text: (r) => (r.due ? fmtDay(r.w.at) : fmtAt(r.w.at)) },
    { id: 'building', label: 'Building', width: 140, value: (r) => r.building, sort: (r) => r.bi, hidden: p.buildings.length < 2 },
    { id: 'floor', label: 'Floor', width: 190, value: (r) => r.floor, sort: (r) => r.order },
    ...(due.length ? [{ id: 'who', label: 'Planned for', width: 150, value: (r: Row) => (r.due ? person(r.due.plan.who)?.displayName ?? 'Nobody chosen' : '') }] : []),
    { id: 'version', label: 'Drawing', width: 90, value: (r) => (r.version ? `v${r.version}` : ''), hidden: !rows.some((r) => r.version) },
    { id: 'camera', label: 'Camera', width: 150, value: (r) => r.camera, hidden: true },
    { id: 'length', label: 'Length', type: 'number', width: 85, value: (r) => r.seconds, text: (r) => (r.seconds ? fmtSec(r.seconds) : ''), hidden: true },
    { id: 'unsure', label: 'Unsure', type: 'number', width: 90, value: (r) => r.unsure, text: (r) => (r.unsure ? `${r.unsure} s` : ''), render: (r) => (r.unsure ? <Tooltip title="Seconds where the system is not sure of the position"><Typography variant="body2" sx={{ color: (t) => readable(S.warning, t.palette.mode) }}>{r.unsure} s</Typography></Tooltip> : '—') },
    { id: 'photos', label: 'Photos', type: 'number', width: 85, value: (r) => r.w.photos?.length ?? 0, text: (r) => n(r.w.photos?.length ?? 0), hidden: true },
    { id: 'tickets', label: 'Tickets', type: 'number', width: 85, value: (r) => r.tickets, text: (r) => n(r.tickets) },
    { id: 'work', label: 'Work marked', width: 160, value: (r) => r.work },
    { id: 'known', label: 'Known points', type: 'number', width: 110, value: (r) => r.w.pins.length + (r.w.known?.length ?? 0), hidden: true },
    { id: 'calibrated', label: 'Measured to scale', type: 'boolean', width: 130, value: (r) => !!r.w.calib, hidden: true },
  ]
  const remove = async (w: Walk) => {
    if (!await askConfirm('Delete this walk?', `The walk of ${fmtAt(w.at)} is removed.${w.status === 'published' ? ' Work already marked on it stays in the record, with its 360 pictures.' : ' Work marked on it in review is removed too.'}`, 'Delete walk')) return
    if (w.status !== 'published') workActions.removeWalkMarks(w.id)
    // The 360 pictures behind marks and tickets stay: they are the evidence.
    walkActions.remove(w.id, new Set([...keptPanos(getWork().items), ...tickets.flatMap((t) => [t.walk?.pano, t.snapshots.after?.walk?.pano].filter((x) => !!x) as string[])]))
  }
  const actions = onReview && (({ w }: Row) => {
    const busy = w.status === 'processing' || w.status === 'queued'
    return (
      <>
        {w.local && busy && <IconBtn label={canPoll() ? 'Look for the result now' : 'Load the result (results/<walk>/result.json)'} onClick={() => (canPoll() ? void checkResults() : loadResultFile(w.id))}><RestartAltRoundedIcon /></IconBtn>}
        {w.status === 'review' && <Button size="small" variant="contained" startIcon={<RateReviewOutlinedIcon />} onClick={() => onReview(w.id)}>Review</Button>}
        {w.status === 'published' && <IconBtn label="Walk through" onClick={() => onOpen(w)}><DirectionsWalkRoundedIcon /></IconBtn>}
        <MoreMenu label="Walk options" items={[
          ...(w.status === 'published' ? [{ label: 'Open review', icon: <RateReviewOutlinedIcon />, onClick: () => onReview(w.id) }] : []),
          ...(w.local && !busy ? [{ label: 'Load a newer result', icon: <UploadFileRoundedIcon />, onClick: () => void reloadResult(w.id) }] : []),
          { label: 'Delete walk', icon: <DeleteOutlineRoundedIcon />, danger: true, onClick: () => void remove(w) },
        ]} />
      </>
    )
  })
  return (
    <DataTable id={onReview ? 'walks' : 'walks-view'} title={`Walks ${p.name}`} cols={cols} rows={rows} rowKey={(r) => r.w.id} quick={['status', 'building', 'floor', 'who']} sort={[{ col: 'date', dir: 'desc' }]}
      onOpen={(r) => (r.due ? undefined : r.w.status === 'published' ? onOpen(r.w) : r.w.status === 'review' ? onReview?.(r.w.id) : undefined)} actions={actions || (due.length ? (r) => (r.due && (r.due.state === 'missed' || r.due.plan.check) && person(r.due.plan.who) ? <Contact username={r.due.plan.who} text={missedText(p, r.due)} /> : null) : undefined)} actionsWidth={onReview ? 150 : 120} right={right} offset={offset} what="Walks" more={more}
      empty={onReview ? 'No walks yet. Press Add walk to add the first one.' : 'No published walks yet. Add and publish one in Time Machine Setup.'} />
  )
}
