import { Box, Chip, Dialog, MenuItem, Stack, TextField, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import CompareRoundedIcon from '@mui/icons-material/CompareRounded'
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded'
import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded'
import { TOKENS } from '../../theme/graphite'
import InfoTip from '../tickets/InfoTip'
import { IconBtn } from './tmWizard'
import { WalkMap } from './WalkMap'
import { allPlaces, currentVersion, kindOf, sheetKindsOf, versionsOf, type Level, type Project, type SheetKind } from './projectData'
import { useWalks } from './walkData'

/** A drawing over the whole screen: zoom, pan, its versions and types, and the levels above and below. */
export function DrawingViewer({ p, id, onOpen, onCompare }: { p: Project; id: string | null; onOpen: (id: string | null) => void; onCompare: (l: Level, kind: SheetKind) => void }) {
  const d = useWalks().drawings.find((x) => x.id === id)
  const here = allPlaces(p).find(({ l }) => l.versions.some((v) => v.drawingId === id))
  // The other parts of the same floor.
  const parts = here ? allPlaces(p).filter((x) => x.floor === here.floor && x.l.versions.length) : []
  const v = here?.l.versions.find((x) => x.drawingId === id)
  const kind = v && kindOf(v)
  const vs = here && kind ? versionsOf(here.l, kind) : []
  // Up and down keep the same type of drawing; a level without it is passed over.
  const stack = here && kind ? allPlaces(p).filter((x) => x.b === here.b && x.depth === here.depth && x.section === here.section && currentVersion(x.l, kind)).map((x) => x.l) : []
  const at = stack.findIndex((l) => l.id === here?.l.id)
  const go = (step: number) => { const l = stack[at + step]; if (l) onOpen(currentVersion(l, kind)!.drawingId) }
  return (
    <Dialog open={!!id} onClose={() => onOpen(null)} fullScreen
      onKeyDown={(e) => { if (e.target instanceof HTMLElement && e.target.closest('[role="combobox"], [role="listbox"]')) return; if (e.key === 'ArrowUp') go(1); if (e.key === 'ArrowDown') go(-1) }}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" noWrap>{here ? `${p.buildings.length > 1 ? `${here.b.name} · ` : ''}${here.l.name}` : 'Not placed yet'}</Typography>
          <Typography variant="caption" color="textSecondary" noWrap sx={{ display: 'block' }}>{d?.name}</Typography>
        </Box>
        <InfoTip label="About: drawing">Scroll to zoom, drag to move. The arrows go to the level above or below.</InfoTip>
        <Box sx={{ flex: 1 }} />
        {here && parts.length > 1 && (
          <TextField select size="small" label="Section" value={here.l.id} onChange={(e) => { const l = parts.find((x) => x.l.id === e.target.value)!.l; onOpen((currentVersion(l, kind) ?? currentVersion(l) ?? l.versions[0]).drawingId) }} sx={{ minWidth: 160 }}>
            {parts.map((x) => <MenuItem key={x.l.id} value={x.l.id}>{x.section || 'Whole floor'}</MenuItem>)}
          </TextField>
        )}
        {here && kind && sheetKindsOf(here.l).length > 1 && (
          <TextField select size="small" label="Type" value={kind} onChange={(e) => onOpen(currentVersion(here.l, e.target.value as SheetKind)!.drawingId)} sx={{ minWidth: 140 }}>
            {sheetKindsOf(here.l).map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}
          </TextField>
        )}
        {vs.map((x) => <Chip key={x.drawingId} label={`v${x.version}`} onClick={() => onOpen(x.drawingId)} color={x.drawingId === id ? 'primary' : 'default'} variant={x.drawingId === id ? 'filled' : 'outlined'} sx={{ fontWeight: TOKENS.weight.medium }} />)}
        {vs.length > 1 && <IconBtn label="Compare two versions" onClick={() => onCompare(here!.l, kind!)}><CompareRoundedIcon /></IconBtn>}
        {stack.length > 1 && <IconBtn label="Level above" disabled={at >= stack.length - 1} onClick={() => go(1)}><KeyboardArrowUpRoundedIcon /></IconBtn>}
        {stack.length > 1 && <IconBtn label="Level below" disabled={at <= 0} onClick={() => go(-1)}><KeyboardArrowDownRoundedIcon /></IconBtn>}
        <IconBtn close label="Close" onClick={() => onOpen(null)}><CloseRoundedIcon /></IconBtn>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative', bgcolor: 'background.default' }}>
        {d && (d.src || d.rooms) ? <WalkMap key={d.id} drawing={d} /> : <Typography color="textSecondary" sx={{ p: 4 }}>The picture of this drawing is not in this browser. Add the file again as a new version.</Typography>}
      </Box>
    </Dialog>
  )
}
