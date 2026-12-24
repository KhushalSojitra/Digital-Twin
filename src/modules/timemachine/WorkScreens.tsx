import { useEffect, useState, type ReactNode } from 'react'
import { alpha, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined'
import LinkRoundedIcon from '@mui/icons-material/LinkRounded'
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import { MarkCheck } from './MarkCheck'
import { EvidencePane, STAGE_COLOR } from './Evidence'
import { useStale } from './settings'
import { EmptyPage, useMe } from './pageParts'
import { SetupButton } from './setupLink'
import DonutLargeRoundedIcon from '@mui/icons-material/DonutLargeRounded'
import { unchecked } from './siteData'
import { TOKENS, cardShadow, readable } from '../../theme/graphite'
import InfoTip from '../tickets/InfoTip'
import { askConfirm } from '../../components/AskDialog'
import { IconBtn } from './tmWizard'
import { TmCard } from './tmUi'
import { BuildingIcon, BuildingLegend, Signature } from './projectLook'
import { allLevels, drawingsUnder, PHASES, projectDrawingIds, useProjects, type Project } from './projectData'
import { DataTable, type Col } from './DataTable'
import { Dot } from './WalksTable'
import { usePreference } from '../../state/PreferencesContext'
import { useTickets } from '../../state/TicketsContext'
import { isCompleted } from '../../data/tickets'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import { useWalks } from './walkData'
import { SitePhotos } from './SitePhotos'
import TableRowsRoundedIcon from '@mui/icons-material/TableRowsRounded'
import { closeItem, goTo, openItem, useNav } from './workNav'
import { fingerprint, saveProof } from './proofFile'
import {
  counted, finding, fmtDay, isAhead, isBehind, itemPlace, itemShare, itemStage, levelProgress, longestGap, pace, projectProgress, STAGE_LABEL, today, tradeLabel, tradesOf, settingsOf,
  useWork, workMix, VERDICT_LABEL, workActions, type Claim, type Stage, type Verdict, type WorkItem,
} from './workData'

const S = TOKENS.status
const VERDICT_COLOR: Record<Verdict, string> = { open: TOKENS.data.neutral, done: S.success, partly: S.warning, notdone: S.danger }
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

/* ================================================================ Sites: every site, how far the work is */
/** First page of Time Machine. Walks and proof are inside each site (Khushal, 23 Dec). */
export function SitesHome() {
  const projects = useProjects().filter((p) => !p.archived)
  const nav = useNav()
  const walks = useWalks().walks
  const { tickets } = useTickets()
  const [view, setView] = usePreference<'cards' | 'list'>('tm.sites.view', 'cards', (v) => v === 'cards' || v === 'list')
  const w = useWork()
  const stale = useStale()
  const rows = projects.map((p): SiteRow => {
    const ids = new Set(projectDrawingIds(p))
    return { p, pr: projectProgress(p.id, w.items), walks: walks.filter((x) => x.status === 'published' && ids.has(x.drawingId)).length, tickets: tickets.filter((t) => t.walk && ids.has(t.walk.drawingId) && !isCompleted(t)).length }
  }).sort((a, b) => b.pr.behind.length - a.pr.behind.length)
  const open = (p: Project) => goTo({ tab: 'progress', project: p.id }) // its phase decides the first page
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h6">{rows.length} site{rows.length === 1 ? '' : 's'}</Typography>
        <InfoTip label="About: progress">Each trade on each level counts the same. A room counts half when work is in progress and full when it is seen done on a walk. The thin mark is where the plan says the work should be today. This measures work seen, not money spent.</InfoTip>
        {view === 'cards' && <Box sx={{ pl: 1 }}><BuildingLegend /></Box>}
        <Box sx={{ flex: 1 }} />
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)} aria-label="Show sites as">
          <ToggleButton value="cards" aria-label="Cards"><Tooltip title="Cards"><GridViewRoundedIcon fontSize="small" /></Tooltip></ToggleButton>
          <ToggleButton value="list" aria-label="List"><Tooltip title="List"><TableRowsRoundedIcon fontSize="small" /></Tooltip></ToggleButton>
        </ToggleButtonGroup>
      </Stack>
      {nav.walk && <Typography variant="body2" sx={{ color: (t) => readable(S.warning, t.palette.mode) }}>That walk is not here. It was deleted, or its video is in a folder on another computer.</Typography>}
      {nav.claim && <Typography variant="body2" sx={{ color: (t) => readable(S.warning, t.palette.mode) }}>This proof is not here. It was deleted, or made in a browser that does not share its data.</Typography>}
      {view === 'list' && <DataTable id="sites" title="Sites" cols={SITE_COLS} rows={rows} rowKey={(x) => x.p.id} onOpen={(x) => open(x.p)} quick={['city', 'phase']} offset={260} empty="No sites yet." />}
      <Box sx={{ display: view === 'cards' ? 'grid' : 'none', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
        {rows.map(({ p, pr }) => (
          <Box key={p.id} role="button" tabIndex={0} onClick={() => open(p)} onKeyDown={(e) => e.key === 'Enter' && open(p)}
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
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.75 }}>
                    <BuildingIcon mix={workMix(pr.items)} house={p.type === 'Villa'} size={48} />
                    <Typography sx={{ fontFamily: TOKENS.font.heading, fontSize: TOKENS.size.title1, fontWeight: TOKENS.weight.display, lineHeight: 1 }}>{pr.done}%</Typography>
                    <Typography variant="body2" color="textSecondary" sx={{ flex: 1 }}>done</Typography>
                    {pr.behind.length > 0 ? <Tag color={S.warning}>{`${pr.behind.length} job${pr.behind.length === 1 ? '' : 's'} behind plan`}</Tag> : pr.planned !== null && pr.done > 0 && pr.done < 100 ? <Tag color={S.success}>On plan</Tag> : null}
                  </Stack>
                  <ProgressBar done={pr.done} planned={pr.planned} />
                  <Typography variant="body2" noWrap sx={{ mt: 1 }}>{pr.done === 100 ? 'All tracked work done' : pr.now.length ? `Now: ${pr.now.map(tradeLabel).join(', ')}` : pr.asOf ? 'Nothing in progress' : 'Work not started'}</Typography>
                  <Typography variant="caption" sx={{ color: (t) => (pr.asOf && ago(pr.asOf) > stale && pr.done < 100 ? readable(S.warning, t.palette.mode) : 'text.secondary') }}>{pr.asOf ? `Last seen ${fmtDay(pr.asOf)}` : 'Not walked yet'}</Typography>
                </>
              ) : <Typography variant="body2" color="textSecondary" sx={{ py: 1 }}>Work is not tracked here yet.</Typography>}
            </Box>
          </Box>
        ))}
      </Box>
    </Stack>
  )
}

interface SiteRow { p: Project; pr: ReturnType<typeof projectProgress>; walks: number; tickets: number }
const Percent = ({ done, planned }: { done: number; planned: number | null }) => <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Box sx={{ flex: 1, minWidth: 0 }}><ProgressBar done={done} planned={planned} h={6} /></Box><Typography variant="body2" sx={{ width: 38, textAlign: 'right' }}>{done}%</Typography></Stack>
const SITE_COLS: Col<SiteRow>[] = [
  { id: 'name', label: 'Site', width: 200, value: (x) => x.p.name, render: (x) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{x.p.name}</Typography> },
  { id: 'city', label: 'City', width: 120, value: (x) => x.p.city },
  { id: 'type', label: 'Type', width: 110, value: (x) => x.p.type },
  { id: 'phase', label: 'Phase', width: 130, value: (x) => PHASES.find((f) => f.id === x.p.phase)?.label ?? x.p.phase },
  { id: 'done', label: 'Done %', type: 'number', width: 170, value: (x) => (x.pr.items.length ? x.pr.done : null), render: (x) => (x.pr.items.length ? <Percent done={x.pr.done} planned={x.pr.planned} /> : 'Not tracked') },
  { id: 'behind', label: 'Behind plan', type: 'number', width: 110, value: (x) => x.pr.behind.length, text: (x) => (x.pr.behind.length ? String(x.pr.behind.length) : '') },
  { id: 'floors', label: 'Floors', type: 'number', width: 80, value: (x) => allLevels(x.p).length },
  { id: 'walks', label: 'Walks', type: 'number', width: 80, value: (x) => x.walks },
  { id: 'tickets', label: 'Open tickets', type: 'number', width: 110, value: (x) => x.tickets, text: (x) => (x.tickets ? String(x.tickets) : '') },
  { id: 'seen', label: 'Last seen', type: 'date', width: 120, value: (x) => x.pr.asOf ?? '', text: (x) => (x.pr.asOf ? fmtDay(x.pr.asOf) : '') },
]

const FLOOR_TEXT: Record<Stage, string> = { done: 'Completed', active: 'In progress', none: 'Not started' }
type Only = Stage | 'late' | 'ahead' | null
/** Everything about the work on one page: buildings on top, floors down, kinds of work across. A cell opens its pictures. */
function ProgressTable({ p, items }: { p: Project; items: WorkItem[] }) {
  const { walks } = useWalks()
  const [only, setOnly] = useState<Only>(null)
  const [building, setBuilding] = useState<string | null>(null)
  const every = levelProgress(p, items)
  const rows = every.map((r, i) => {
    const ids = drawingsUnder(p, r.l.id)
    return { ...r, order: every.length - i, by: new Map(r.its.map((x) => [x.trade, x])), walk: walks.filter((w) => w.status === 'published' && ids.has(w.drawingId)).sort((x, y) => y.at.localeCompare(x.at))[0], days: Math.max(0, ...r.its.filter((i2) => isBehind(i2)).map((i2) => pace(i2).days)) }
  })
  type Row = (typeof rows)[number]
  const tracked = rows.filter((r) => r.its.length), missing = rows.length - tracked.length
  const inB = tracked.filter((r) => !building || r.b.id === building)
  const pick = (r: Row, k: Only) => (k === null ? true : k === 'late' ? r.behind > 0 : k === 'ahead' ? r.its.some((i) => isAhead(i)) : r.stage === k)
  const doneOf = (rs: Row[]) => { const its = rs.flatMap((r) => r.its); const n = its.reduce((k, i) => k + itemShare(i), 0) / (its.length || 1); return its.every((i) => itemStage(i) === 'done') ? 100 : Math.min(99, Math.round(n * 100)) }
  const cell = (it: WorkItem, label: string, floor: string) => {
    const st = itemStage(it), share = Math.round(itemShare(it) * 100), late = isBehind(it), early = isAhead(it), c = late ? S.warning : early ? TOKENS.data.ahead : STAGE_COLOR[st], n = pace(it).days
    const text = early ? (st === 'done' ? 'Done early' : `${share}% early`) : st === 'done' ? 'Done' : late ? (st === 'none' ? `${n} d late` : `${share}% · ${n} d`) : st === 'none' ? '—' : `${share}%`
    return (
      <Tooltip title={`${label}, ${floor}: ${STAGE_LABEL[st].toLowerCase()}${late ? `, ${n} days behind plan` : early ? ', ahead of plan' : ''}${it.plannedStart ? ` · planned ${fmtDay(it.plannedStart)} to ${fmtDay(it.plannedEnd)}` : ''}${it.contractor ? ` · ${it.contractor}` : ''}. Click for pictures`}>
        <Box component="button" aria-label={`${label}, ${floor}: ${text === '—' ? 'not started' : text}`} onClick={(e) => { e.stopPropagation(); openItem(it.id) }}
          sx={(th) => ({ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', width: '100%', height: 28, px: 0.75, borderRadius: `${TOKENS.radius.sm}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: st === 'none' && !late ? 'text.secondary' : readable(c, th.palette.mode), background: `linear-gradient(90deg, ${alpha(c, 0.3)} ${share}%, ${alpha(c, st === 'none' && !late ? 0.05 : 0.1)} ${share}%)`, '&:hover, &:focus-visible': { outline: `2px solid ${alpha(c, 0.6)}`, outlineOffset: -2 } })}>{text}</Box>
      </Tooltip>
    )
  }
  const cols: Col<Row>[] = [
    { id: 'building', label: 'Building', width: 130, value: (r) => r.b.name, sort: (r) => -r.order, hidden: true },
    { id: 'floor', label: 'Floor', width: 136, value: (r) => r.l.name, sort: (r) => r.order, render: (r) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{r.l.name}</Typography> },
    { id: 'done', label: 'All work', type: 'number', width: 124, value: (r) => r.done, text: (r) => `${r.done}%`, render: (r) => <Percent done={r.done} planned={null} /> },
    ...tradesOf(p.id).filter((t) => items.some((i) => i.trade === t.id)).map((t): Col<Row> => ({
      id: t.id, label: t.label, type: 'number', width: 106,
      value: (r) => { const it = r.by.get(t.id); return it ? Math.round(itemShare(it) * 100) : null },
      text: (r) => { const it = r.by.get(t.id); return it ? `${Math.round(itemShare(it) * 100)}%` : '' },
      render: (r) => { const it = r.by.get(t.id); return it ? cell(it, t.label, r.l.name) : '' },
    })),
    { id: 'days', label: 'Days behind', type: 'number', width: 110, value: (r) => r.days, text: (r) => (r.days ? String(r.days) : ''), hidden: true },
    { id: 'planned', label: 'Planned finish', type: 'date', width: 130, value: (r) => r.plannedEnd ?? '', text: (r) => (r.plannedEnd ? fmtDay(r.plannedEnd) : ''), hidden: true },
    { id: 'seen', label: 'Last seen', type: 'date', width: 120, value: (r) => r.asOf ?? '', text: (r) => (r.asOf ? fmtDay(r.asOf) : 'Never'), hidden: true },
  ]
  const FILTERS: { k: Only; t: string; c?: string }[] = [{ k: null, t: 'All' }, { k: 'done', t: FLOOR_TEXT.done, c: S.success }, { k: 'active', t: FLOOR_TEXT.active, c: S.info }, { k: 'none', t: FLOOR_TEXT.none, c: TOKENS.data.neutral }, { k: 'late', t: 'Late', c: S.warning }, { k: 'ahead', t: 'Ahead', c: TOKENS.data.ahead }]
  return (
    <Stack spacing={1.5}>
      {p.buildings.length > 1 && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {p.buildings.map((b) => {
            const mine = tracked.filter((r) => r.b.id === b.id), on = building === b.id, n = doneOf(mine)
            if (!mine.length) return null
            return (
              <Tooltip key={b.id} title={on ? 'Show all buildings' : `Show only ${b.name}`}>
                <Stack component="button" direction="row" spacing={1} aria-pressed={on} onClick={() => setBuilding(on ? null : b.id)} sx={(t) => ({ all: 'unset', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', px: 1.25, py: 0.75, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode), outline: on ? 2 : 0, outlineStyle: 'solid', outlineColor: 'primary.main', '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } })}>
                  <BuildingIcon quiet mix={workMix(mine.flatMap((r) => r.its))} house={b.outside} size={36} /><Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{b.name}</Typography><Typography variant="body2">{n}%</Typography>
                </Stack>
              </Tooltip>
            )
          })}
        </Stack>
      )}
      <DataTable id="progress" title={`Progress ${p.name}`} cols={cols} rows={inB.filter((r) => pick(r, only))} rowKey={(r) => r.l.id} sort={[{ col: 'floor', dir: 'desc' }]} group={p.buildings.length > 1 ? ['building'] : []} offset={p.buildings.length > 1 ? 425 : 370} empty="No floors here."
        actionsWidth={52} actions={!rows.some((r) => r.walk) ? undefined : (r) => (r.walk ? <IconBtn label={`Walk through ${r.l.name}, ${fmtDay(r.walk.at)}`} onClick={() => goTo({ tab: 'walkthrough', project: p.id, walk: { id: r.walk!.id } })}><DirectionsWalkRoundedIcon /></IconBtn> : null)}
        left={FILTERS.map((f) => <Chip key={f.k ?? 'all'} label={`${f.t} · ${inB.filter((r) => pick(r, f.k)).length}`} icon={f.c ? <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: f.c, ml: '10px !important' }} /> : undefined} aria-pressed={only === f.k} onClick={() => setOnly(only === f.k ? null : f.k)} color={only === f.k ? 'primary' : 'default'} variant={only === f.k ? 'filled' : 'outlined'} />)}
        right={<InfoTip label="About: progress">Each kind of work on a floor counts the same: in progress is half, seen done is full. A cell shows how far that work is, in orange how many days it is late, and in violet that it is ahead of plan. Click a cell for its pictures beside the drawing. More columns are under the column icon.</InfoTip>} />
      {missing > 0 && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="body2" color="textSecondary">{missing === 1 ? '1 floor has no work listed yet.' : `${missing} floors have no work listed yet.`}</Typography>
          <SetupButton site={p.id} page="dates" label="Add work in Setup" />
        </Stack>
      )}
    </Stack>
  )
}

/** How far one site is, on one page; or the site in photos. */
export function SiteWork({ p, view }: { p: Project; view: 'work' | 'photos' }) {
  const w = useWork()
  const pr = projectProgress(p.id, w.items)
  const mode = settingsOf(p.id).mode
  if (!pr.items.length) return (
    <EmptyPage icon={<DonutLargeRoundedIcon />} title="No work is listed here yet" text="When the work of each floor is listed, progress, dates and proof build up from what is seen on the walks." action={<SetupButton site={p.id} page="dates" label="List the work in Setup" main />} />
  )
  if (view === 'photos') return <SitePhotos p={p} items={pr.items} />
  const waiting = mode === 'confirm' && pr.items.some((i) => unchecked(i).length)
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={2} sx={(t) => ({ alignItems: 'center', flexWrap: 'wrap', rowGap: 1, px: 2, py: 1, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode) })}>
        <BuildingIcon mix={workMix(pr.items)} house={p.type === 'Villa'} size={48} />
        <Typography sx={{ fontFamily: TOKENS.font.heading, fontSize: 36, fontWeight: TOKENS.weight.display, lineHeight: 1 }}>{pr.done}%</Typography>
        <Box sx={{ flex: 1, minWidth: 220 }}><ProgressBar done={pr.done} planned={pr.planned} h={12} /></Box>
        <Typography variant="body2" color="textSecondary">{[pr.planned !== null && `Plan today: ${pr.planned}%`, pr.asOf && `Last seen ${fmtDay(pr.asOf)}`, mode === 'ai' && 'AI marks count'].filter(Boolean).join(' · ')}</Typography>
        {pr.behind.length > 0 && <Tag color={S.warning}>{`${pr.behind.length} job${pr.behind.length === 1 ? '' : 's'} behind plan`}</Tag>}
      </Stack>
      {waiting && (
        <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">To confirm</Typography><InfoTip label="About: to confirm">Suggested from the pictures of a walk by the vision model on your own server. Open the picture to see the walk, its date and time, and the drawing. Nothing is counted until a person says yes. Sample suggestion in this prototype.</InfoTip></Stack>}>
          <MarkCheck items={pr.items} max={5} />
        </TmCard>
      )}
      <ProgressTable key={p.id} p={p} items={pr.items} />
    </Stack>
  )
}

/** What the walks show, in words. */
function Finding({ it }: { it: WorkItem }) {
  const f = finding(it)
  return (
    <Box sx={(t) => ({ px: 2, py: 1.25, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: alpha(f.seen ? STAGE_COLOR[f.stage] : S.warning, t.palette.mode === 'dark' ? 0.18 : 0.08) })}>
      <Typography variant="h6">{f.head}</Typography>
      <Typography variant="body2">{f.lines.join(' ')}</Typography>
    </Box>
  )
}

/** Timeline of one work item. Mounted once by the Time Machine page, opened from anywhere. */
export function WorkDialog() {
  const { item } = useNav()
  const w = useWork()
  const me = useMe()
  const it = w.items.find((x) => x.id === item)
  const pl = it && itemPlace(it)
  const claim = it && w.claims.find((c) => c.itemId === it.id)
  const prove = () => {
    if (!it || !pl) return
    const id = claim?.id ?? workActions.addClaim({ itemId: it.id, title: `${tradeLabel(it.trade)}, ${pl.level}, ${pl.project}`, raisedBy: me.name, date: today(), says: 'done', verdict: 'open' })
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
            <IconBtn label="Close" close onClick={closeItem}><CloseRoundedIcon /></IconBtn>
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2}>
              <Finding it={it} />
              <EvidencePane key={it.id} it={it} />
            </Stack>
          </DialogContent>
          <DialogActions><Button variant="contained" startIcon={<VerifiedOutlinedIcon />} onClick={prove}>{claim ? 'Open proof' : 'Make proof'}</Button></DialogActions>
        </>
      )}
    </Dialog>
  )
}

/* ================================================================ Proof: was this work done? */
export function ProofScreen({ p }: { p: Project }) {
  const nav = useNav()
  const w = useWork()
  const c = w.claims.find((x) => x.id === nav.claim)
  const it = c && w.items.find((x) => x.id === c.itemId)
  if (c && it) return <ProofPage key={c.id} c={c} it={it} />
  const items = new Map(w.items.filter((i) => i.projectId === p.id).map((i) => [i.id, i]))
  const rows = w.claims.flatMap((x) => { const i = items.get(x.itemId); return i ? [{ c: x, i, level: itemPlace(i).level, says: finding(i).head }] : [] })
  type Row = (typeof rows)[number]
  const cols: Col<Row>[] = [
    { id: 'title', label: 'About', width: 300, value: (r) => r.c.title, render: (r) => <Typography variant="body2" noWrap sx={{ fontWeight: TOKENS.weight.medium }}>{r.c.title}</Typography> },
    { id: 'floor', label: 'Floor', width: 140, value: (r) => r.level },
    { id: 'work', label: 'Work', width: 120, value: (r) => tradeLabel(r.i.trade) },
    { id: 'by', label: 'Raised by', width: 160, value: (r) => r.c.raisedBy },
    { id: 'date', label: 'Date', type: 'date', width: 120, value: (r) => r.c.date, text: (r) => fmtDay(r.c.date) },
    { id: 'says', label: 'The walks show', width: 260, value: (r) => r.says },
    { id: 'verdict', label: 'Decision', width: 130, value: (r) => VERDICT_LABEL[r.c.verdict], render: (r) => <Dot color={VERDICT_COLOR[r.c.verdict]}>{VERDICT_LABEL[r.c.verdict]}</Dot> },
  ]
  return <DataTable id="proof" title={`Proof ${p.name}`} cols={cols} rows={rows} rowKey={(r) => r.c.id} onOpen={(r) => goTo({ tab: 'proof', claim: r.c.id })} quick={['floor', 'work', 'verdict']} sort={[{ col: 'date', dir: 'desc' }]} offset={310}
    right={<InfoTip label="About: proof">For a bill or a disagreement: one page with what the walks show, room by room, with dated pictures. It works for both sides. To make one, press Share proof in a walk, or open a work item and press Make proof.</InfoTip>} empty="No proof made on this site yet." />
}

function ProofPage({ c, it }: { c: Claim; it: WorkItem }) {
  const { open: bill } = useNav()
  const { canEdit } = useMe()
  const wait = unchecked(it).length > 0
  const pl = itemPlace(it)
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => { let on = true; void fingerprint(it, c).then((x) => on && setCode(x)); return () => { on = false } }, [it, c])
  const all = counted(it)
  const gap = longestGap(it)
  const copy = () => void navigator.clipboard?.writeText(`${window.location.origin}/time-machine?proof=${c.id}`).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500) })
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <IconBtn label={bill ? 'Back to the bill' : 'All proof'} onClick={() => goTo(bill ? { tab: 'progress', project: it.projectId, view: 'bills', open: bill } : { tab: 'proof', project: it.projectId })}><ArrowBackRoundedIcon /></IconBtn>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h6">{c.title}</Typography>
          <Typography variant="body2" color="textSecondary">{[pl.project, pl.level, it.contractor, `raised by ${c.raisedBy} on ${fmtDay(c.date)}`].filter(Boolean).join(' · ')}</Typography>
        </Box>
        <IconBtn label={copied ? 'Link copied' : 'Copy link (people with access can open it)'} active={copied} onClick={copy}><LinkRoundedIcon /></IconBtn>
        <IconBtn label="Delete this proof (the pictures stay)" onClick={async () => { if (await askConfirm('Delete this proof?', 'The pictures and the work record stay. Only this page and its decision are removed.', 'Delete')) { workActions.removeClaim(c.id); goTo({ tab: 'proof', project: it.projectId }) } }}><DeleteOutlineRoundedIcon /></IconBtn>
        <Button variant="contained" startIcon={<DownloadRoundedIcon />} onClick={() => void saveProof(it, c)}>Save as file</Button>
      </Stack>
      <Finding it={it} />
      <TmCard title="The work beside its drawing"><EvidencePane it={it} height="max(380px, calc(100vh - 420px))" /></TmCard>
      <TmCard title="What this record cannot show">
        <Typography variant="body2">{gap ? `The longest time without a walk was ${gap.days} days, ${fmtDay(gap.from)} to ${fmtDay(gap.to)}. ` : ''}{all.length ? `Work after ${fmtDay(all.at(-1)!.date)} is not in the record. ` : ''}Pictures show that work was there, not that it was done well.</Typography>
        <Tooltip title="Made from the pictures, dates and decision. If anyone changes the evidence, this code changes. It does not prove the camera's clock was right.">
          <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 1, wordBreak: 'break-all' }}>Evidence fingerprint: {code}</Typography>
        </Tooltip>
      </TmCard>
      <TmCard title={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><Typography variant="h6">Decision</Typography><InfoTip label="About: decision">A person decides, never the system. AI marks must be confirmed or removed by a person first. The decision and the note go into the saved file.</InfoTip></Stack>}>
        {wait && <><Typography variant="body2">AI marked this work. Say yes or no to each mark, then decide.</Typography><MarkCheck items={[it]} /></>}
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <TextField select size="small" label="Decision" value={c.verdict} disabled={wait || !canEdit} onChange={(e) => workActions.updateClaim(c.id, { verdict: e.target.value as Verdict })} sx={{ minWidth: 180 }}>
            {(Object.keys(VERDICT_LABEL) as Verdict[]).map((v) => <MenuItem key={v} value={v}>{VERDICT_LABEL[v]}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Note" value={c.note ?? ''} onChange={(e) => workActions.updateClaim(c.id, { note: e.target.value })} sx={{ flex: 1, minWidth: 240 }} />
        </Stack>
      </TmCard>
    </Stack>
  )
}
