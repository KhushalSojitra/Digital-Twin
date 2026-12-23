import { Box, Stack, Typography } from '@mui/material'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { TOKENS } from '../../theme/graphite'
import { useMe } from './pageParts'
import { sightingPicture } from './proofFile'
import { unchecked } from './siteData'
import { IconBtn } from './tmWizard'
import { fmtDay, itemPlace, STAGE_LABEL, tradeLabel, workActions, type WorkItem } from './workData'

/** AI marks waiting for a person: yes counts it, no removes it. */
export function MarkCheck({ items, max = 50 }: { items: WorkItem[]; max?: number }) {
  const { name, canEdit } = useMe()
  return (
    <Stack spacing={1}>
      {items.flatMap((it) => unchecked(it).map((s) => ({ it, s }))).slice(0, max).map(({ it, s }) => (
        <Stack key={s.id} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box component="img" src={sightingPicture(it, s)} alt="" sx={{ width: 88, height: 55, objectFit: 'cover', borderRadius: `${TOKENS.radius.sm}px` }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2">{tradeLabel(it.trade)} {STAGE_LABEL[s.stage].toLowerCase()} in {s.room}, {itemPlace(it).level}?</Typography>
            <Typography variant="caption" color="textSecondary">{fmtDay(s.date)}{s.note ? ` · ${s.note}` : ''}</Typography>
          </Box>
          <IconBtn label="Yes, count it" disabled={!canEdit} onClick={() => workActions.confirm(it.id, s.id, name)}><CheckRoundedIcon /></IconBtn>
          <IconBtn label="No, remove it" disabled={!canEdit} onClick={() => workActions.removeSighting(it.id, s.id)}><CloseRoundedIcon /></IconBtn>
        </Stack>
      ))}
    </Stack>
  )
}
