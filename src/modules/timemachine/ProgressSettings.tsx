import { useState } from 'react'
import { Box, Button, Chip, FormControlLabel, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material'
import { TOKENS, readable } from '../../theme/graphite'
import { askConfirm } from '../../components/AskDialog'
import { useMe } from './pageParts'
import type { Project } from './projectData'
import { getWork, settingsOf, tradesOf, useWork, workActions, type CountMode } from './workData'

const MODES: { id: CountMode; label: string; text: string }[] = [
  { id: 'people', label: 'People mark the work', text: 'Only what a person marks is counted. AI suggestions are hidden.' },
  { id: 'confirm', label: 'AI suggests, a person confirms', text: 'AI suggestions wait under "To confirm". Nothing counts until a person says yes.' },
  { id: 'ai', label: 'AI marks by itself', text: 'AI marks count at once, and so do marks by people. In a proof, AI marks are labelled "not checked by a person".' },
]

/** Who decides how far the work is. One setting per site. */
export function WhoDecides({ p }: { p: Project }) {
  useWork()
  const { canEdit } = useMe()
  const s = settingsOf(p.id)
  return (
    <Stack spacing={1}>
        <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>Who decides the progress %</Typography>
        <RadioGroup aria-label="Who decides the progress" value={s.mode} onChange={(e) => workActions.setMode(p.id, e.target.value as CountMode)}>
          {MODES.map((m) => <FormControlLabel key={m.id} value={m.id} disabled={!canEdit} control={<Radio />} sx={{ alignItems: 'flex-start', py: 0.5 }} label={<Box sx={{ pt: 1 }}><Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>{m.label}</Typography><Typography variant="body2" color="textSecondary">{m.text}</Typography></Box>} />)}
        </RadioGroup>
        {s.mode !== 'people' && <Typography variant="body2" sx={{ color: (t) => readable(TOKENS.status.warning, t.palette.mode) }}>No AI model is connected yet. The suggestions you see are samples.</Typography>}
    </Stack>
  )
}

/** Which kinds of work a site has. */
export function KindsOfWork({ p }: { p: Project }) {
  useWork()
  const { canEdit } = useMe()
  const all = tradesOf(p.id)
  const [name, setName] = useState('')
  const twin = all.some((t) => t.label.toLowerCase() === name.trim().toLowerCase())
  const add = () => { if (!canEdit || !name.trim() || twin) return; workActions.addTrade(p, name.trim()); setName('') }
  const remove = async (id: string, label: string) => {
    const n = getWork().items.filter((i) => i.projectId === p.id && i.trade === id).reduce((k, i) => k + i.sightings.length, 0)
    if (await askConfirm(`Remove ${label}?`, n ? `${n} mark${n === 1 ? '' : 's'} and any proof of this work are deleted too.` : 'It is no longer followed on any floor.', 'Remove')) workActions.removeTrade(p.id, id)
  }
  return (
    <Stack spacing={2}>
        <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium }}>Kinds of work on this site</Typography>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {all.map((t) => <Chip key={t.id} label={t.label} variant={t.own ? 'outlined' : 'filled'} onDelete={t.own && canEdit ? () => void remove(t.id, t.label) : undefined} />)}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <TextField size="small" label="Add your own" placeholder="Waterproofing, HVAC, False ceiling" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} error={twin && !!name.trim()} helperText={twin && name.trim() ? 'Already in the list' : 'Added to every floor as not started, so the % goes down until it is marked. For some floors only, use Add work.'} sx={{ flex: 1 }} />
          <Button variant="contained" disabled={!canEdit || !name.trim() || twin} onClick={add} sx={{ mt: 0.25 }}>Add</Button>
        </Stack>
    </Stack>
  )
}
