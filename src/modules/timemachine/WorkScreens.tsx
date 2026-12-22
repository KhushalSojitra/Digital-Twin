import { useEffect, useState, type ReactNode } from 'react'
import { alpha, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined'
import LinkRoundedIcon from '@mui/icons-material/LinkRounded'
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import { TOKENS, cardShadow, readable } from '../../theme/graphite'
import InfoTip from '../tickets/InfoTip'
import { askConfirm } from '../../components/AskDialog'
import { IconBtn } from './tmWizard'
import { TmCard } from './tmUi'
import { AiButton } from './aiAssistant'
import { Signature } from './projectLook'
import { useProjects, type Project } from './projectData'
import { getWalkState } from './walkData'
import { SitePhotos } from './SitePhotos'
import { IconTabs, type IconTabItem } from '../../components/ui/figma'
import DonutLargeRoundedIcon from '@mui/icons-material/DonutLargeRounded'
import TableRowsRoundedIcon from '@mui/icons-material/TableRowsRounded'
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined'
import { closeItem, goTo, openItem, useNav } from './workNav'
import { fingerprint, saveProof, sightingPicture } from './proofFile'
import {
  counted, finding, fmtDay, isBehind, itemPlace, itemShare, itemStage, levelProgress, longestGap, projectProgress, roomSightings, roomState, STAGE_LABEL, today, TRADES, tradeLabel,
  useWork, VERDICT_LABEL, workActions, type Claim, type LevelProgress, type Sighting, type Stage, type Verdict, type WorkItem,
} from './workData'

const S = TOKENS.status
const STAGE_COLOR: Record<Stage, string> = { none: TOKENS.data.neutral, active: S.info, done: S.success }
const VERDICT_COLOR: Record<Verdict, string> = { open: TOKENS.data.neutral, done: S.success, partly: S.warning, notdone: S.danger }
const STALE = 14
const ago = (d?: string) => (d ? Math.round((new Date(today()).getTime() - new Date(d).getTime()) / 864e5) : Infinity)

function Tag({ color, children }: { color: string; children: ReactNode }) {
  return <Chip size="small" label={children} sx={{ height: 22, fontWeight: TOKENS.weight.medium, bgcolor: alpha(color, 0.12), color: (t) => readable(color, t.palette.mode) }} />
}

/** Done so far, with a mark where the plan says it should be today. */
export function ProgressBar({ done, planned, h = 8 }: { done: number; planned: number | null; h?: number }) {
  return (
    <Tooltip title={`${done}% done${planned === null ? '' : `, plan says ${planned}% by today`}`}>
      <Box role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={100} sx={(t) => ({ position: 'relative', height: h, borderRadius: h, bgcolor: alpha(t.palette.text.primary, 0.1) })}>
        <Box sx={{ position: 'absolute', inset: 0, width: `${done}%`, borderRadius: h, bgcolor: 'primary.main' }} />
        {planned !== null && planned > 0 && planned < 100 && <Box sx={{ position: 'absolute', left: `calc(${planned}% - 1px)`, top: -3, bottom: -3, width: 2, borderRadius: 1, bgcolor: 'text.primary' }} />}
      </Box>
    </Tooltip>
  )
}

/* ================================================================ Progress: every project, how far the work is */
export function ProgressScreen() {
  const nav = useNav()
  const projects = useProjects()
  const p = projects.find((x) => x.id === nav.project)
  return p ? <ProjectProgress key={p.id} p={p} /> : <ProgressHome />
}

function ProgressHome() {
  const projects = useProjects().filter((p) => !p.archived)
  const w = useWork()
  const rows = projects.map((p) => ({ p, pr: projectProgress(p.id, w.items) })).sort((a, b) => b.pr.behind.length - a.pr.behind.length)
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h6">Work so far</Typography>
        <InfoTip label="About: progress">Each trade on each level counts the same. A room counts half when work is in progress and full when it is seen done on a walk. The thin mark is where the plan says the work should be today. This measures work seen, not money spent.</InfoTip>
        <Box sx={{ flex: 1 }} />
        <AiButton where="All projects" suggestions={['When did the electrical work start and finish in Villa A?', 'What is behind plan?', 'What changed in the last two weeks?', 'बिजली का काम कब शुरू हुआ और कब खत्म हुआ?']} />
      </Stack>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
        {rows.map(({ p, pr }) => (
          <Box key={p.id} role="button" tabIndex={0} onClick={() => goTo({ tab: 'progress', project: p.id })} onKeyDown={(e) => e.key === 'Enter' && goTo({ tab: 'progress', project: p.id })}
            sx={(t) => ({ cursor: 'pointer', borderRadius: `${TOKENS.radius.lg}px`, p: 1, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode), '&:hover': { boxShadow: cardShadow(t.palette.mode, true) } })}>
            <Box sx={{ position: 'relative' }}>
              <Signature p={p} h={120} />
              <Box sx={{ position: 'absolute', left: 14, right: 14, bottom: 10, color: '#FFFFFF' }}>
                <Typography sx={{ fontFamily: TOKENS.font.heading, fontSize: 20, lineHeight: 1.2 }}>{p.name}</Typography>
                <Typography variant="caption">{p.city}</Typography>
              </Box>
            </Box>
            <Box sx={{ px: 0.75, pt: 1.25, pb: 0.75 }}>
              {pr.items.length ? (
                <>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mb: 0.75 }}>
                    <Typography sx={{ fontFamily: TOKENS.font.heading, fontSize: TOKENS.size.title1, fontWeight: TOKENS.weight.display, lineHeight: 1 }}>{pr.done}%</Typography>
                    <Typography variant="body2" color="textSecondary" sx={{ flex: 1 }}>done</Typography>
                    {pr.behind.length > 0 ? <Tag color={S.warning}>{`${pr.behind.length} job${pr.behind.length === 1 ? '' : 's'} behind plan`}</Tag> : pr.planned !== null && pr.done > 0 && pr.done < 100 ? <Tag color={S.success}>On plan</Tag> : null}
                  </Stack>
                  <ProgressBar done={pr.done} planned={pr.planned} />
                  <Typography variant="body2" noWrap sx={{ mt: 1 }}>{pr.done === 100 ? 'All tracked work done' : pr.now.length ? `Now: ${pr.now.map(tradeLabel).join(', ')}` : pr.asOf ? 'Nothing in progress' : 'Work not started'}</Typography>
                  <Typography variant="caption" sx={{ color: (t) => (pr.asOf && ago(pr.asOf) > STALE && pr.done < 100 ? readable(S.warning, t.palette.mode) : 'text.secondary') }}>{pr.asOf ? `Last seen ${fmtDay(pr.asOf)}` : 'Not walked yet'}</Typography>
                </>
              ) : <Typography variant="body2" color="textSecondary" sx={{ py: 1 }}>Work is not tracked here yet.</Typography>}
            </Box>
          </Box>
        ))}
      </Box>
    </Stack>
  )
}

type ProgressView = 'work' | 'levels' | 'photos'
const PROGRESS_TABS: IconTabItem<ProgressView>[] = [
  { value: 'work', label: 'Work so far', icon: <DonutLargeRoundedIcon /> },
  { value: 'levels', label: 'By level', icon: <TableRowsRoundedIcon /> },
  { value: 'photos', label: 'Seen on site', icon: <PhotoLibraryOutlinedIcon /> },
]

const FLOOR_TEXT: Record<Stage, string> = { done: 'Completed', active: 'In progress', none: 'Not started' }
/** Which floors are finished, which are not, and what is left on each. */
function Floors({ p, items }: { p: Project; items: WorkItem[] }) {
  const [only, setOnly] = useState<Stage | null>(null)
  const every = levelProgress(p, items)
  const rows = every.filter((r) => r.its.length)
  const missing = every.length - rows.length
  const shown = rows.filter((r) => !only || r.stage === only)
  const row = (r: LevelProgress) => (
    <TableRow key={r.l.id}>
      <TableCell sx={{ fontWeight: TOKENS.weight.medium, whiteSpace: 'nowrap' }}>{p.buildings.length > 1 ? `${r.b.name} · ` : ''}{r.l.name}</TableCell>
      <TableCell><Tag color={STAGE_COLOR[r.stage]}>{FLOOR_TEXT[r.stage]}</Tag></TableCell>
      <TableCell sx={{ minWidth: 140 }}><Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Box sx={{ flex: 1 }}><ProgressBar done={r.done} planned={null} /></Box><Typography variant="body2" sx={{ width: 40, textAlign: 'right' }}>{r.done}%</Typography></Stack></TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{r.its.length - r.left.length} of {r.its.length}</TableCell>
      <TableCell>
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {r.left.length ? r.left.map((i) => (
            <Tooltip key={i.id} title={`${STAGE_LABEL[itemStage(i)]}${isBehind(i) ? ', behind plan' : ''}. Click for pictures and dates`}>
              <Chip size="small" clickable onClick={() => openItem(i.id)} label={tradeLabel(i.trade)} icon={isBehind(i) ? <WarningAmberRoundedIcon /> : undefined} variant={itemStage(i) === 'active' ? 'filled' : 'outlined'} sx={{ height: 24, '& .MuiChip-icon': { color: S.warning, fontSize: 16 } }} />
            </Tooltip>
          )) : <Typography variant="body2" color="textSecondary">Nothing left</Typography>}
        </Stack>
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{r.plannedEnd ? fmtDay(r.plannedEnd) : '—'}</TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{r.asOf ? fmtDay(r.asOf) : 'Never'}</TableCell>
    </TableRow>
  )
  return (
    <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Floors</Typography><InfoTip label="About: floors">A floor is completed when every tracked trade on it was seen done on a walk. Under "Left", a filled chip is in progress, an outlined one is not started, and the warning mark means behind plan.</InfoTip></Stack>}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {([null, 'done', 'active', 'none'] as const).map((k) => <Chip key={k ?? 'all'} label={`${k ? FLOOR_TEXT[k] : 'All'} · ${k ? rows.filter((r) => r.stage === k).length : rows.length}`} aria-pressed={only === k} onClick={() => setOnly(k)} color={only === k ? 'primary' : 'default'} variant={only === k ? 'filled' : 'outlined'} />)}
      </Stack>
      {shown.length ? (
        <Box sx={{ overflow: 'auto', maxHeight: 'max(360px, calc(100vh - 480px))' }}>
          <Table size="small" stickyHeader>
            <TableHead><TableRow><TableCell>Level</TableCell><TableCell>Status</TableCell><TableCell>Done</TableCell><TableCell>Trades done</TableCell><TableCell>Left</TableCell><TableCell>Planned finish</TableCell><TableCell>Last seen</TableCell></TableRow></TableHead>
            <TableBody>{shown.map(row)}</TableBody>
          </Table>
        </Box>
      ) : <Typography variant="body2" color="textSecondary">{only === 'done' ? 'No floor is completed yet.' : 'No floors here.'}</Typography>}
      {missing > 0 && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="body2" color="textSecondary">{missing === 1 ? '1 level was added later and is not tracked yet.' : `${missing} levels were added later and are not tracked yet.`}</Typography>
          <Button size="small" onClick={() => workActions.startPlan(p)}>Track {missing === 1 ? 'it' : 'them'}</Button>
        </Stack>
      )}
    </TmCard>
  )
}

/** One project, in three tabs. By level: trades across, levels down; a cell opens the timeline of that work. */
function ProjectProgress({ p }: { p: Project }) {
  const w = useWork()
  const pr = projectProgress(p.id, w.items)
  const at = (levelId: string, trade: string) => pr.items.find((i) => i.levelId === levelId && i.trade === trade)
  const view = useNav().view ?? 'work'
  const suggested = pr.items.flatMap((it) => it.sightings.filter((s) => s.suggested).map((s) => ({ it, s })))
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <IconBtn label="All projects" onClick={() => goTo({ tab: 'progress' })}><ArrowBackRoundedIcon /></IconBtn>
        <Typography variant="h6">{p.name}</Typography>
        <Typography variant="body2" color="textSecondary">{p.city}</Typography>
        <Box sx={{ flex: 1 }} />
        <AiButton where={p.name} project={p.id} suggestions={['When did the electrical work start and finish?', 'What is behind plan?', 'What changed in the last two weeks?', 'Proof of tiling on the ground floor']} />
      </Stack>
      {!pr.items.length ? (
        <TmCard title="Work is not tracked here yet">
          <Typography variant="body2" sx={{ mb: 1.5 }}>Start tracking to list the usual trades on every level. You then mark what you see while walking through, and progress, timelines and proof build up from that.</Typography>
          <Button variant="contained" onClick={() => workActions.startPlan(p)}>Start tracking</Button>
        </TmCard>
      ) : (
        <>
          <IconTabs value={view} onChange={(v) => goTo({ tab: 'progress', project: p.id, view: v })} items={PROGRESS_TABS} />
          {view === 'work' && <>
          <TmCard title="Work so far">
            <Stack direction="row" spacing={3} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
              <Typography sx={{ fontFamily: TOKENS.font.heading, fontSize: 40, fontWeight: TOKENS.weight.display, lineHeight: 1 }}>{pr.done}%</Typography>
              <Box sx={{ flex: 1, minWidth: 220 }}><ProgressBar done={pr.done} planned={pr.planned} h={12} /></Box>
              <Typography variant="body2" color="textSecondary">{[pr.planned !== null && `Plan today: ${pr.planned}%`, pr.asOf && `Last seen ${fmtDay(pr.asOf)}`].filter(Boolean).join(' · ')}</Typography>
              {pr.behind.length > 0 && <Tag color={S.warning}>{`${pr.behind.length} job${pr.behind.length === 1 ? '' : 's'} behind plan`}</Tag>}
            </Stack>
          </TmCard>
          {suggested.length > 0 && (
            <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">To confirm</Typography><InfoTip label="About: to confirm">Suggested from the pictures by the vision model on your own server. A suggestion is not counted until a person confirms it. Sample suggestion in this prototype.</InfoTip></Stack>}>
              <Stack spacing={1}>
                {suggested.map(({ it, s }) => (
                  <Stack key={s.id} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <Box component="img" src={sightingPicture(it, s)} alt="" sx={{ width: 88, height: 55, objectFit: 'cover', borderRadius: `${TOKENS.radius.sm}px` }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2">{tradeLabel(it.trade)} {STAGE_LABEL[s.stage].toLowerCase()} in {s.room}, {itemPlace(it).level}?</Typography>
                      <Typography variant="caption" color="textSecondary">{fmtDay(s.date)}{s.note ? ` · ${s.note}` : ''}</Typography>
                    </Box>
                    <IconBtn label="Yes, count it" onClick={() => workActions.confirm(it.id, s.id)}><CheckRoundedIcon /></IconBtn>
                    <IconBtn label="No, remove it" onClick={() => workActions.removeSighting(it.id, s.id)}><CloseRoundedIcon /></IconBtn>
                  </Stack>
                ))}
              </Stack>
            </TmCard>
          )}
          <Floors p={p} items={pr.items} />
          </>}
          {view === 'levels' && <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">By level</Typography><InfoTip label="About: by level">Click a cell for the pictures, start and finish of that work. A warning mark means it is behind plan.</InfoTip></Stack>}>
            <Box sx={{ overflow: 'auto', maxHeight: 'max(360px, calc(100vh - 380px))' }}>
              <Table size="small" stickyHeader sx={{ '& td, & th': { whiteSpace: 'nowrap', px: 0.75 } }}>
                <TableHead><TableRow><TableCell>Level</TableCell>{TRADES.map((t) => <TableCell key={t.id}>{t.label}</TableCell>)}</TableRow></TableHead>
                <TableBody>
                  {p.buildings.flatMap((b) => [...b.levels].reverse().map((l) => (
                    <TableRow key={l.id}>
                      <TableCell sx={{ fontWeight: TOKENS.weight.medium }}>{p.buildings.length > 1 ? `${b.name} · ` : ''}{l.name}</TableCell>
                      {TRADES.map((t) => {
                        const it = at(l.id, t.id)
                        if (!it) return <TableCell key={t.id}>—</TableCell>
                        const st = itemStage(it), share = Math.round(itemShare(it) * 100), late = isBehind(it), c = STAGE_COLOR[st]
                        return (
                          <TableCell key={t.id}>
                            <Tooltip title={`${STAGE_LABEL[st]}${late ? ', behind plan' : ''}${it.plannedStart ? ` · planned ${fmtDay(it.plannedStart)} to ${fmtDay(it.plannedEnd)}` : ''}`}>
                              <Box component="button" aria-label={`${t.label}, ${l.name}: ${STAGE_LABEL[st]}`} onClick={() => openItem(it.id)}
                                sx={(th) => ({ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', width: '100%', minWidth: 76, height: 30, px: 1, borderRadius: `${TOKENS.radius.sm}px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, color: st === 'none' ? 'text.secondary' : readable(c, th.palette.mode), background: `linear-gradient(90deg, ${alpha(c, 0.26)} ${share}%, ${alpha(c, 0.08)} ${share}%)`, '&:hover, &:focus-visible': { outline: `2px solid ${alpha(c, 0.6)}` } })}>
                                {st === 'done' ? 'Done' : st === 'none' ? '—' : `${share}%`}
                                {late && <WarningAmberRoundedIcon sx={{ fontSize: 16, color: S.warning }} />}
                              </Box>
                            </Tooltip>
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  )))}
                </TableBody>
              </Table>
            </Box>
          </TmCard>}
          {view === 'photos' && <SitePhotos p={p} items={pr.items} />}
        </>
      )}
    </Stack>
  )
}

function SightingCard({ it, s, title, onClick, foot }: { it: WorkItem; s: Sighting; title: ReactNode; onClick?: () => void; foot?: ReactNode }) {
  return (
    <Box>
      <Box component={onClick ? 'button' : 'div'} onClick={onClick} sx={{ all: 'unset', display: 'block', cursor: onClick ? 'pointer' : 'default', width: '100%' }}>
        <Box component="img" src={sightingPicture(it, s)} alt={`${tradeLabel(it.trade)}, ${s.room}, ${STAGE_LABEL[s.stage]}`} sx={{ width: '100%', aspectRatio: '8 / 5', objectFit: 'cover', borderRadius: `${TOKENS.radius.lg}px`, display: 'block' }} />
        <Typography variant="body2" sx={{ mt: 0.5, fontWeight: TOKENS.weight.medium }}>{title}</Typography>
        <Typography variant="caption" color="textSecondary">{fmtDay(s.date)} · {STAGE_LABEL[s.stage]}</Typography>
      </Box>
      {foot}
    </Box>
  )
}

/** Same date, same stage, same note = one card, with its rooms listed. */
function groups(it: WorkItem) {
  const out: { key: string; s: Sighting; rooms: string[] }[] = []
  for (const s of counted(it)) {
    const key = `${s.date}|${s.stage}|${s.note ?? ''}|${s.thumb ? s.id : ''}`
    const g = out.find((x) => x.key === key)
    if (g) g.rooms.push(s.room)
    else out.push({ key, s, rooms: [s.room] })
  }
  return out
}
const roomsText = (it: WorkItem, rooms: string[]) => (rooms.length === it.rooms.length && rooms.length > 1 ? 'All rooms' : rooms.join(', '))
const walkExists = (id?: string) => !!id && getWalkState().walks.some((w) => w.id === id && w.status === 'published')

function Evidence({ it }: { it: WorkItem }) {
  const gs = groups(it)
  if (!gs.length) return <Typography variant="body2" color="textSecondary">Never seen on a walk. Open a walk and use "Mark work seen here".</Typography>
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
      {gs.map(({ key, s, rooms }) => (
        <SightingCard key={key} it={it} s={s} title={roomsText(it, rooms)} foot={
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <Typography variant="caption" color="textSecondary" sx={{ flex: 1 }}>{s.note}</Typography>
            <IconBtn label={walkExists(s.walkId) ? 'Open this spot in the walk' : 'The walk of this date is not in the demo'} disabled={!walkExists(s.walkId)} onClick={() => goTo({ tab: 'walkthrough', walk: { id: s.walkId!, i: s.i, yaw: s.yaw } })}><DirectionsWalkRoundedIcon /></IconBtn>
          </Stack>
        } />
      ))}
    </Box>
  )
}

function RoomStates({ it, picked, onPick }: { it: WorkItem; picked?: string; onPick?: (r: string) => void }) {
  return (
    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
      {it.rooms.map((r) => { const s = roomState(it, r); return <Tooltip key={r} title={s.seen ? `Last seen ${fmtDay(s.seen.date)}` : 'Never seen on a walk'}><Box component={onPick ? 'button' : 'span'} aria-pressed={onPick ? r === picked : undefined} onClick={onPick && (() => onPick(r))} sx={{ all: 'unset', cursor: onPick ? 'pointer' : 'default', borderRadius: `${TOKENS.radius.pill}px`, outline: r === picked ? `2px solid ${STAGE_COLOR[s.stage]}` : 'none', '&:focus-visible': { outline: `2px solid ${STAGE_COLOR[s.stage]}` } }}><Tag color={STAGE_COLOR[s.stage]}>{r}: {s.seen ? STAGE_LABEL[s.stage].toLowerCase() : 'not seen'}</Tag></Box></Tooltip> })}
    </Stack>
  )
}

/** What the walks show, in words. */
function Finding({ it }: { it: WorkItem }) {
  const f = finding(it)
  return (
    <Box sx={(t) => ({ p: 2, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: alpha(f.seen ? STAGE_COLOR[f.stage] : S.warning, t.palette.mode === 'dark' ? 0.18 : 0.08) })}>
      <Typography variant="h6">{f.head}</Typography>
      {f.lines.map((x) => <Typography key={x} variant="body2">{x}</Typography>)}
    </Box>
  )
}

/** Timeline of one work item. Mounted once by the Time Machine page, opened from anywhere. */
export function WorkDialog() {
  const { item } = useNav()
  const w = useWork()
  const it = w.items.find((x) => x.id === item)
  const [edit, setEdit] = useState(false)
  useEffect(() => setEdit(false), [item])
  const pl = it && itemPlace(it)
  const claim = it && w.claims.find((c) => c.itemId === it.id)
  const prove = () => {
    if (!it || !pl) return
    const id = claim?.id ?? workActions.addClaim({ itemId: it.id, title: `${tradeLabel(it.trade)}, ${pl.level}, ${pl.project}`, raisedBy: 'You', date: today(), says: 'done', verdict: 'open' })
    goTo({ tab: 'proof', claim: id })
  }
  return (
    <Dialog open={!!it} onClose={closeItem} maxWidth="lg" fullWidth>
      {it && pl && (
        <>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ flex: 1 }}>
              <Typography variant="h6">{tradeLabel(it.trade)} · {pl.level}</Typography>
              <Typography variant="body2" color="textSecondary">{[pl.project, it.contractor || 'No contractor set', it.plannedStart && `planned ${fmtDay(it.plannedStart)} to ${fmtDay(it.plannedEnd)}`].filter(Boolean).join(' · ')}</Typography>
            </Box>
            {isBehind(it) && <Tag color={S.warning}>Behind plan</Tag>}
            <IconBtn label="Contractor and planned dates" active={edit} onClick={() => setEdit(!edit)}><EditOutlinedIcon /></IconBtn>
            <IconBtn label="Close" close onClick={closeItem}><CloseRoundedIcon /></IconBtn>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              {edit && (
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <TextField size="small" label="Contractor" value={it.contractor} onChange={(e) => workActions.update(it.id, { contractor: e.target.value })} />
                  <TextField size="small" type="date" label="Planned start" value={it.plannedStart ?? ''} onChange={(e) => workActions.update(it.id, { plannedStart: e.target.value || undefined })} slotProps={{ inputLabel: { shrink: true } }} />
                  <TextField size="small" type="date" label="Planned finish" value={it.plannedEnd ?? ''} onChange={(e) => workActions.update(it.id, { plannedEnd: e.target.value || undefined })} slotProps={{ inputLabel: { shrink: true } }} />
                </Stack>
              )}
              <Finding it={it} />
              {it.rooms.length > 1 && <RoomStates it={it} />}
              <Evidence it={it} />
            </Stack>
          </DialogContent>
          <DialogActions><Button variant="contained" startIcon={<VerifiedOutlinedIcon />} onClick={prove}>{claim ? 'Open proof' : 'Make proof'}</Button></DialogActions>
        </>
      )}
    </Dialog>
  )
}

/* ================================================================ Proof: was this work done? */
export function ProofScreen() {
  const nav = useNav()
  const w = useWork()
  const c = w.claims.find((x) => x.id === nav.claim)
  const it = c && w.items.find((x) => x.id === c.itemId)
  if (c && it) return <ProofPage key={c.id} c={c} it={it} />
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h6">Proof</Typography>
        <InfoTip label="About: proof">For a bill or a disagreement: one page with what the walks show, room by room, with dated pictures. It works for both sides, the one asking for payment and the one refusing. To make one, open a work item in Progress and press Make proof.</InfoTip>
        <Box sx={{ flex: 1 }} />
        <AiButton where="Proof" suggestions={['Proof of tiling on the ground floor of Villa A', 'Proof of electrical on the ground floor of Villa A']} />
      </Stack>
      {nav.claim && <Typography variant="body2" sx={{ color: (t) => readable(S.warning, t.palette.mode) }}>This proof is not on this computer. In the prototype, proof links open only in the browser where the proof was made.</Typography>}
      <Box sx={(t) => ({ borderRadius: `${TOKENS.radius.lg}px`, boxShadow: cardShadow(t.palette.mode), bgcolor: 'background.paper', overflow: 'auto' })}>
        <Table size="small">
          <TableHead><TableRow><TableCell>About</TableCell><TableCell>Where</TableCell><TableCell>Raised by</TableCell><TableCell>Date</TableCell><TableCell>The walks show</TableCell><TableCell>Decision</TableCell></TableRow></TableHead>
          <TableBody>
            {w.claims.map((x) => {
              const i = w.items.find((y) => y.id === x.itemId)
              if (!i) return null
              const pl = itemPlace(i)
              return (
                <TableRow key={x.id} hover tabIndex={0} sx={{ cursor: 'pointer' }} onClick={() => goTo({ tab: 'proof', claim: x.id })} onKeyDown={(e) => e.key === 'Enter' && goTo({ tab: 'proof', claim: x.id })}>
                  <TableCell sx={{ fontWeight: TOKENS.weight.medium }}>{x.title}</TableCell>
                  <TableCell>{pl.project} · {pl.level}</TableCell>
                  <TableCell>{x.raisedBy}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDay(x.date)}</TableCell>
                  <TableCell>{finding(i).head}</TableCell>
                  <TableCell><Tag color={VERDICT_COLOR[x.verdict]}>{VERDICT_LABEL[x.verdict]}</Tag></TableCell>
                </TableRow>
              )
            })}
            {!w.claims.length && <TableRow><TableCell colSpan={6}>No proof made yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Box>
    </Stack>
  )
}

function ProofPage({ c, it }: { c: Claim; it: WorkItem }) {
  const pl = itemPlace(it)
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => { let on = true; void fingerprint(it, c).then((x) => on && setCode(x)); return () => { on = false } }, [it, c])
  const all = counted(it)
  const gap = longestGap(it)
  // Before and latest are always the same room. Open on a room still in question, if there is one.
  const [room, setRoom] = useState(() => it.rooms.find((r) => roomState(it, r).stage !== 'done') ?? it.rooms[0])
  const seen = roomSightings(it, room)
  const before = seen.at(0), after = seen.at(-1)
  const copy = () => void navigator.clipboard?.writeText(`${window.location.origin}/time-machine?proof=${c.id}`).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500) })
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <IconBtn label="All proof" onClick={() => goTo({ tab: 'proof' })}><ArrowBackRoundedIcon /></IconBtn>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h6">{c.title}</Typography>
          <Typography variant="body2" color="textSecondary">{[pl.project, pl.level, it.contractor, `raised by ${c.raisedBy} on ${fmtDay(c.date)}`].filter(Boolean).join(' · ')}</Typography>
        </Box>
        <IconBtn label={copied ? 'Link copied' : 'Copy link (people with access can open it)'} active={copied} onClick={copy}><LinkRoundedIcon /></IconBtn>
        <IconBtn label="Delete this proof (the pictures stay)" onClick={async () => { if (await askConfirm('Delete this proof?', 'The pictures and the work record stay. Only this page and its decision are removed.', 'Delete')) { workActions.removeClaim(c.id); goTo({ tab: 'proof' }) } }}><DeleteOutlineRoundedIcon /></IconBtn>
        <Button variant="contained" startIcon={<DownloadRoundedIcon />} onClick={() => void saveProof(it, c)}>Save as file</Button>
      </Stack>
      <Finding it={it} />
      <TmCard title="Room by room">
        <Stack spacing={1.5}>
          {it.rooms.length > 1 && <RoomStates it={it} picked={room} onPick={setRoom} />}
          {before && after ? (
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <SightingCard it={it} s={before} title={`First seen · ${room}`} />
              {after.id !== before.id && <SightingCard it={it} s={after} title={`Last seen · ${room}`} />}
            </Box>
          ) : <Typography variant="body2">{room} was never seen on a walk.</Typography>}
        </Stack>
      </TmCard>
      <TmCard title="Every sighting, oldest first"><Evidence it={it} /></TmCard>
      <TmCard title="What this record cannot show">
        <Typography variant="body2">{gap ? `The longest time without a walk was ${gap.days} days, ${fmtDay(gap.from)} to ${fmtDay(gap.to)}. ` : ''}{all.length ? `Work after ${fmtDay(all.at(-1)!.date)} is not in the record. ` : ''}Pictures show that work was there, not that it was done well.</Typography>
        <Tooltip title="Made from the pictures, dates and decision. If anyone changes the evidence, this code changes. It does not prove the camera's clock was right.">
          <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1, wordBreak: 'break-all' }}>Evidence fingerprint: {code}</Typography>
        </Tooltip>
      </TmCard>
      <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Decision</Typography><InfoTip label="About: decision">A person decides, never the system. The decision and the note go into the saved file.</InfoTip></Stack>}>
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <TextField select size="small" label="Decision" value={c.verdict} onChange={(e) => workActions.updateClaim(c.id, { verdict: e.target.value as Verdict })} sx={{ minWidth: 180 }}>
            {(Object.keys(VERDICT_LABEL) as Verdict[]).map((v) => <MenuItem key={v} value={v}>{VERDICT_LABEL[v]}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Note" value={c.note ?? ''} onChange={(e) => workActions.updateClaim(c.id, { note: e.target.value })} sx={{ flex: 1, minWidth: 240 }} />
        </Stack>
      </TmCard>
    </Stack>
  )
}
