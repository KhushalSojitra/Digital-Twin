import { useState } from 'react'
import { Box, Button, Chip, FormControlLabel, Radio, RadioGroup, Stack, TextField, Tooltip, Typography } from '@mui/material'
import { TOKENS, readable } from '../../theme/graphite'
import { askConfirm, askText } from '../../components/AskDialog'
import { useMe } from './pageParts'
import type { Project } from './projectData'
import { getWork, settingsOf, TRADES, tradesOf, useWork, workActions, type CountMode } from './workData'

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

/** Which types of work a site has. The same list behind every gear that offers it. */
export function KindsOfWork({ p }: { p: Project }) {
  useWork()
  const { canEdit } = useMe()
  const all = tradesOf(p.id), gone = TRADES.filter((t) => settingsOf(p.id).hide?.includes(t.id))
  const [name, setName] = useState('')
  const back = gone.find((t) => t.label.toLowerCase() === name.trim().toLowerCase())
  const twin = all.some((t) => t.label.toLowerCase() === name.trim().toLowerCase())
  const add = () => { if (!canEdit || !name.trim() || twin) return; if (back) workActions.bringBack(p.id, back.id); else workActions.addKind(p.id, name.trim()); setName('') }
  const rename = async (id: string, label: string) => { const v = (await askText('Rename type of work', 'Name', label))?.trim(); if (v && v !== label && !all.some((t) => t.id !== id && t.label.toLowerCase() === v.toLowerCase())) workActions.renameKind(p.id, id, v) }
  const remove = async (id: string, label: string) => {
    const its = getWork().items.filter((i) => i.projectId === p.id && i.trade === id), n = its.reduce((k, i) => k + i.sightings.length, 0)
    if (!its.length || await askConfirm(`Remove ${label}?`, `It is taken off ${its.length} floor${its.length === 1 ? '' : 's'}${n ? `. ${n} mark${n === 1 ? '' : 's'} and any proof of this work are deleted too` : ''}.`, 'Remove')) workActions.removeTrade(p.id, id)
  }
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {all.map((t) => <Tooltip key={t.id} title={t.own && canEdit ? 'Click to rename' : ''}><Chip label={t.label} onClick={t.own && canEdit ? () => void rename(t.id, t.label) : undefined} onDelete={canEdit && all.length > 1 ? () => void remove(t.id, t.label) : undefined} /></Tooltip>)}
      </Stack>
      {canEdit && <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
        <TextField size="small" label="Add a type" placeholder="Waterproofing, HVAC, False ceiling" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} error={twin} helperText={twin ? 'Already in the list' : undefined} sx={{ flex: 1 }} />
        <Button variant="contained" disabled={!name.trim() || twin} onClick={add} sx={{ height: 40 }}>Add</Button>
      </Stack>}
      {gone.length > 0 && canEdit && <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}><Typography variant="body2" color="textSecondary">Removed:</Typography>{gone.map((t) => <Chip key={t.id} variant="outlined" label={`+ ${t.label}`} aria-label={`Use ${t.label} again`} onClick={() => workActions.bringBack(p.id, t.id)} />)}</Stack>}
    </Stack>
  )
}
