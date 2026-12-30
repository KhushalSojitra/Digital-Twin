import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded'
import { ReportDialog, reportMenuZ } from '../tickets/report/ReportDialog'
import { Tool } from './DataTable'
import { useEffect, useMemo, useState } from 'react'
import { Box, Button, Chip, Dialog, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import ShuffleRoundedIcon from '@mui/icons-material/ShuffleRounded'
import TimelineRoundedIcon from '@mui/icons-material/TimelineRounded'
import { TOKENS } from '../../theme/graphite'
import InfoTip from '../tickets/InfoTip'
import { usePreference } from '../../state/PreferencesContext'
import { IconBtn } from './tmWizard'
import { TmCard, TmViewer } from './tmUi'
import { allPlaces, type Project } from './projectData'
import { pictureAt, roomAt, useWalks, walkPath, type Walk, type WalkDrawing } from './walkData'
import { useLocalPicture } from './localUi'
import { useSmallPicture } from './walkPictures'
import { goTo, openItem } from './workNav'
import { sightingPicture } from './proofFile'
import { SightingView } from './Evidence'
import { counted, fmtDay, STAGE_LABEL, today, tradeLabel, tradesOf, type TradeId, type WorkItem } from './workData'

/** One picture of the site: a view on a walk, a still photo taken on it, or the picture behind a work mark. */
interface Photo {
  id: string
  date: string
  time?: string
  src: string
  levelId: string
  level: string
  room?: string
  what: string
  trade?: TradeId
  /** A 360 picture (opens in the 360 viewer). */
  round?: boolean
  /** Picture of a real walk, in the shared files. */
  file?: { walkId: string; name: string }
  /** A drawn stand-in, not a photo. */
  sample?: boolean
  walk?: { id: string; i: number }
  itemId?: string
  /** The mark behind a work picture. */
  markId?: string
  /** The newest walk of this floor did not pass this room. */
  old?: boolean
}

function walkPhotos(w: Walk, d: WalkDrawing | undefined, levelId: string, level: string): Photo[] {
  // Real videos: their frames are read from the user's folder when the walk is opened, not here.
  if (w.local) return []
  const path = walkPath(w)
  if (!path.length) return []
  const base = { date: w.at.slice(0, 10), levelId, level, round: true }
  const clock = (t: number) => { const x = new Date(`${w.at}Z`); x.setUTCSeconds(x.getUTCSeconds() + t); return x.toISOString().slice(11, 16) }
  const at = (i: number, id: string, what: string): Photo => ({ ...base, id, what, ...(w.real && w.frames?.[i] ? { src: `${w.id}/${w.frames[i]}`, file: { walkId: w.id, name: w.frames[i]! } } : { src: pictureAt(path[i].x, path[i].y, w) }), time: clock(path[i].t), room: roomAt(path[i].x, path[i].y, d)?.name, walk: { id: w.id, i } })
  // One view per room, from the middle of the walker's time in it.
  const rooms = new Map<string, number[]>()
  path.forEach((q, i) => { const r = roomAt(q.x, q.y, d)?.name ?? `part ${Math.floor((i / path.length) * 6)}`; rooms.set(r, [...(rooms.get(r) ?? []), i]) })
  const views = [...rooms.entries()].map(([r, is]) => at(is[Math.floor(is.length / 2)], `${w.id}-${r}`, 'Walk view'))
  const stills = (w.photos ?? []).map((ph) => at(path.reduce((m, q, i) => (Math.abs(q.t - ph.t) < Math.abs(path[m].t - ph.t) ? i : m), 0), ph.id, 'Still photo'))
  return [...views, ...stills]
}

function workPhotos(it: WorkItem, level: string): Photo[] {
  const out = new Map<string, Photo>()
  for (const s of counted(it)) {
    // Same day, stage and note without its own picture: one sample, not one per room.
    const key = s.thumb ? s.id : `${it.id}|${s.date}|${s.stage}|${s.note ?? ''}`
    if (!out.has(key)) out.set(key, { id: key, date: s.date, src: sightingPicture(it, s), levelId: it.levelId, level, room: s.thumb ? s.room : undefined, what: `${tradeLabel(it.trade)}: ${STAGE_LABEL[s.stage].toLowerCase()}`, trade: it.trade, sample: !s.thumb, itemId: it.id, markId: s.id })
  }
  return [...out.values()]
}

/** The picture in the grid; a real walk's small picture arrives a moment later. */
function Shot({ x, sx }: { x: Photo; sx: object }) {
  const small = useSmallPicture(x.file?.walkId, x.file?.name)
  return x.file && !small ? <Box sx={{ ...sx, bgcolor: 'action.hover' }} /> : <Box component="img" loading="lazy" src={small ?? x.src} alt="" sx={sx} />
}
function Round({ x, ...rest }: { x: Photo } & Omit<Parameters<typeof TmViewer>[0], 'src'>) {
  const real = useLocalPicture([], 0, x.file?.name, x.file?.walkId)
  return <TmViewer src={real ?? x.src} {...rest} />
}

const PERIODS = [['latest', 'Latest of every room'], ['14', 'Last 2 weeks'], ['30', 'Last month'], ['91', 'Last 3 months'], ['182', 'Last 6 months'], ['365', 'Last year'], ['all', 'All time'], ['own', 'Choose dates']] as const
const daysAgo = (n: number) => new Date(new Date(`${today()}T12:00Z`).getTime() - n * 864e5).toISOString().slice(0, 10)
/** Same seed, same order: the picks stay put until someone asks for others. */
const hash = (t: string, seed: number) => { let h = 2166136261 ^ seed; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; return Math.imul(h, 1540483477) >>> 0 }
/** A few pictures from different days and places. Real pictures come before drawn samples. */
function mix(all: Photo[], n: number, seed: number) {
  const pool = [...all].sort((a, b) => Number(!!a.sample) - Number(!!b.sample) || hash(a.id, seed) - hash(b.id, seed))
  const out: Photo[] = []
  for (const sameOk of [false, true]) for (const x of pool) {
    if (out.length >= n) break
    if (!out.includes(x) && (sameOk || !out.some((y) => y.src === x.src || (y.level === x.level && y.room === x.room && y.what === x.what)))) out.push(x)
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}
/** The newest picture of every room, floor by floor. A floor nobody walked shows its newest work picture. */
function latestOfRooms(all: Photo[]) {
  const out = new Map<string, Photo>(), last = new Map<string, Photo>()
  for (const x of all) if (x.round && !last.has(x.levelId)) last.set(x.levelId, x)
  for (const x of all) {
    const l = last.get(x.levelId)
    if (l ? !x.round || x.what !== 'Walk view' || (!x.room && x.walk!.id !== l.walk!.id) : false) continue
    const key = l ? `${x.levelId}|${x.room ?? x.id}` : x.levelId
    if (!out.has(key)) out.set(key, l && x.walk!.id !== l.walk!.id ? { ...x, old: true } : x)
  }
  return [...out.values()]
}
const PAGE = 48
const over = { MenuProps: { sx: { zIndex: reportMenuZ } } }

export function SitePhotos({ p, items }: { p: Project; items: WorkItem[] }) {
  const s = useWalks()
  const [period, setPeriod] = usePreference<string>('tm.photos.period', '14', (v) => PERIODS.some(([k]) => k === v))
  const [view, setView] = usePreference<'mix' | 'all'>('tm.photos.view', 'mix', (v) => v === 'mix' || v === 'all')
  const [own, setOwn] = useState({ from: daysAgo(30), to: today() })
  const [level, setLevel] = useState('')
  const [trade, setTrade] = useState<TradeId | ''>('')
  const [seed, setSeed] = useState(1)
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState<string | null>(null)
  const [filter, setFilter] = useState(false)

  const levels = useMemo(() => allPlaces(p).map(({ b, l, floor, section }) => ({ l, section, floor: floor.id, name: `${p.buildings.length > 1 ? `${b.name} · ` : ''}${l.name}` })), [p])
  const all = useMemo(() => levels.flatMap(({ l, name }) => [
    ...s.walks.filter((w) => w.status === 'published' && l.versions.some((v) => v.drawingId === w.drawingId)).flatMap((w) => walkPhotos(w, s.drawings.find((d) => d.id === w.drawingId), l.id, name)),
    ...items.filter((i) => i.levelId === l.id).flatMap((i) => workPhotos(i, name)),
  ]).sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '')), [levels, s.walks, s.drawings, items])
  // A floor shows its sections too; a section also shows the work marked in it, which is kept on the floor.
  const at0 = levels.find((q) => q.l.id === level)
  const place = all.filter((x) => (!at0 || x.levelId === level || (at0.section ? x.levelId === at0.floor && !!x.room?.startsWith(at0.section) : levels.find((q) => q.l.id === x.levelId)?.floor === level)) && (!trade || x.trade === trade))
  const latest = period === 'latest'
  const from = period === 'own' ? own.from : period === 'all' || latest ? '' : daysAgo(Number(period))
  const to = period === 'own' ? own.to || '9' : '9'
  const order = new Map([...levels].reverse().map((q, i) => [q.l.id, i]))
  const hits = latest ? latestOfRooms(place).sort((a, b) => order.get(a.levelId)! - order.get(b.levelId)!) : place.filter((x) => x.date >= from && x.date <= to)
  const list = view === 'mix' && !latest ? mix(hits, 8, seed) : hits.slice(0, shown)
  const chosen = Number(period !== '14') + Number(!!level) + Number(!!trade)
  const at = open ? list.findIndex((x) => x.id === open) : -1
  const reset = <T,>(f: (v: T) => void) => (v: T) => { f(v); setShown(PAGE) }
  // Long periods are grouped by month, short ones by day.
  const spanDays = hits.length ? (new Date(hits[0].date).getTime() - new Date(hits[hits.length - 1].date).getTime()) / 864e5 : 0
  const groupOf = (d: string) => (view === 'mix' ? '' : spanDays > 62 ? new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : fmtDay(d))
  // One picture per floor needs no heading per floor.
  const single = latest && new Set(hits.map((x) => x.levelId)).size === hits.length
  const headOf = (x: Photo) => (latest ? (single ? '' : x.level) : groupOf(x.date))
  const groups = [...new Set(list.map(headOf))]
  const never = latest && !trade && !level ? levels.filter((q) => !q.section && !place.some((x) => levels.find((y) => y.l.id === x.levelId)?.floor === q.floor)) : []
  return (
    <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Seen on site</Typography><InfoTip label="About: seen on site">Latest of every room: the newest picture of each room. Quick look: 8 pictures from different days and rooms. All photos: every one, by date. "Sample" marks a drawn stand-in used in this demo.</InfoTip></Stack>}>
      <Stack direction="row" spacing={0.75} useFlexGap role="toolbar" aria-label="Photos" sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Tool title="Filter" n={chosen} active={chosen > 0} onClick={() => setFilter(true)}><FilterAltRoundedIcon fontSize="small" /></Tool>
        <Typography variant="body2" color="textSecondary" sx={{ pl: 0.75 }}>{[period === 'own' ? `${fmtDay(own.from)} to ${fmtDay(own.to)}` : PERIODS.find(([k]) => k === period)![1], at0?.name, trade && tradeLabel(trade), latest ? `${hits.length} place${hits.length === 1 ? '' : 's'}` : `${hits.length} photo${hits.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</Typography>
        <Box sx={{ flex: 1 }} />
        {view === 'mix' && !latest && hits.length > 8 && <IconBtn label="Show other photos" onClick={() => setSeed(seed + 1)}><ShuffleRoundedIcon /></IconBtn>}
        {!latest && <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && reset(setView)(v)}>
          <ToggleButton value="mix"><Tooltip title="A few photos from different days and rooms, for a quick look"><span>Quick look</span></Tooltip></ToggleButton>
          <ToggleButton value="all"><Tooltip title="Every photo of this period, by date"><span>All photos</span></Tooltip></ToggleButton>
        </ToggleButtonGroup>}
      </Stack>
      <ReportDialog open={filter} icon={<FilterAltRoundedIcon />} title="Filter photos" width={460} onClose={() => setFilter(false)} footer={<><Button color="error" disabled={!chosen} onClick={() => { setPeriod('14'); setLevel(''); setTrade(''); setShown(PAGE) }}>Clear all</Button><Box sx={{ flex: 1 }} /><Button variant="contained" onClick={() => setFilter(false)}>Done</Button></>}>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <TextField select size="small" label="Period" value={period} onChange={(e) => reset(setPeriod)(e.target.value)} slotProps={{ select: over }}>{PERIODS.map(([k, n]) => <MenuItem key={k} value={k}>{n}</MenuItem>)}</TextField>
          {period === 'own' && <Stack direction="row" spacing={2}>{(['from', 'to'] as const).map((k) => <TextField key={k} fullWidth size="small" type="date" label={k === 'from' ? 'From' : 'To'} value={own[k]} onChange={(e) => reset(setOwn)({ ...own, [k]: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />)}</Stack>}
          <TextField select size="small" label="Floor" value={level} onChange={(e) => reset(setLevel)(e.target.value)} slotProps={{ inputLabel: { shrink: true }, select: { ...over, displayEmpty: true } }}><MenuItem value="">All floors</MenuItem>{[...levels].reverse().map(({ l, name }) => <MenuItem key={l.id} value={l.id}>{name}</MenuItem>)}</TextField>
          <TextField select size="small" label="Work" value={trade} onChange={(e) => reset(setTrade)(e.target.value as TradeId | '')} slotProps={{ inputLabel: { shrink: true }, select: { ...over, displayEmpty: true } }}><MenuItem value="">Everything</MenuItem>{tradesOf(p.id).map((t) => <MenuItem key={t.id} value={t.id}>{t.label}</MenuItem>)}</TextField>
        </Stack>
      </ReportDialog>
      {!hits.length && (
        <Stack spacing={1} sx={{ py: 3, alignItems: 'flex-start' }}>
          <Typography>No photos here in this period.</Typography>
          {place.length > 0 ? <Button variant="outlined" onClick={() => setPeriod('all')}>Show all time ({place.length}, latest {fmtDay(place[0].date)})</Button> : <Typography variant="body2" color="textSecondary">Photos appear once a walk is published or work is marked.</Typography>}
        </Stack>
      )}
      {groups.map((g) => (
        <Box key={g}>
          {g && <Typography variant="subtitle2" color="textSecondary" sx={{ mb: 1, fontWeight: TOKENS.weight.medium }}>{g}</Typography>}
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            {list.filter((x) => headOf(x) === g).map((x) => (
              <Box key={x.id} component="button" onClick={() => setOpen(x.id)} aria-label={`${x.what}, ${[x.room, x.level, fmtDay(x.date)].filter(Boolean).join(', ')}`} sx={{ all: 'unset', cursor: 'pointer', minWidth: 0, borderRadius: `${TOKENS.radius.lg}px`, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 } }}>
                <Box sx={{ position: 'relative' }}>
                  <Shot x={x} sx={{ width: '100%', aspectRatio: '8 / 5', objectFit: 'cover', borderRadius: `${TOKENS.radius.lg}px`, display: 'block' }} />
                  {x.sample && <Chip size="small" label="Sample" sx={{ position: 'absolute', top: 6, left: 6, height: 20, bgcolor: TOKENS.overlay.bg, color: TOKENS.overlay.text }} />}
                </Box>
                <Typography variant="body2" noWrap sx={{ mt: 0.5, fontWeight: TOKENS.weight.medium }}>{[x.room, x.level].filter(Boolean).join(' · ')}</Typography>
                <Typography variant="caption" color="textSecondary" noWrap sx={{ display: 'block' }}>{fmtDay(x.date)} · {x.old ? 'not in the last walk' : x.what}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
      {(view === 'all' || latest) && hits.length > shown && <Button variant="outlined" sx={{ alignSelf: 'center' }} onClick={() => setShown(shown + PAGE)}>Show more ({hits.length - shown} left)</Button>}
      {never.length > 0 && <Typography variant="body2" color="textSecondary">Never walked: {never.map((q) => q.name).join(', ')}</Typography>}
      <PhotoDialog items={items} x={list[at]} onClose={() => setOpen(null)} onStep={(d) => { const n = list[at + d]; if (n) setOpen(n.id) }} first={at <= 0} last={at >= list.length - 1} />
    </TmCard>
  )
}

function PhotoDialog({ items, x, onClose, onStep, first, last }: { items: WorkItem[]; x?: Photo; onClose: () => void; onStep: (d: number) => void; first: boolean; last: boolean }) {
  const [view, setView] = useState({ yaw: x?.file ? 180 : 0, pitch: 0, fov: 90 })
  const real = !!x?.file
  useEffect(() => setView((v) => ({ ...v, yaw: real ? 180 : 0 })), [real]) // a real picture opens looking the way the camera faced
  const it = x?.itemId ? items.find((i) => i.id === x.itemId) : undefined, mark = it?.sightings.find((q) => q.id === x!.markId)
  return (
    <Dialog open={!!x} onClose={onClose} maxWidth="lg" fullWidth onKeyDown={(e) => { if (e.key === 'ArrowRight' && !last) onStep(1); if (e.key === 'ArrowLeft' && !first) onStep(-1) }}>
      {x && (
        <>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, py: 1.25 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="h6" noWrap>{[x.room, x.level].filter(Boolean).join(' · ')}</Typography>
              <Typography variant="caption" color="textSecondary">{[fmtDay(x.date), x.time, x.what, x.sample && 'sample picture'].filter(Boolean).join(' · ')}</Typography>
            </Box>
            {x.walk && <Button startIcon={<DirectionsWalkRoundedIcon />} onClick={() => goTo({ tab: 'walkthrough', walk: x.walk })}>Open in the walk</Button>}
            {x.itemId && <Button startIcon={<TimelineRoundedIcon />} onClick={() => { onClose(); openItem(x.itemId!) }}>Timeline of this work</Button>}
            <IconBtn label="Previous photo" disabled={first} onClick={() => onStep(-1)}><ChevronLeftRoundedIcon /></IconBtn>
            <IconBtn label="Next photo" disabled={last} onClick={() => onStep(1)}><ChevronRightRoundedIcon /></IconBtn>
            <IconBtn close label="Close" onClick={onClose}><CloseRoundedIcon /></IconBtn>
          </Stack>
          <Box sx={{ px: 2, pb: 2 }}>
            {it && mark ? <SightingView key={mark.id} it={it} s={mark} height="68vh" /> : x.round ? <Round key={x.id} x={x} view={view} onViewChange={setView} height="68vh" snapshot={false} info={x.what} />
              : <Box component="img" src={x.src} alt={`${x.what}, ${x.level}`} sx={{ width: '100%', height: '68vh', objectFit: 'contain', display: 'block', bgcolor: 'action.hover', borderRadius: `${TOKENS.radius.md}px` }} />}
          </Box>
        </>
      )}
    </Dialog>
  )
}
