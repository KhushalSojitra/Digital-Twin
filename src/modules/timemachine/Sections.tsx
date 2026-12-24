import { useState } from 'react'
import { Autocomplete, Box, Button, Checkbox, Chip, FormControlLabel, Stack, TextField, Typography } from '@mui/material'
import { Sheet, softBox } from './pageParts'
import { floorsOf, getProjects, leafSections, projectActions, sectionsIn, type Building, type Level, type Project } from './projectData'
import { workActions } from './workData'

/** Work of a floor is followed over its sections, so it is told when they change. */
function change(p: Project, floorIds: string[], f: () => void) {
  const before = new Map(floorIds.map((id) => [id, leafSections(p, id)]))
  f()
  const now = getProjects().find((x) => x.id === p.id)
  if (now) for (const id of floorIds) workActions.fitSections(now, id, before.get(id)!)
}
const floorOf = (b: Building, l: Level): string => { let at: Level | undefined = b.levels.find((x) => x.id === l.id); while (at?.in) { const up: string = at.in; at = b.levels.find((x) => x.id === up) } return at?.id ?? l.id }

/** "Flat 1 to 8" and "Flat 301-304" become one name each. */
function names(text: string): string[] {
  return text.split(/[,;\n]+/).flatMap((x) => {
    const t = x.trim()
    const m = t.match(/^(.*?)(\d+)\s*(?:to|-|–)\s*(?:\1)?(\d+)$/i)
    if (!m) return t ? [t] : []
    const a = Number(m[2]), z = Number(m[3])
    return z > a && z - a < 100 ? Array.from({ length: z - a + 1 }, (_, i) => `${m[1]}${String(a + i).padStart(m[2].length, '0')}`) : [t]
  })
}

export function SectionsDialog({ p, b, at, inside, onClose }: { p: Project; b: Building; at: Level; /** Dividing a section, not a floor. */ inside: boolean; onClose: () => void }) {
  const [text, setText] = useState('')
  const have = sectionsIn(b, at.id).map((l) => l.name)
  const taken = new Set(have.map((n) => n.toLowerCase()))
  const fresh = [...new Map(names(text).map((n) => [n.toLowerCase(), n])).values()].filter((n) => !taken.has(n.toLowerCase()))
  const save = () => { change(p, [floorOf(b, at)], () => projectActions.addSections(p.id, b.id, at.id, fresh)); onClose() }
  return (
    <Sheet open title={inside ? 'Divide into sub-sections' : 'Divide into sections'} sub={at.name} onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!fresh.length} onClick={save}>Add {fresh.length || ''}</Button></>}>
      <TextField autoFocus size="small" label="Names" placeholder={inside ? 'Flat 301 to 304' : 'Wing A, Wing B, Lobby'} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && fresh.length) { e.preventDefault(); save() } }} helperText='Put a comma between names. "Flat 1 to 8" makes eight.' />
      {(have.length > 0 || fresh.length > 0) && <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', maxHeight: 200, overflow: 'auto' }}>{have.map((n) => <Chip key={n} size="small" label={n} />)}{fresh.map((n) => <Chip key={n} size="small" color="primary" label={n} />)}</Stack>}
      <Box sx={softBox}><Typography variant="body2">Each {inside ? 'sub-section' : 'section'} gets its own drawings and walks. Progress, dates and checklists stay per floor.</Typography></Box>
    </Sheet>
  )
}

export function CopySectionsDialog({ p, b, from, onClose }: { p: Project; b: Building; from: Level; onClose: () => void }) {
  const all = p.buildings.flatMap((x) => [...floorsOf(x)].reverse().filter((l) => l.id !== from.id).map((l) => ({ id: l.id, name: l.name, b: x.name, same: x.id === b.id })))
  const [to, setTo] = useState<string[]>([])
  const mine = all.filter((x) => x.same)
  const every = mine.length > 0 && mine.every((x) => to.includes(x.id))
  return (
    <Sheet open title="Use these sections on other floors" sub={from.name} onClose={onClose} actions={<><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!to.length} onClick={() => { change(p, to, () => projectActions.copySections(p.id, from.id, to)); onClose() }}>Add to {to.length || ''} floor{to.length === 1 ? '' : 's'}</Button></>}>
      <FormControlLabel label={`Every other floor of ${b.name}`} control={<Checkbox checked={every} onChange={(e) => setTo(e.target.checked ? [...new Set([...to, ...mine.map((x) => x.id)])] : to.filter((id) => !mine.some((x) => x.id === id)))} />} />
      <Autocomplete multiple disableCloseOnSelect size="small" limitTags={4} options={all} groupBy={p.buildings.length > 1 ? (o) => o.b : undefined} value={all.filter((x) => to.includes(x.id))} getOptionLabel={(o) => o.name} getOptionKey={(o) => o.id} isOptionEqualToValue={(x, y) => x.id === y.id} onChange={(_, v) => setTo(v.map((x) => x.id))} renderInput={(q) => <TextField {...q} label="Floors" />} />
      <Typography variant="body2" color="textSecondary">Only the names are copied, not the drawings. Flat numbers follow the floor: 1201 on floor 12 becomes 1101 on floor 11. Sections already on a floor stay.</Typography>
    </Sheet>
  )
}
