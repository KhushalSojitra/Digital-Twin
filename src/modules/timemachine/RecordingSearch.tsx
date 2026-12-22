import { useEffect, useMemo, useState } from 'react'
import { alpha, Box, Chip, ListSubheader, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TablePagination, TableRow, TableSortLabel, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import TableRowsRoundedIcon from '@mui/icons-material/TableRowsRounded'
import DirectionsWalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import FlagRoundedIcon from '@mui/icons-material/FlagRounded'
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import { TOKENS, cardShadow, readable } from '../../theme/graphite'
import { usePreference } from '../../state/PreferencesContext'
import { IconBtn } from './tmWizard'
import { Meta, WalkthroughScreen } from './WalkScreens'
import { AiButton } from './aiAssistant'
import { cameraName, flaggedStretches, pictureAt, useWalks, walkPath, type Walk } from './walkData'
import { allLevels, projectDrawingIds, useProjects, type Level, type Project } from './projectData'

const S = TOKENS.status
const fmtDay = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const fmtTime = (iso: string) => iso.slice(11, 16)
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/**
 * Time Machine landing (Khushal, 22 Dec): pick project, level (default all), dates and camera;
 * see the walks recorded; click one to open the drawing + 360 view.
 */
export function RecordingSearch() {
  const projects = useProjects()
  const s = useWalks()
  const [pid, setPid] = usePreference<string>('tm.find.project', 'all', (v) => typeof v === 'string')
  const [lid, setLid] = usePreference<string>('tm.find.level', 'all', (v) => typeof v === 'string')
  const [cam, setCam] = usePreference<string>('tm.find.camera', 'all', (v) => typeof v === 'string')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  // Thousands of walks per site (Sir): table or cards, both paged.
  const [view, setView] = usePreference<'grid' | 'table'>('tm.find.view', 'grid', (v) => v === 'grid' || v === 'table')
  const [perPage, setPerPage] = usePreference<number>('tm.find.perPage', 12, (v) => typeof v === 'number')
  const [page, setPage] = useState(0)
  const [asc, setAsc] = useState(false)
  useEffect(() => setPage(0), [pid, lid, cam, from, to])

  const pub = useMemo(() => s.walks.filter((w) => w.status === 'published'), [s.walks])
  const placeOf = useMemo(() => {
    const m = new Map<string, { p: Project; b?: string; l?: Level }>()
    for (const p of projects) {
      for (const b of p.buildings) for (const l of b.levels) for (const v of l.versions) m.set(v.drawingId, { p, b: p.buildings.length > 1 ? b.name : undefined, l })
      for (const d of p.unassigned) if (!m.has(d)) m.set(d, { p })
    }
    return m
  }, [projects])
  const project = projects.find((p) => p.id === pid)
  const levels = project ? allLevels(project) : []
  const level = levels.find(({ l }) => l.id === lid)?.l
  const cameras = [...new Set(pub.flatMap((w) => s.files.filter((f) => w.files.includes(f.id)).map((f) => f.serial)))]
  const camOf = (w: Walk) => s.files.find((f) => w.files.includes(f.id))?.serial ?? ''
  const results = pub
    .filter((w) => !project || projectDrawingIds(project).includes(w.drawingId))
    .filter((w) => !level || level.versions.some((v) => v.drawingId === w.drawingId))
    .filter((w) => cam === 'all' || camOf(w) === cam)
    .filter((w) => (!from || w.at.slice(0, 10) >= from) && (!to || w.at.slice(0, 10) <= to))
    .sort((a, b) => (asc ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at)))
  const pages = Math.max(1, Math.ceil(results.length / perPage))
  const pg = Math.min(page, pages - 1)
  const shown = results.slice(pg * perPage, pg * perPage + perPage)
  const days = [...new Set(shown.map((w) => w.at.slice(0, 10)))]
  const allDays = new Set(results.map((w) => w.at.slice(0, 10))).size

  const opened = open ? pub.find((w) => w.id === open) : undefined
  if (opened) {
    const pl = placeOf.get(opened.drawingId)
    const scope = pl?.l ? pl.l.versions.map((v) => v.drawingId) : [opened.drawingId]
    return <WalkthroughScreen key={opened.id} scope={scope} initialWalk={opened.id} onBack={() => setOpen(null)} />
  }

  const sel = { size: 'small' as const, sx: { minWidth: 190 } }
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField select label="Project" value={project ? pid : 'all'} onChange={(e) => { setPid(e.target.value); setLid('all') }} {...sel}>
          <MenuItem value="all">All projects</MenuItem>
          {projects.filter((p) => !p.archived).map((p) => <MenuItem key={p.id} value={p.id}>{p.name} · {p.city}</MenuItem>)}
        </TextField>
        <TextField select label="Level" value={level ? lid : 'all'} onChange={(e) => setLid(e.target.value)} disabled={!project} {...sel}>
          <MenuItem value="all">All levels</MenuItem>
          {project?.buildings.flatMap((b) => [
            ...(project.buildings.length > 1 ? [<ListSubheader key={`h-${b.id}`}>{b.name}</ListSubheader>] : []),
            ...[...b.levels].reverse().map((l) => <MenuItem key={l.id} value={l.id} sx={{ pl: project.buildings.length > 1 ? 4 : 2 }}>{l.name}</MenuItem>),
          ])}
        </TextField>
        <TextField type="date" label="From" value={from} onChange={(e) => setFrom(e.target.value)} size="small" slotProps={{ inputLabel: { shrink: true } }} />
        <TextField type="date" label="To" value={to} onChange={(e) => setTo(e.target.value)} size="small" slotProps={{ inputLabel: { shrink: true } }} />
        <TextField select label="Camera" value={cam} onChange={(e) => setCam(e.target.value)} {...sel}>
          <MenuItem value="all">All cameras</MenuItem>
          {cameras.map((c) => <MenuItem key={c} value={c}>{cameraName(c)}</MenuItem>)}
        </TextField>
        <IconBtn label="Clear filters" onClick={() => { setPid('all'); setLid('all'); setCam('all'); setFrom(''); setTo('') }}><RestartAltRoundedIcon /></IconBtn>
        <Box sx={{ flex: 1 }} />
        <Typography variant="body2" color="text.secondary">{results.length} walk{results.length === 1 ? '' : 's'} on {allDays} day{allDays === 1 ? '' : 's'}</Typography>
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => { if (v) { setView(v); setPerPage(v === 'grid' ? 12 : 25); setPage(0) } }}>
          <ToggleButton value="grid" aria-label="Cards"><Tooltip title="Cards"><GridViewRoundedIcon fontSize="small" /></Tooltip></ToggleButton>
          <ToggleButton value="table" aria-label="Table"><Tooltip title="Table"><TableRowsRoundedIcon fontSize="small" /></Tooltip></ToggleButton>
        </ToggleButtonGroup>
        <AiButton where="Find walks" suggestions={['Show the basement walk of 15 August in Lakeview Hotel, Tower A', 'Walks on the ground floor of Villa A last week', 'All walks by Helmet camera 2 this month']} />
      </Stack>

      {view === 'table' && results.length > 0 && (
        <Box sx={(t) => ({ borderRadius: `${TOKENS.radius.lg}px`, boxShadow: cardShadow(t.palette.mode), bgcolor: 'background.paper', overflow: 'auto' })}>
          <Table size="small" stickyHeader sx={{ '& td, & th': { whiteSpace: 'nowrap' } }}>
            <TableHead>
              <TableRow>
                <TableCell sortDirection={asc ? 'asc' : 'desc'}><TableSortLabel active direction={asc ? 'asc' : 'desc'} onClick={() => setAsc(!asc)}>Date</TableSortLabel></TableCell>
                <TableCell>Time</TableCell>
                <TableCell>Project</TableCell>
                <TableCell>Building · level</TableCell>
                <TableCell>Camera</TableCell>
                <TableCell align="right">Length</TableCell>
                <TableCell align="center">Drawing</TableCell>
                <TableCell align="center">Photos</TableCell>
                <TableCell align="center">Unsure</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((w) => {
                const pl = placeOf.get(w.drawingId)
                const path = walkPath(w)
                const unsure = flaggedStretches(path).length
                return (
                  <TableRow key={w.id} hover onClick={() => setOpen(w.id)} sx={{ cursor: 'pointer' }}>
                    <TableCell sx={{ fontWeight: TOKENS.weight.medium, whiteSpace: 'nowrap' }}>{fmtDay(w.at.slice(0, 10))}</TableCell>
                    <TableCell>{fmtTime(w.at)}</TableCell>
                    <TableCell>{pl?.p.name ?? '—'}</TableCell>
                    <TableCell>{pl?.l ? `${pl.b ? `${pl.b} · ` : ''}${pl.l.name}` : s.drawings.find((x) => x.id === w.drawingId)?.name ?? '—'}</TableCell>
                    <TableCell>{cameraName(camOf(w))}</TableCell>
                    <TableCell align="right">{mmss(path.at(-1)?.t ?? 0)}</TableCell>
                    <TableCell align="center">{pl?.l ? `v${pl.l.versions.find((v) => v.drawingId === w.drawingId)?.version ?? 1}` : '—'}</TableCell>
                    <TableCell align="center">{w.photos?.length || '—'}</TableCell>
                    <TableCell align="center" sx={{ color: (t) => (unsure ? readable(S.warning, t.palette.mode) : 'text.secondary'), fontWeight: unsure ? TOKENS.weight.medium : TOKENS.weight.regular }}>{unsure || '—'}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Box>
      )}
      {view === 'grid' && days.map((d) => (
        <Box key={d}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: TOKENS.weight.medium }}>{fmtDay(d)}</Typography>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
            {shown.filter((w) => w.at.startsWith(d)).map((w) => {
              const pl = placeOf.get(w.drawingId)
              const path = walkPath(w)
              const secs = path.at(-1)?.t ?? 0
              const unsure = flaggedStretches(path).length
              const thumb = !w.local && path[Math.floor(path.length / 3)] ? pictureAt(path[Math.floor(path.length / 3)].x, path[Math.floor(path.length / 3)].y) : undefined
              return (
                <Box key={w.id} role="button" tabIndex={0} onClick={() => setOpen(w.id)} onKeyDown={(e) => e.key === 'Enter' && setOpen(w.id)}
                  sx={(t) => ({ cursor: 'pointer', borderRadius: `${TOKENS.radius.lg}px`, overflow: 'hidden', bgcolor: 'background.paper', boxShadow: cardShadow(t.palette.mode), transition: 'transform 150ms, box-shadow 150ms', '&:hover': { transform: 'translateY(-2px)', boxShadow: cardShadow(t.palette.mode, true) } })}>
                  <Box sx={(t) => ({ height: 120, position: 'relative', background: thumb ? `center/cover url(${thumb})` : `linear-gradient(135deg, ${alpha(t.palette.primary.main, 0.35)}, ${alpha(t.palette.primary.main, 0.1)})` })}>
                    {!thumb && <DirectionsWalkRoundedIcon sx={{ position: 'absolute', inset: 0, m: 'auto', fontSize: 48, color: 'rgba(255,255,255,0.8)' }} />}
                    <Chip size="small" icon={<ScheduleRoundedIcon />} label={fmtTime(w.at)} sx={{ position: 'absolute', top: 8, left: 8, bgcolor: TOKENS.overlay.bgHover, color: TOKENS.overlay.text, '& .MuiChip-icon': { color: TOKENS.overlay.text } }} />
                    <Chip size="small" label={mmss(secs)} sx={{ position: 'absolute', top: 8, right: 8, bgcolor: TOKENS.overlay.bgHover, color: '#FFFFFF' }} />
                  </Box>
                  <Box sx={{ p: 1.25 }}>
                    <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }} noWrap>{pl?.p.name ?? 'No project'}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{pl?.l ? `${pl.b ? `${pl.b} · ` : ''}${pl.l.name}` : s.drawings.find((x) => x.id === w.drawingId)?.name ?? ''}</Typography>
                    <Stack direction="row" spacing={0.75} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.5 }}>
                      <Meta icon={<VideocamOutlinedIcon />} label={cameraName(camOf(w))} value={cameraName(camOf(w))} />
                      {pl?.l && <Meta icon={<LayersOutlinedIcon />} label={`Drawing version ${pl.l.versions.find((v) => v.drawingId === w.drawingId)?.version ?? 1}`} value={`v${pl.l.versions.find((v) => v.drawingId === w.drawingId)?.version ?? 1}`} />}
                      {(w.photos?.length ?? 0) > 0 && <Meta icon={<PhotoCameraOutlinedIcon />} label={`${w.photos!.length} still photos`} value={w.photos!.length} />}
                      {unsure > 0 && <Meta icon={<FlagRoundedIcon />} label={`${unsure} unsure stretch${unsure > 1 ? 'es' : ''}`} value={unsure} color={S.warning} />}
                    </Stack>
                  </Box>
                </Box>
              )
            })}
          </Box>
        </Box>
      ))}
      {results.length > 0 && (
        <TablePagination component="div" count={results.length} page={pg} onPageChange={(_, p) => setPage(p)} rowsPerPage={perPage}
          rowsPerPageOptions={view === 'grid' ? [12, 24, 48] : [25, 50, 100]} onRowsPerPageChange={(e) => { setPerPage(Number(e.target.value)); setPage(0) }}
          labelRowsPerPage={view === 'grid' ? 'Cards per page' : 'Rows per page'} />
      )}
      {!results.length && (
        <Tooltip title="Only published walks are listed; walks waiting for review are in Time Machine Setup">
          <Typography color="text.secondary" sx={{ py: 8, textAlign: 'center' }}>No walks match these filters.</Typography>
        </Tooltip>
      )}
    </Stack>
  )
}
