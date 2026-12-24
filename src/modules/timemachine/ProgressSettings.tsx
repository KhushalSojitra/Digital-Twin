import { useState } from 'react'
import { Box, Button, Chip, FormControlLabel, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material'
import { TOKENS, readable } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import { TmCard } from './tmUi'
import { allLevels, type Project } from './projectData'
import { getWork, settingsOf, tradesOf, useWork, workActions, type CountMode } from './workData'

const MODES: { id: CountMode; label: string; text: string }[] = [
  { id: 'people', label: 'People mark the work', text: 'Only what a person marks is counted. AI suggestions are hidden.' },
  { id: 'confirm', label: 'AI suggests, a person confirms', text: 'AI suggestions wait under "To confirm". Nothing counts until a person says yes.' },
  { id: 'ai', label: 'AI marks by itself', text: 'AI marks count at once, and so do marks by people. In a proof, AI marks are labelled "not checked by a person".' },
]

/** Who decides how far the work is, and which kinds of work are followed. One setting per site. */
export function ProgressSettings({ p }: { p: Project }) {
  const work = useWork()
  const tracked = new Set(work.items.filter((i) => i.projectId === p.id).map((i) => i.levelId))
  const missing = allLevels(p).filter(({ l }) => !tracked.has(l.id)).length
  const s = settingsOf(p.id)
  const all = tradesOf(p.id)
  const [name, setName] = useState('')
  const twin = all.some((t) => t.label.toLowerCase() === name.trim().toLowerCase())
  const add = () => { if (!name.trim() || twin) return; workActions.addTrade(p, name.trim()); setName('') }
  const remove = async (id: string, label: string) => {
    const n = getWork().items.filter((i) => i.projectId === p.id && i.trade === id).reduce((k, i) => k + i.sightings.length, 0)
    if (await askConfirm(`Remove ${label}?`, n ? `${n} mark${n === 1 ? '' : 's'} and any proof of this work are deleted too.` : 'It is no longer followed on any floor.', 'Remove')) workActions.removeTrade(p.id, id)
  }
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, alignItems: 'start' }}>
      {missing > 0 && <Box sx={{ gridColumn: '1 / -1' }}><TmCard title={tracked.size ? `${missing} floor${missing === 1 ? ' is' : 's are'} not tracked yet` : 'Work is not tracked here yet'} actions={<Button variant="contained" onClick={() => workActions.startPlan(p)}>{tracked.size ? 'Track them too' : 'Start tracking'}</Button>}>
        <Typography variant="body2">Tracking lists the kinds of work below on every floor. People then mark what they see on the walks, and Time Machine shows the progress.</Typography>
      </TmCard></Box>}
      <TmCard title="Who decides the progress %">
        <RadioGroup value={s.mode} onChange={(e) => workActions.setMode(p.id, e.target.value as CountMode)}>
          {MODES.map((m) => <FormControlLabel key={m.id} value={m.id} control={<Radio />} sx={{ alignItems: 'flex-start', py: 0.5 }} label={<Box sx={{ pt: 1 }}><Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{m.label}</Typography><Typography variant="body2" color="textSecondary">{m.text}</Typography></Box>} />)}
        </RadioGroup>
        {s.mode !== 'people' && <Typography variant="body2" sx={{ color: (t) => readable(TOKENS.status.warning, t.palette.mode) }}>No AI model is connected yet. The suggestions you see are samples.</Typography>}
      </TmCard>
      <TmCard title="Kinds of work">
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {all.map((t) => <Chip key={t.id} label={t.label} variant={t.own ? 'outlined' : 'filled'} onDelete={t.own ? () => void remove(t.id, t.label) : undefined} />)}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <TextField size="small" label="Add your own" placeholder="Waterproofing, HVAC, False ceiling" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} error={twin && !!name.trim()} helperText={twin && name.trim() ? 'Already in the list' : 'It is added to every floor as not started, so the % goes down until it is marked.'} sx={{ flex: 1 }} />
          <Button variant="contained" disabled={!name.trim() || twin} onClick={add} sx={{ mt: 0.25 }}>Add</Button>
        </Stack>
      </TmCard>
    </Box>
  )
}
