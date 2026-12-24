import { useState } from 'react'
import { Box, Button, Stack, Tooltip, Typography } from '@mui/material'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { TOKENS } from '../../theme/graphite'
import { EvidencePane, useSpot } from './Evidence'
import { Sheet, useMe } from './pageParts'
import { sightingPicture } from './proofFile'
import { unchecked } from './siteData'
import { IconBtn } from './tmWizard'
import { fmtAt } from './walkData'
import { fmtDay, itemPlace, STAGE_LABEL, tradeLabel, workActions, type Sighting, type WorkItem } from './workData'

const asks = (it: WorkItem, s: Sighting) => `${tradeLabel(it.trade)} ${STAGE_LABEL[s.stage].toLowerCase()} in ${s.room}, ${itemPlace(it).level}?`

/** AI marks waiting for a person: yes counts it, no removes it. The picture opens large, beside the drawing, with the walk it came from. */
export function MarkCheck({ items, max = 50 }: { items: WorkItem[]; max?: number }) {
  const { name, canEdit } = useMe()
  const [open, setOpen] = useState<string | null>(null)
  const list = items.flatMap((it) => unchecked(it).map((s) => ({ it, s })))
  const now = list.find((x) => x.s.id === open)
  const yes = ({ it, s }: { it: WorkItem; s: Sighting }) => { workActions.confirm(it.id, s.id, name); setOpen(null) }
  const no = ({ it, s }: { it: WorkItem; s: Sighting }) => { workActions.removeSighting(it.id, s.id); setOpen(null) }
  return (
    <Stack spacing={1}>
      {list.slice(0, max).map((x) => <Row key={x.s.id} {...x} canEdit={canEdit} onOpen={() => setOpen(x.s.id)} onYes={() => yes(x)} onNo={() => no(x)} />)}
      {now && (
        <Sheet open wide title={asks(now.it, now.s)} sub="Suggested by AI. Turn the 360 picture and compare with the drawing before you decide." onClose={() => setOpen(null)} actions={<>
          <Button startIcon={<CloseRoundedIcon />} disabled={!canEdit} onClick={() => no(now)}>No, remove it</Button>
          <Button variant="contained" startIcon={<CheckRoundedIcon />} disabled={!canEdit} onClick={() => yes(now)}>Yes, count it</Button></>}>
          <EvidencePane key={now.s.id} it={now.it} focus={now.s} />
        </Sheet>
      )}
    </Stack>
  )
}
function Row({ it, s, canEdit, onOpen, onYes, onNo }: { it: WorkItem; s: Sighting; canEdit: boolean; onOpen: () => void; onYes: () => void; onNo: () => void }) {
  const spot = useSpot(s)
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
      <Tooltip title="Open the picture and its walk"><Box component="button" aria-label={`Look at: ${asks(it, s)}`} onClick={onOpen} sx={{ all: 'unset', cursor: 'zoom-in', borderRadius: `${TOKENS.radius.sm}px`, '&:hover, &:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}><Box component="img" src={sightingPicture(it, s)} alt="" sx={{ width: 88, height: 55, objectFit: 'cover', borderRadius: `${TOKENS.radius.sm}px`, display: 'block' }} /></Box></Tooltip>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2">{asks(it, s)}</Typography>
        <Typography variant="caption" color="textSecondary">{spot ? `Walk of ${fmtAt(spot.walk.at)}` : fmtDay(s.date)}{s.note ? ` · ${s.note}` : ''}</Typography>
      </Box>
      <Button size="small" onClick={onOpen}>Look</Button>
      <IconBtn label="Yes, count it" disabled={!canEdit} onClick={onYes}><CheckRoundedIcon /></IconBtn>
      <IconBtn label="No, remove it" disabled={!canEdit} onClick={onNo}><CloseRoundedIcon /></IconBtn>
    </Stack>
  )
}
