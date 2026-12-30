import { useMemo, useRef, useState } from 'react'
import { Box, Button, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import LinkRoundedIcon from '@mui/icons-material/LinkRounded'
import LockRoundedIcon from '@mui/icons-material/LockRounded'
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded'
import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded'
import type { View } from '../earth/panoramaMath'
import { TOKENS, readable } from '../../theme/graphite'
import { usePreference } from '../../state/PreferencesContext'
import InfoTip from '../tickets/InfoTip'
import { IconBtn } from './tmWizard'
import { TmViewer, useTmSetting, type ViewMenu } from './tmUi'
import { WalkMap } from './WalkMap'
import { PathChevrons } from './walkTools'
import { useLocalPicture, walkFiles } from './localUi'
import { drawingPlace } from './projectData'
import { lookAt, spotOf, TicketMarks, useTicketPins, useWalkTickets } from './WalkTickets'
import { atSecond, camYaw, dateLook, fmtAt, isReal, matchAt, perMetre, pictureAt, useWalks, walkPath, type PathPoint, type Walk } from './walkData'

type XY = { x: number; y: number }
/** The same real place on both drawings. */
interface Pair { a: XY; b: XY }

/** Turn, scale and shift that carry drawing A onto drawing B, from two places known on both. */
function carry([p, q]: Pair[], back: boolean) {
  const [f1, f2, t1, t2] = back ? [p.b, q.b, p.a, q.a] : [p.a, q.a, p.b, q.b]
  const fx = f2.x - f1.x, fy = f2.y - f1.y, tx = t2.x - t1.x, ty = t2.y - t1.y, n = fx * fx + fy * fy
  const c = (fx * tx + fy * ty) / n, s = (fx * ty - fy * tx) / n
  return { at: (v: XY): XY => ({ x: t1.x + c * (v.x - f1.x) - s * (v.y - f1.y), y: t1.y + s * (v.x - f1.x) + c * (v.y - f1.y) }), turn: (Math.atan2(s, c) * 180) / Math.PI }
}
const isPairs = (v: unknown): v is Record<string, Pair[]> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Two walks made on two versions of a drawing: each side has its own drawing and its own recording. */
export function VersionCompare({ walks, first, second, startAt, startView, height, onClose }: { walks: Walk[]; first: string; second: string; startAt: number; startView: View; height: string; onClose: () => void }) {
  const [ids, setIds] = useState<[string, string]>([first, second])
  const [i, setI] = useState<[number, number]>([startAt, 0])
  const [views, setViews] = useState<[View, View]>([startView, startView])
  const [turnTogether, setTurnTogether] = useState(true)
  const [saved, setSaved] = usePreference<Record<string, Pair[]>>('tm.walk.samePlaces', {}, isPairs)
  const [together, setTogether] = useState(true)
  const [near] = useTmSetting('walk.radiusM', 0.5)
  const t = useWalkTickets()
  const w = ids.map((id) => walks.find((x) => x.id === id) ?? walks[0]) as [Walk, Walk]
  const pathA = useMemo(() => walkPath(w[0]), [w[0]]) // eslint-disable-line react-hooks/exhaustive-deps
  const pathB = useMemo(() => walkPath(w[1]), [w[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  const paths: [PathPoint[], PathPoint[]] = [pathA, pathB]
  const k = [0, 1].map((s) => Math.max(0, Math.min(paths[s].length - 1, i[s]))) as [number, number]
  const p = [paths[0][k[0]], paths[1][k[1]]] as [PathPoint, PathPoint]
  const sameDrawing = w[0].drawingId === w[1].drawingId
  // Kept per pair of drawings, always in one order, so the match also works with the sides swapped.
  const flip = w[0].drawingId > w[1].drawingId
  const key = [w[0].drawingId, w[1].drawingId].sort().join('|')
  const pairs = (saved[key] ?? []).map((x) => (flip ? { a: x.b, b: x.a } : x))
  const matched = sameDrawing || pairs.length === 2
  const go = (s: 0 | 1, j: number) => {
    const next: [number, number] = [k[0], k[1]]
    next[s] = Math.max(0, Math.min(paths[s].length - 1, j))
    if (matched && together) {
      const from = paths[s][next[s]]
      const to = sameDrawing ? from : carry(pairs, s === 1).at(from)
      const q = matchAt(to, paths[1 - s], near).nearest
      if (q) next[1 - s] = paths[1 - s].indexOf(q)
    }
    setI(next)
  }
  // How far the other recording is from the same real place.
  const gap = matched && together ? Math.hypot(p[1].x - (sameDrawing ? p[0] : carry(pairs, false).at(p[0])).x, p[1].y - (sameDrawing ? p[0] : carry(pairs, false).at(p[0])).y) / perMetre(w[1].drawingId) : 0
  const setPairs = (next: Pair[]) => setSaved({ ...saved, [key]: next.map((x) => (flip ? { a: x.b, b: x.a } : x)) })
  const close = pairs.length === 1 && (Math.hypot(p[0].x - pairs[0].a.x, p[0].y - pairs[0].a.y) < perMetre(w[0].drawingId) * 1.5 || Math.hypot(p[1].x - pairs[0].b.x, p[1].y - pairs[0].b.y) < perMetre(w[1].drawingId) * 1.5)
  const match = () => {
    const next = [...pairs, { a: { x: p[0].x, y: p[0].y }, b: { x: p[1].x, y: p[1].y } }]
    setPairs(next)
    setTogether(true)
  }
  const look = (s: 0 | 1, v: View) => {
    const d = { yaw: v.yaw - views[s].yaw, pitch: v.pitch - views[s].pitch, fov: v.fov - views[s].fov }
    const o = views[1 - s]
    const other = turnTogether ? { yaw: ((o.yaw + d.yaw + 540) % 360) - 180, pitch: o.pitch + d.pitch, fov: o.fov + d.fov } : o
    setViews(s === 0 ? [v, other] : [other, v])
  }
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', minHeight: 40 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium }}>Compare versions</Typography>
        <InfoTip label="About: comparing versions">Each side has its own drawing and its own recording. Walls may have moved between versions, so the system cannot know which spot is the same. Go to one real place on both sides and press Same place, then do it at a second place far from it. After that, both sides move together.</InfoTip>
        {!matched && (
          <>
            <Button size="small" variant="contained" startIcon={<MyLocationRoundedIcon />} disabled={close} onClick={match}>Same place ({pairs.length + 1} of 2)</Button>
            <Typography variant="body2" color="textSecondary">{pairs.length ? (close ? 'Now move both sides to a second place, away from the first' : 'Press when both sides show the second place') : 'Move both sides to the same corner or door, then press'}</Typography>
          </>
        )}
        {matched && gap > near && <Chip size="small" label={`Nearest view on the right is ${gap.toFixed(1)} m away`} sx={{ color: (th) => readable(TOKENS.status.warning, th.palette.mode) }} />}
        <Box sx={{ flex: 1 }} />
        {matched && <IconBtn label={together ? 'Both sides move together (click to move alone)' : 'Each side moves alone (click to move together)'} active={together} onClick={() => setTogether(!together)}><LinkRoundedIcon /></IconBtn>}
        {matched && !sameDrawing && <Button size="small" onClick={() => setPairs([])}>Match again</Button>}
        <IconBtn label={turnTogether ? 'Both views turn together (click to turn alone)' : 'Each view turns alone (click to turn together)'} active={turnTogether} onClick={() => setTurnTogether(!turnTogether)}>{turnTogether ? <LockRoundedIcon /> : <LockOpenRoundedIcon />}</IconBtn>
        <IconBtn label="Close compare" close onClick={onClose}><CloseRoundedIcon /></IconBtn>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 1.5 }}>
        {([0, 1] as const).map((s) => (
          <Side key={s} walk={w[s]} walks={walks} path={paths[s]} k={k[s]} view={views[s]} height={height} matches={pairs.map((x) => (s === 0 ? x.a : x.b))}
            onWalk={(id) => { const next: [string, string] = [...ids]; next[s] = id; setIds(next); setI(s === 0 ? [0, k[1]] : [k[0], 0]) }}
            onGo={(j) => go(s, j)} onView={(v) => look(s, v)} tickets={t} />
        ))}
      </Box>
      {t.ui}
    </Stack>
  )
}

function Side({ walk, walks, path, k, view, height, matches, onWalk, onGo, onView, tickets }: { walk: Walk; walks: Walk[]; path: PathPoint[]; k: number; view: View; height: string; matches: XY[]; onWalk: (id: string) => void; onGo: (j: number) => void; onView: (v: View) => void; tickets: ReturnType<typeof useWalkTickets> }) {
  const s = useWalks()
  const drawing = s.drawings.find((d) => d.id === walk.drawingId) ?? s.drawings[0]
  const p = path[k]
  const live = useLocalPicture(walkFiles(walk), p.t, walk.frames?.[p.i], walk.id)
  const spot = atSecond(p.t, walk.drawingId)
  const [size] = useTmSetting('walk.arrowSize', 54)
  const [opacity] = useTmSetting('walk.arrowOpacity', 80)
  const [camH] = useTmSetting('walk.cameraHeightM', 1.7)
  const pins = useTicketPins(drawing.id)
  const shot = useRef<(() => ViewMenu) | null>(null)
  const name = (x: Walk) => { const v = drawingPlace(x.drawingId)?.version.version; return `${v ? `v${v} · ` : ''}${fmtAt(x.at)}` }
  const box = { borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', border: 1, borderColor: 'divider', position: 'relative' } as const
  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <TextField select size="small" label="Drawing version and walk" value={walk.id} onChange={(e) => onWalk(e.target.value)}>{walks.map((x) => <MenuItem key={x.id} value={x.id}>{name(x)}</MenuItem>)}</TextField>
      <Box sx={{ ...box, height: `calc(${height} * 0.42)`, bgcolor: 'background.paper' }}>
        <WalkMap drawing={drawing} path={path} at={p} yaw={camYaw(walk, p, view.yaw)} fov={view.fov} onPointClick={(q) => onGo(path.indexOf(q))} start={walk.start} end={walk.end}
          marks={matches.map((m, n) => ({ ...m, label: String(n + 1), color: TOKENS.data.calibration }))} tickets={pins} onTicketClick={(id, el) => tickets.openPin(id, el, () => (shot.current ? spotOf(walk, drawing, p, k, shot.current()) : null), (q) => { const v = lookAt(q, walk, path); if (v) { onGo(v.i); onView({ ...view, yaw: v.yaw, pitch: v.pitch }) } })} />
      </Box>
      <Box sx={box}>
        <TmViewer snapshot={false} src={live ?? pictureAt(spot.x, spot.y, walk)} filter={dateLook(walk.at, walk.drawingId)} view={view} onViewChange={onView} height={`calc(${height} * 0.5)`} fadeKey={live ?? pictureAt(spot.x, spot.y, walk)} shotRef={shot} marks={<TicketMarks walk={walk} at={p} tickets={tickets} />}
          onMenu={(m) => tickets.openMenu(spotOf(walk, drawing, p, k, m), m)}
          info={<strong>{name(walk)}</strong>}
          overlay={<PathChevrons perM={perMetre(walk.drawingId)} path={path} i={k} view={isReal(walk) ? { ...view, yaw: camYaw(walk, p, view.yaw) } : view} heightM={camH} size={size} opacity={opacity} onGo={onGo} />} />
      </Box>
    </Stack>
  )
}
