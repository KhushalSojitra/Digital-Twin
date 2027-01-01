import { useMemo, useState, type ReactNode } from 'react'
import { Box, Button, Stack, Typography } from '@mui/material'
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded'
import { useTickets } from '../../state/TicketsContext'
import { isCompleted } from '../../data/tickets'
import { TOKENS } from '../../theme/graphite'
import { EmptyPage } from './pageParts'
import { allPlaces, currentVersion, projectDrawingIds, useProjects, versionsOf } from './projectData'
import { BILL_LABEL, checkRows, pointsLeft, docsOf, dueWalks, person, unchecked, useDocs } from './siteData'
import { billSays, checkBill, newSince } from './billCheck'
import { Contact, missedText } from './PlanPages'
import { MarkCheck } from './MarkCheck'
import { TmCard } from './tmUi'
import { useWalks } from './walkData'
import { counted, fmtDay, isBehind, pace, settingsOf, today, tradeLabel, useWork } from './workData'
import { goTo } from './workNav'
import { useBillDays, useStale } from './settings'
import { configOf, phaseOf } from './siteConfig'

interface Todo { key: string; title: string; sub: string; right: ReactNode; /** Higher = first. */ rank: number; /** Shown in full, on more lines. */ long?: boolean }

function Group({ title, list, children }: { title: string; list: Todo[]; children?: ReactNode }) {
  const [all, setAll] = useState(false)
  if (!list.length && !children) return null
  const rows = [...list].sort((a, b) => b.rank - a.rank)
  return (
    <TmCard title={list.length ? `${title} · ${list.length}` : title}>
      {children}
      {rows.length > 0 && <Box>{(all ? rows : rows.slice(0, 5)).map((x) => (
        <Stack key={x.key} direction="row" spacing={1.5} sx={{ py: 0.75, alignItems: 'center', borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
          <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" noWrap title={x.title} sx={{ fontWeight: TOKENS.weight.medium }}>{x.title}</Typography><Typography variant="caption" color="textSecondary" component="div" noWrap={!x.long} title={x.sub}>{x.sub}</Typography></Box>
          {x.right}
        </Stack>))}</Box>}
      {rows.length > 5 && <Button size="small" sx={{ alignSelf: 'flex-start' }} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</Button>}
    </TmCard>
  )
}

/** What needs a person now, over every site. Each line has the button that deals with it. */
export function TodayPage() {
  const every = useProjects(), docs = useDocs(), w = useWork(), ws = useWalks(), { tickets } = useTickets()
  const stale0 = useStale(), oldDays = useBillDays()
  const projects = useMemo(() => every.filter((p) => !p.archived), [every])
  const go = (label: string, on: () => void) => <Button size="small" onClick={on}>{label}</Button>
  const l = useMemo(() => {
    const now = today()
    const missed: Todo[] = [], late: Todo[] = [], stale: Todo[] = [], gaps: Todo[] = [], bills: Todo[] = [], open: Todo[] = []
    for (const p of projects) {
      const ids = new Set(projectDrawingIds(p)), walks = ws.walks.filter((x) => ids.has(x.drawingId)), its = w.items.filter((i) => i.projectId === p.id)
      for (const d of dueWalks(p, docs, ws.walks, stale0)) if (d.state === 'missed') missed.push({ key: `${d.plan.id}${d.date}`, title: `${d.plan.name}, ${p.name}`, sub: `${fmtDay(d.date)} · ${person(d.plan.who)?.displayName ?? 'nobody chosen'} · ${d.missed.length} of ${d.total} floors not walked`, rank: Date.parse(d.date), right: <Contact username={d.plan.who} text={missedText(p, d)} /> })
      // One line per kind of work, not one per floor: a tower would fill the page.
      const by = new Map<string, typeof its>()
      const phase = phaseOf(configOf(docs), p.phase), building = phase.late // set per phase: before and after building, late work is not a daily task
      if (building) for (const i of its) if (isBehind(i)) by.set(i.trade, [...(by.get(i.trade) ?? []), i])
      for (const [trade, a] of by) { const max = Math.max(...a.map((i) => pace(i).days)); late.push({ key: `${p.id}${trade}`, title: `${tradeLabel(trade)}, ${p.name}`, sub: `${a.length} floor${a.length === 1 ? '' : 's'} · up to ${max} day${max === 1 ? '' : 's'} late`, rank: max, right: go('See', () => goTo({ tab: 'progress', project: p.id, view: 'work' })) }) }
      if (phase.stale) {
        const old = allPlaces(p).filter(({ l: lv }) => currentVersion(lv)).flatMap(({ l: lv }) => { const v = new Set(versionsOf(lv).map((x) => x.drawingId)); const last = [...walks.filter((x) => v.has(x.drawingId)).map((x) => x.at.slice(0, 10)), ...its.filter((i) => i.levelId === lv.id).flatMap((i) => counted(i).map((x) => x.date))].sort().at(-1); const n = last ? Math.round((Date.parse(now) - Date.parse(last)) / 864e5) : Infinity; return n > stale0 ? [{ name: lv.name, n }] : [] })
        if (old.length) stale.push({ key: p.id, title: p.name, sub: `${old.length} floor${old.length === 1 ? '' : 's'}: ${old.slice(0, 4).map((x) => x.name).join(', ')}${old.length > 4 ? ' …' : ''}`, rank: old.length, right: go('See walks', () => goTo({ tab: 'walkthrough', project: p.id })) })
      }
      if (building) for (const c of checkRows(p, docs, w.items)) if (c.state === 'gap') gaps.push({ key: `${c.list.id}${c.levelId}`, title: `${tradeLabel(c.list.trade)} ${c.list.when === 'before' ? 'started' : 'was finished'} on ${c.level}, ${p.name}`, sub: `${pointsLeft(c)}`, long: true, rank: c.bad, right: go('Check now', () => goTo({ tab: 'progress', project: p.id, view: 'checks', open: `${c.list.id}|${c.levelId}` })) })
      for (const b of docsOf(docs, p.id, 'bill')) {
        if (b.decision === 'pay' || b.decision === 'reject' && !b.basis) continue
        const lines = checkBill(b, { p, items: w.items, docs, walks: ws.walks, tickets, oldDays }), again = newSince(b, lines), says = billSays(lines)
        // A bill on hold or refused comes back when more was seen since.
        if (b.decision !== 'open' && !again.length) continue
        bills.push({ key: b.id, title: `Bill ${b.no}, ${b.contractor}`, sub: `${p.name} · ${b.decision === 'open' ? says.text : `${BILL_LABEL[b.decision]}, but something new was seen since`}`, rank: ({ bad: 3, unsure: 2, ok: 1 })[says.kind] * 1e4 + (Date.parse(now) - Date.parse(b.date)) / 864e5, right: go(b.decision === 'open' ? 'Decide' : 'Look again', () => goTo({ tab: 'progress', project: p.id, view: 'bills', open: b.id })) })
      }
      for (const t of tickets) if (t.walk && ids.has(t.walk.drawingId) && !isCompleted(t)) open.push({ key: t.id, title: t.title, sub: `${t.walk.place} · ${t.assignee || 'nobody assigned'}`, rank: { high: 3, medium: 2, low: 1 }[t.priority as 'high'] ?? 4, right: walks.some((x) => x.id === t.walk!.walkId) ? go('Show', () => goTo({ tab: 'walkthrough', project: p.id, walk: { id: t.walk!.walkId, i: t.walk!.i, yaw: t.walk!.yaw } })) : null })
    }
    return { missed, late, stale, gaps, bills, open }
  }, [projects, docs, w, ws, tickets, stale0, oldDays]) // eslint-disable-line react-hooks/exhaustive-deps
  const marks = w.items.filter((i) => projects.some((p) => p.id === i.projectId) && settingsOf(i.projectId).mode === 'confirm' && unchecked(i).length)
  const n = Object.values(l).reduce((k, x) => k + x.length, 0) + marks.length
  if (!n) return <EmptyPage icon={<TaskAltRoundedIcon />} title="Nothing needs you today" text="Late work, missed walks, work without checks, bills and open tickets of all sites appear here." />
  return (
    <Box sx={{ columnCount: { xs: 1, md: 2 }, columnGap: 2, '& > *': { breakInside: 'avoid', mb: 2 } }}>
      <Group title="Late work" list={l.late} />
      <Group title="Bills to decide" list={l.bills} />
      <Group title="Work started without all checks" list={l.gaps} />
      {marks.length > 0 && <Group title="AI marks to confirm" list={[]}><MarkCheck items={marks} max={5} /></Group>}
      <Group title="Missed walks" list={l.missed} />
      <Group title="Open tickets" list={l.open} />
      <Group title={`Not walked for ${stale0} days`} list={l.stale} />
    </Box>
  )
}
