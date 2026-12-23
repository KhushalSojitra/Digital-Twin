import { useState } from 'react'
import { alpha, Box, Button, Stack, Tooltip, Typography, useTheme } from '@mui/material'
import { TOKENS, cardShadow, readable } from '../../theme/graphite'
import { TmCard } from './tmUi'
import { currentVersion, versionsOf, type Project } from './projectData'
import { useWalks, type Room } from './walkData'
import { PACE_COLOR, paceText } from './PlanPages'
import { fmtDay, itemShare, itemStage, levelProgress, pace, roomState, STAGE_LABEL, tradeLabel, WHOLE, worstPace, type LevelProgress, type PaceKind, type WorkItem } from './workData'
import { goTo, openItem } from './workNav'

const S = TOKENS.status
const DONE = S.success
const LEGEND: { c: string; t: string }[] = [
  { c: DONE, t: 'Finished or on plan' }, { c: PACE_COLOR.ahead, t: 'Ahead' }, { c: PACE_COLOR.over, t: 'Running over' }, { c: PACE_COLOR.late, t: 'Late to start' }, { c: PACE_COLOR.none, t: 'No dates' },
]
const look = (r: LevelProgress): { c: string; kind: PaceKind; t: string } => {
  if (r.stage === 'done') return { c: DONE, kind: 'done', t: 'Finished' }
  if (!r.its.length) return { c: PACE_COLOR.none, kind: 'none', t: 'Not tracked yet' }
  const x = worstPace(r.its)
  const it = x.days ? r.its.find((i) => { const y = pace(i); return y.kind === x.kind && y.days === x.days }) : undefined
  return { c: PACE_COLOR[x.kind], kind: x.kind, t: it ? `${tradeLabel(it.trade)}: ${paceText(x).toLowerCase()}` : paceText(x) }
}

/**
 * The building as people see it: floors on top of each other, filled as far as the work is, coloured by the plan.
 * A villa, a building under three floors or an outside area is drawn floor by floor with its rooms instead.
 */
export function BuildingPicture({ p, items }: { p: Project; items: WorkItem[] }) {
  const rows = levelProgress(p, items)
  const bad = [...rows].filter((r) => r.its.length && r.stage !== 'done').sort((a, b) => worstPace(b.its).days - worstPace(a.its).days)
  const [pick, setPick] = useState((bad[0] ?? rows[0])?.l.id)
  const row = rows.find((r) => r.l.id === pick) ?? rows[0]
  if (!row) return null
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 380px' }, alignItems: 'start' }}>
      <Box sx={(t) => ({ p: 2, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode) })}>
        <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }}>
          {LEGEND.map((x) => <Stack key={x.t} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}><Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: x.c }} /><Typography variant="caption" color="textSecondary">{x.t}</Typography></Stack>)}
        </Stack>
        <Stack direction="row" spacing={5} sx={{ overflowX: 'auto', alignItems: 'flex-end', justifyContent: p.buildings.length < 4 ? 'space-evenly' : 'flex-start', pb: 1 }}>
          {p.buildings.map((b) => {
            const mine = rows.filter((r) => r.b.id === b.id)
            if (!mine.length) return null
            const low = b.outside || p.type === 'Villa' || mine.length < 3
            return <Box key={b.id} sx={{ flexShrink: 0, textAlign: 'center' }}>{low ? <House rows={mine} pick={row.l.id} onPick={setPick} roof={!b.outside} /> : <Tower rows={mine} wide={['Mall', 'Hospital'].includes(p.type)} pick={row.l.id} onPick={setPick} />}<Typography variant="body2" sx={{ mt: 1, fontWeight: TOKENS.weight.medium }}>{b.name}</Typography></Box>
          })}
        </Stack>
      </Box>
      <FloorCard p={p} r={row} />
    </Box>
  )
}

const slab = (c: string, done: number, dark: boolean) => `linear-gradient(90deg, ${alpha(c, dark ? 0.75 : 0.7)} ${done}%, ${alpha(c, dark ? 0.2 : 0.14)} ${done}%)`
interface Part { rows: LevelProgress[]; pick: string; onPick: (id: string) => void }

function Tower({ rows, wide, pick, onPick }: Part & { wide?: boolean }) {
  const dark = useTheme().palette.mode === 'dark'
  const gap = rows.length > 60 ? 1 : 2
  const h = Math.max(3, Math.min(34, 520 / rows.length - gap))
  // Names only where they fit: every floor, else about every 18 px.
  const every = Math.max(1, Math.ceil(18 / (h + gap)))
  const ground = rows.findIndex((r) => r.l.kind === 'basement' || r.l.kind === 'foundation')
  return (
    <Box sx={{ width: wide ? 380 : 290 }}>
      {rows.map((r, i) => {
        const x = look(r), on = r.l.id === pick, under = r.l.kind === 'basement' || r.l.kind === 'foundation', fromBottom = rows.length - 1 - i
        return (
          <Box key={r.l.id}>
            {i === ground && <Box sx={{ borderTop: 3, borderColor: 'text.primary', my: '3px', ml: '96px' }} />}
            <Tooltip title={`${r.l.name}: ${r.done}% done · ${x.t}`} placement="right">
              <Stack direction="row" component="button" onClick={() => onPick(r.l.id)} aria-pressed={on} aria-label={`${r.l.name}: ${r.done}% done, ${x.t}`} sx={{ all: 'unset', display: 'flex', width: '100%', cursor: 'pointer', alignItems: 'center', height: `${h}px`, mb: `${gap}px`, '&:focus-visible > div': { outline: 2, outlineColor: 'primary.main' } }}>
                <Typography variant="caption" noWrap sx={{ width: 88, pr: 1, textAlign: 'right', lineHeight: `${h}px`, overflow: 'visible', fontWeight: on ? TOKENS.weight.medium : undefined }} color={on ? 'textPrimary' : 'textSecondary'}>{on || fromBottom % every === 0 ? r.l.name : ''}</Typography>
                <Box sx={{ flex: 1, height: '100%', borderRadius: h < 10 ? '1px' : '3px', mx: under ? '10px' : 0, background: slab(x.c, r.done, dark), outline: on ? 2 : 0, outlineColor: 'text.primary', outlineStyle: 'solid', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', pr: 1 }}>
                  {h >= 16 && <Typography variant="caption" sx={{ lineHeight: 1 }}>{r.done}%</Typography>}
                </Box>
              </Stack>
            </Tooltip>
          </Box>
        )
      })}
      {ground < 0 && <Box sx={{ borderTop: 3, borderColor: 'text.primary', mt: '3px', ml: '80px' }} />}
    </Box>
  )
}

/** How far one room is, over every work that covers it. */
function roomDone(its: WorkItem[], room: string) {
  const mine = its.filter((i) => i.rooms.includes(room) || i.rooms.includes(WHOLE))
  const st = mine.map((i) => roomState(i, room).stage)
  return mine.length ? Math.round((st.reduce((n, s) => n + (s === 'done' ? 1 : s === 'active' ? 0.5 : 0), 0) / mine.length) * 100) : null
}
function House({ rows, pick, onPick, roof }: Part & { roof: boolean }) {
  const theme = useTheme(), dark = theme.palette.mode === 'dark'
  const { drawings } = useWalks()
  const W = roof ? 460 : 260
  return (
    <Box sx={{ width: W }}>
      {roof && <Box component="svg" viewBox="0 0 460 56" aria-hidden sx={{ display: 'block', width: '100%' }}><path d="M8 54L230 6L452 54Z" fill={alpha(theme.palette.text.primary, 0.12)} stroke={theme.palette.text.secondary} strokeWidth="2" /></Box>}
      {rows.map((r) => {
        const x = look(r), on = r.l.id === pick
        const d = drawings.find((q) => q.id === currentVersion(r.l)?.drawingId)
        const names = [...new Set(r.its.flatMap((i) => i.rooms))].filter((n) => n !== WHOLE)
        const drawn = d?.rooms?.filter((q) => !q.outdoor && names.includes(q.name))
        const color = (n: number | null) => (n === null ? alpha(theme.palette.text.primary, 0.08) : slab(x.c, n, dark))
        return (
          <Box key={r.l.id} component="button" onClick={() => onPick(r.l.id)} aria-pressed={on} aria-label={`${r.l.name}: ${r.done}% done, ${x.t}`} sx={{ all: 'unset', boxSizing: 'border-box', display: 'block', width: '100%', cursor: 'pointer', p: 1, border: 2, borderColor: on ? 'text.primary' : 'divider', mb: '3px', borderRadius: '4px', '&:focus-visible': { borderColor: 'primary.main' } }}>
            <Stack direction="row" spacing={1} sx={{ mb: 0.75, alignItems: 'baseline' }}><Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{r.l.name}</Typography><Typography variant="caption" sx={{ flex: 1, color: x.kind === 'none' ? 'text.secondary' : readable(x.c, theme.palette.mode) }}>{x.t}</Typography><Typography variant="body2">{r.done}%</Typography></Stack>
            {drawn?.length ? <Plan rooms={drawn} done={(n) => roomDone(r.its, n)} color={color} />
              : names.length ? <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3px' }}>{names.map((n) => <Box key={n} sx={{ background: color(roomDone(r.its, n)), borderRadius: '3px', px: 0.5, py: 1 }}><Typography variant="caption" noWrap component="div">{n}</Typography></Box>)}</Box>
                : <Box sx={{ height: 64, borderRadius: '3px', background: slab(x.c, r.done, dark) }} />}
          </Box>
        )
      })}
      <Box sx={{ borderTop: 3, borderColor: 'text.primary' }} />
    </Box>
  )
}
function Plan({ rooms, done, color }: { rooms: Room[]; done: (n: string) => number | null; color: (n: number | null) => string }) {
  const x0 = Math.min(...rooms.map((r) => r.x)), y0 = Math.min(...rooms.map((r) => r.y)), x1 = Math.max(...rooms.map((r) => r.x + r.w)), y1 = Math.max(...rooms.map((r) => r.y + r.h))
  const pc = (v: number, n: number) => `${(v / n) * 100}%`
  return (
    <Box sx={{ position: 'relative', aspectRatio: `${x1 - x0} / ${(y1 - y0) * 0.62}` }}>
      {rooms.map((r) => { const n = done(r.name); return (
        <Tooltip key={r.name} title={`${r.name}: ${n === null ? 'not tracked' : `${n}% done`}`}>
          <Box sx={{ position: 'absolute', left: pc(r.x - x0, x1 - x0), top: pc(r.y - y0, y1 - y0), width: `calc(${pc(r.w, x1 - x0)} - 3px)`, height: `calc(${pc(r.h, y1 - y0)} - 3px)`, background: color(n), borderRadius: '3px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Typography variant="caption" noWrap sx={{ px: 0.25 }}>{r.name}</Typography></Box>
        </Tooltip>) })}
    </Box>
  )
}

function FloorCard({ p, r }: { p: Project; r: LevelProgress }) {
  const { walks } = useWalks()
  const ids = new Set(versionsOf(r.l).map((v) => v.drawingId))
  const walk = walks.filter((w) => w.status === 'published' && ids.has(w.drawingId)).sort((a, b) => b.at.localeCompare(a.at))[0]
  const its = [...r.its].sort((a, b) => Number(itemStage(a) === 'done') - Number(itemStage(b) === 'done') || pace(b).days - pace(a).days)
  return (
    <TmCard title={`${p.buildings.length > 1 ? `${r.b.name} · ` : ''}${r.l.name} · ${r.done}%`} actions={walk && <Button size="small" onClick={() => goTo({ tab: 'walkthrough', project: p.id, walk: { id: walk.id } })}>Walk through</Button>}>
      <Box>
        {its.map((i) => { const x = pace(i), st = itemStage(i), done = st === 'done', c = done && x.kind === 'none' ? DONE : PACE_COLOR[x.kind]; return (
          <Box key={i.id} component="button" onClick={() => openItem(i.id)} sx={{ all: 'unset', boxSizing: 'border-box', display: 'block', width: '100%', cursor: 'pointer', py: 0.75, borderBottom: 1, borderColor: 'divider', '&:hover, &:focus-visible': { bgcolor: 'action.hover' } }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}><Typography variant="body2" sx={{ flex: 1, fontWeight: TOKENS.weight.medium }}>{tradeLabel(i.trade)}</Typography><Typography variant="caption" sx={{ color: (t) => (x.kind === 'none' && !done ? 'text.secondary' : readable(c, t.palette.mode)) }}>{done ? (x.kind === 'ahead' ? `Finished ${x.days} day${x.days === 1 ? '' : 's'} early` : x.kind === 'slow' ? paceText(x) : 'Finished') : x.days ? paceText(x) : STAGE_LABEL[st]}</Typography><Typography variant="body2" sx={{ width: 40, textAlign: 'right' }}>{Math.round(itemShare(i) * 100)}%</Typography></Stack>
            <Typography variant="caption" color="textSecondary">{[i.contractor, i.plannedEnd && `planned finish ${fmtDay(i.plannedEnd)}`].filter(Boolean).join(' · ') || 'No dates'}</Typography>
          </Box>) })}
        {!its.length && <Typography variant="body2" color="textSecondary">This floor is not tracked yet.</Typography>}
      </Box>
    </TmCard>
  )
}
