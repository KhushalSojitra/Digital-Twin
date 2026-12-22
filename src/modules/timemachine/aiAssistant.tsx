import { useState } from 'react'
import { TOKENS } from '../../theme/graphite'
import { closeButtonSx } from '../../components/ui/figma'
import { alpha, Box, Button, Chip, Drawer, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from '@mui/material'
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import SendRoundedIcon from '@mui/icons-material/SendRounded'

import { answerFromRecord, counted, fmtDay, itemPlace, STAGE_LABEL, tradeLabel, type Answer, type WorkItem } from './workData'
import { sightingPicture } from './proofFile'
import { openItem } from './workNav'

/** Before, first work, latest: at most three pictures that tell the story. */
function pick3(it: WorkItem) {
  const all = counted(it)
  const three = [all.filter((s) => s.stage === 'none').at(0), all.find((s) => s.stage === 'active'), all.filter((s) => s.stage !== 'none').at(-1)].filter((s) => !!s)
  return three.filter((s, k) => !three.slice(0, k).some((x) => x.date === s.date && x.stage === s.stage))
}

/**
 * Talk to Time Machine in plain words (Sir, 21 Dec). The UI is final; answers come
 * from the work record (workData.answerFromRecord), so each one has pictures behind it. The on-premises language model will
 * later understand freer wording; it will not invent the facts.
 */
export function AiButton({ where, suggestions, project }: { where: string; suggestions: string[]; project?: string }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [chat, setChat] = useState<({ me: true; text: string } | ({ me: false } & Answer))[]>([])
  const show = (id: string) => { setOpen(false); openItem(id) }
  const ask = (text: string) => {
    if (!text.trim()) return
    setChat((c) => [...c, { me: true, text: text.trim() }, { me: false, ...answerFromRecord(text.trim(), project) }])
    setQ('')
  }
  return (
    <>
      <Tooltip title="Ask Time Machine (AI)">
        <IconButton aria-label="Ask Time Machine (AI)" onClick={() => setOpen(true)}
          sx={{ width: 40, height: 40, color: 'primary.contrastText', bgcolor: 'primary.main', '&:hover': { bgcolor: 'primary.dark' } }}>
          <AutoAwesomeRoundedIcon />
        </IconButton>
      </Tooltip>
      <Drawer anchor="right" open={open} onClose={() => setOpen(false)} sx={{ zIndex: 'modal' }} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 420 }, display: 'flex', flexDirection: 'column' } } }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, py: 1.5 }}>
          <Box sx={{ width: 32, height: 32, borderRadius: `${TOKENS.radius.lg}px`, display: 'grid', placeItems: 'center', color: 'primary.contrastText', bgcolor: 'primary.main' }}><AutoAwesomeRoundedIcon fontSize="small" /></Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium, lineHeight: 1.2 }}>Ask Time Machine</Typography>
            <Typography variant="caption" color="text.secondary">{where}</Typography>
          </Box>
          <IconButton aria-label="Close" sx={closeButtonSx} onClick={() => setOpen(false)}><CloseRoundedIcon /></IconButton>
        </Stack>
        <Box sx={{ flex: 1, overflow: 'auto', px: 2, py: 1 }}>
          {chat.length === 0 && (
            <Stack spacing={1}>
              <Typography variant="body2" color="text.secondary">Ask in plain words. For example:</Typography>
              {suggestions.map((s) => <Chip key={s} label={s} onClick={() => ask(s)} variant="outlined" sx={{ justifyContent: 'flex-start', height: 'auto', py: 0.75, '& .MuiChip-label': { whiteSpace: 'normal' } }} />)}
            </Stack>
          )}
          <Stack spacing={1}>
            {chat.map((m, i) => (
              <Box key={i} sx={(t) => ({ alignSelf: m.me ? 'flex-end' : 'flex-start', maxWidth: m.me ? '85%' : '100%', px: 1.5, py: 1, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: m.me ? 'primary.main' : alpha(t.palette.text.primary, 0.06), color: m.me ? 'primary.contrastText' : 'text.primary' })}>
                <Typography variant="body2">{m.text}</Typography>
                {!m.me && m.items?.map((it) => {
                  const shots = pick3(it)
                  const pl = itemPlace(it)
                  return (
                    <Box key={it.id} sx={{ mt: 1.25 }}>
                      <Typography variant="caption" sx={{ fontWeight: TOKENS.weight.medium }}>{tradeLabel(it.trade)} · {pl.level} · {pl.project}</Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.75, my: 0.5 }}>
                        {shots.map((s) => (
                          <Box key={s.id}>
                            <Box component="img" src={sightingPicture(it, s)} alt={`${STAGE_LABEL[s.stage]}, ${s.room}`} sx={{ width: '100%', aspectRatio: '8 / 5', objectFit: 'cover', borderRadius: `${TOKENS.radius.sm}px`, display: 'block' }} />
                            <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.3 }}>{fmtDay(s.date)}<br />{STAGE_LABEL[s.stage]}</Typography>
                          </Box>
                        ))}
                      </Box>
                      <Button size="small" onClick={() => show(it.id)}>{m.proof ? 'Open and make proof' : 'Open timeline'}</Button>
                    </Box>
                  )
                })}
                {!m.me && m.follow && <Stack spacing={0.75} sx={{ mt: 1 }}>{m.follow.map((f) => <Chip key={f} label={f} onClick={() => ask(f)} variant="outlined" sx={{ justifyContent: 'flex-start', height: 'auto', py: 0.5, '& .MuiChip-label': { whiteSpace: 'normal' } }} />)}</Stack>}
              </Box>
            ))}
          </Stack>
        </Box>
        <Box sx={{ p: 2 }}>
          <TextField fullWidth value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about work, dates, proof…" onKeyDown={(e) => e.key === 'Enter' && ask(q)}
            slotProps={{ input: { sx: { borderRadius: `${TOKENS.radius.lg}px` }, endAdornment: <InputAdornment position="end"><IconButton aria-label="Send" disabled={!q.trim()} onClick={() => ask(q)}><SendRoundedIcon /></IconButton></InputAdornment> } }} />
        </Box>
      </Drawer>
    </>
  )
}
