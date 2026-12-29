import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Box, Button, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import { TOKENS } from '../../theme/graphite'
import { usePreference } from '../../state/PreferencesContext'
import { useLocalPicture, walkFiles } from './localUi'
import { currentVersion, drawingPlace, getProjects, kindOf, sheetKindsOf, versionsOf, type SheetKind } from './projectData'
import { sightingPicture } from './proofFile'
import { SetupButton } from './setupLink'
import { SplitPane } from './SplitPane'
import { TmViewer } from './tmUi'
import { atSecond, camYaw, dateLook, fmtAt, fmtSec, pictureAt, useWalks, walkPath, type Walk } from './walkData'
import { WalkMap } from './WalkMap'
import { goTo } from './workNav'
import { counted, fmtDay, markIn, roomSightings, roomState, STAGE_LABEL, tradeLabel, WHOLE, type Sighting, type Stage, type TradeId, type WorkItem } from './workData'

const S = TOKENS.status
export const STAGE_COLOR: Record<Stage, string> = { none: TOKENS.data.neutral, active: S.info, done: S.success }
/** The drawing a kind of work is built from. Others are compared with the floor plan. */
const SHEET_OF: Partial<Record<TradeId, SheetKind>> = { electrical: 'Electrical', plumbing: 'Plumbing', structure: 'Structure' }

/** The walk behind a mark, and the exact point on its path. */
export function useSpot(s?: Sighting) {
  const { walks } = useWalks()
  const walk = s?.walkId ? walks.find((w) => w.id === s.walkId) : undefined
  return useMemo(() => { const path = walk ? walkPath(walk) : [], at = s?.i === undefined ? undefined : path[Math.min(s.i, path.length - 1)]; return walk && at ? { walk, at } : null }, [walk, s?.i])
}
const clockOf = (w: Walk, t: number) => { const d = new Date(w.at); d.setSeconds(d.getSeconds() + t); return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) }

/** One mark as it was seen: the whole room in 360 (turn it to check every wall), or the snapshot taken of it. */
export function SightingView({ it, s, height, onYaw }: { it: WorkItem; s: Sighting; height: number | string; onYaw?: (yaw: number) => void }) {
  const spot = useSpot(s)
  const [how, setHow] = usePreference<'360' | 'shot'>('tm.evidence.view', '360', (v) => v === '360' || v === 'shot')
  const [view, setView] = useState({ yaw: s.yaw ?? spot?.at.heading ?? 0, pitch: -5, fov: 85 })
  const local = useLocalPicture(walkFiles(spot?.walk), spot?.at.t ?? 0, spot?.walk.frames?.[spot.at.i], spot?.walk.id)
  const p = spot && atSecond(spot.at.t, spot.walk.drawingId)
  const round = !!spot && how === '360'
  return (
    <Box sx={{ position: 'relative', height }}>
      {round ? <TmViewer src={local ?? pictureAt(p!.x, p!.y, spot.walk)} filter={dateLook(spot.walk.at, spot.walk.drawingId)} view={view} onViewChange={(v) => { setView(v); onYaw?.(v.yaw) }} height={height} snapshot={false} info={<><strong>{fmtDay(s.date)}</strong> · {s.room}</>} />
        : <Box component="img" src={sightingPicture(it, s)} alt={`${tradeLabel(it.trade)}, ${s.room}, ${STAGE_LABEL[s.stage]}`} sx={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', bgcolor: 'action.hover', borderRadius: `${TOKENS.radius.md}px` }} />}
      <Tooltip title={spot ? '' : 'This date has only a snapshot: its walk is not in the system'}>
        <ToggleButtonGroup size="small" exclusive value={round ? '360' : 'shot'} onChange={(_, v) => v && setHow(v)} aria-label="Show as" sx={{ position: 'absolute', left: 12, bottom: 12, zIndex: 4, bgcolor: 'background.paper' }}>
          <ToggleButton value="360" disabled={!spot}>360</ToggleButton><ToggleButton value="shot">Snapshot</ToggleButton>
        </ToggleButtonGroup>
      </Tooltip>
    </Box>
  )
}

/**
 * The work beside its drawing (Khushal, 24 Dec): left the drawing with every place where the work was seen, right what was seen there,
 * in 360 and as a snapshot. One finished wall is not a finished room, so the whole room can always be turned and checked.
 */
export function EvidencePane({ it, focus, height = 'max(340px, calc(100vh - 470px))' }: { it: WorkItem; /** Open on this mark; also shown when it is not counted yet. */ focus?: Sighting; height?: string }) {
  const { drawings, walks } = useWalks()
  const [room, setRoom] = useState(() => focus?.room ?? it.rooms.find((r) => roomState(it, r).seen && roomState(it, r).stage !== 'done') ?? it.rooms.find((r) => roomState(it, r).seen) ?? it.rooms[0])
  const seen = roomSightings(it, room)
  const list = focus && focus.room === room && !seen.some((s) => s.id === focus.id) ? [...seen, focus].sort((a, b) => a.date.localeCompare(b.date)) : seen
  const [pick, setPick] = useState(focus?.id)
  const raw = list.find((x) => x.id === pick) ?? list.at(-1)
  const s = useMemo(() => raw && markIn(raw, room), [raw, room])
  const spot = useSpot(s)
  const [yaw, setYaw] = useState<number>()
  useEffect(() => setYaw(undefined), [s?.id])
  const go = (r: string, id?: string) => { setRoom(r); setPick(id) }

  // The floor plan the walk was made on, else today's; and the other drawings of that floor.
  const p = getProjects().find((x) => x.id === it.projectId)
  const place = spot && drawingPlace(spot.walk.drawingId)
  const level = place?.level ?? p?.buildings.flatMap((b) => b.levels).find((l) => l.id === it.levelId)
  const kinds = level ? sheetKindsOf(level) : []
  const [kind, setKind] = useState<SheetKind | ''>('')
  const want = kind || SHEET_OF[it.trade] || 'Floor plan'
  const shown = kinds.includes(want) ? want : kinds[0]
  const drawingId = !level || !shown ? undefined : place && kindOf(place.version) === shown ? spot!.walk.drawingId : currentVersion(level, shown)?.drawingId
  const d = drawings.find((x) => x.id === drawingId)
  const version = level?.versions.find((v) => v.drawingId === drawingId)
  // The latest mark of each room, where its walk was made on this drawing.
  const marks = useMemo(() => {
    const all = [...counted(it), ...(focus ? [focus] : [])]
    return it.rooms.concat(focus && !it.rooms.includes(focus.room) ? [focus.room] : []).flatMap((r) => {
      const m = focus?.room === r ? focus : all.filter((q) => (q.room === r || q.room === WHOLE) && q.walkId).at(-1), x = m && markIn(m, r)
      const w = x && walks.find((q) => q.id === x.walkId), at = w && w.drawingId === drawingId && x!.i !== undefined ? walkPath(w)[x!.i] : undefined
      return x && at ? [{ id: x.id, room: r, x: at.x, y: at.y, color: STAGE_COLOR[x.stage], label: `${r}: ${STAGE_LABEL[x.stage].toLowerCase()}, ${fmtDay(x.date)}` }] : []
    })
  }, [it, focus, walks, drawingId])
  const tints = Object.fromEntries((d?.rooms ?? []).filter((r) => !r.outdoor && (it.rooms.includes(r.name) || it.rooms.includes(WHOLE))).map((r) => [r.name, STAGE_COLOR[roomState(it, r.name).stage]]))
  const here = spot && spot.walk.drawingId === drawingId ? spot : null
  const says: ReactNode = s && [spot ? `Walk of ${fmtAt(spot.walk.at)}, seen at ${clockOf(spot.walk, spot.at.t)} (${fmtSec(spot.at.t)} into it)` : fmtDay(s.date), s.room, STAGE_LABEL[s.stage], s.note, s.suggested ? 'marked by AI, not checked' : `marked by ${s.by}`].filter(Boolean).join(' · ')
  return (
    <Stack spacing={1}>
      {it.rooms.length > 1 && (
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {it.rooms.map((r) => { const x = roomState(it, r), on = r === room; return (
            <Tooltip key={r} title={x.seen ? `${STAGE_LABEL[x.stage]}, last seen ${fmtDay(x.seen.date)}` : 'Never seen on a walk'}>
              <Button size="small" variant={on ? 'contained' : 'outlined'} aria-pressed={on} onClick={() => go(r)} startIcon={<Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: x.seen ? STAGE_COLOR[x.stage] : 'transparent', border: 1.5, borderColor: x.seen ? (on ? '#FFFFFF' : STAGE_COLOR[x.stage]) : 'text.disabled' }} />}>{r}</Button>
            </Tooltip>) })}
        </Stack>
      )}
      {!d && s ? <>
        <SightingView key={s.id} it={it} s={s} height={height} onYaw={setYaw} />
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="body2" color="textSecondary">{spot ? 'The drawing of this walk is no longer on the floor.' : 'Sample of this demo. On a real site a picture always comes from a walk, and a walk needs a drawing.'}</Typography><SetupButton site={it.projectId} page="overview" label="Add a drawing" /></Stack>
      </> : <SplitPane height={height}
        left={d ? <>
          <WalkMap key={d.id} drawing={d} tints={tints} onRoomClick={(r) => it.rooms.includes(r) && go(r)} spots={marks.filter((m) => m.id !== s?.id)} onSpotClick={(id) => { const m = marks.find((x) => x.id === id); if (m) go(m.room, id) }} at={here?.at} yaw={here ? camYaw(here.walk, here.at, yaw ?? s?.yaw ?? here.at.heading) : undefined} showDots={false} />
          <Stack direction="row" spacing={1} sx={{ position: 'absolute', left: 12, bottom: 12, alignItems: 'center', maxWidth: 'calc(100% - 24px)' }}>
            {kinds.length > 1 && <TextField select size="small" value={shown} onChange={(e) => setKind(e.target.value as SheetKind)} slotProps={{ htmlInput: { 'aria-label': 'Drawing' } }} sx={{ bgcolor: 'background.paper', borderRadius: 1 }}>{kinds.map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}</TextField>}
            <Typography variant="caption" sx={{ px: 1, py: 0.5, borderRadius: 1, bgcolor: 'background.paper' }}>{kinds.length > 1 ? '' : `${shown} `}{version && level && versionsOf(level, shown!).length > 1 ? `v${version.version}` : ''}{spot && !here ? ' Places are marked on the floor plan' : kinds.length > 1 ? '' : 'as drawn'}</Typography>
          </Stack>
        </> : <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', p: 2 }}><Typography variant="body2" color="textSecondary">No drawing on this floor yet.</Typography></Stack>}
        right={s ? <SightingView key={s.id} it={it} s={s} height={height} onYaw={setYaw} /> : <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', p: 2 }}><Typography variant="body2" color="textSecondary">{room} was never seen on a walk.</Typography></Stack>} />}
      {s && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="body2" sx={{ flex: 1 }}>{says}</Typography>
          {spot?.walk.status === 'published' && <Button size="small" startIcon={<DirectionsWalkRoundedIcon />} onClick={() => goTo({ tab: 'walkthrough', project: it.projectId, walk: { id: spot.walk.id, i: s.i, yaw: s.yaw } })}>Open in the walk</Button>}
        </Stack>
      )}
      {list.length > 1 && (
        <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5 }}>
          {list.map((x) => (
            <Box key={x.id} component="button" aria-pressed={x.id === s?.id} aria-label={`${fmtDay(x.date)}, ${STAGE_LABEL[x.stage]}`} onClick={() => setPick(x.id)} sx={{ all: 'unset', cursor: 'pointer', width: 120, flexShrink: 0, borderRadius: `${TOKENS.radius.md}px`, p: 0.5, border: 2, borderColor: x.id === s?.id ? 'primary.main' : 'transparent', '&:focus-visible': { borderColor: 'primary.main' } }}>
              <Box component="img" src={sightingPicture(it, x)} alt="" sx={{ width: '100%', aspectRatio: '8 / 5', objectFit: 'cover', borderRadius: `${TOKENS.radius.sm}px`, display: 'block' }} />
              <Typography variant="caption" component="div" noWrap>{fmtDay(x.date)}</Typography>
              <Typography variant="caption" component="div" color="textSecondary" noWrap>{x.suggested ? 'AI: ' : ''}{STAGE_LABEL[x.stage]}</Typography>
            </Box>
          ))}
        </Stack>
      )}
    </Stack>
  )
}
