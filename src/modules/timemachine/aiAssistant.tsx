import { useState } from 'react'
import { alpha, Box, Chip, Drawer, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from '@mui/material'
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import SendRoundedIcon from '@mui/icons-material/SendRounded'

const AI = '#5E5CE6'

/**
 * Talk to Time Machine in plain words (Sir, 21 Dec). The UI is final; answers come from the
 * on-premises language model, which is not connected in this prototype.
 */
export function AiButton({ where, suggestions }: { where: string; suggestions: string[] }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([])
  const ask = (text: string) => {
    if (!text.trim()) return
    setChat((c) => [...c, { me: true, text: text.trim() }, { me: false, text: 'I will answer this from the on-premises language model: open the walk, ask back when a place is unclear (for example "left wing or right wing?"), and open compare or time-lapse. It is not connected in this prototype yet.' }])
    setQ('')
  }
  return (
    <>
      <Tooltip title="Ask Time Machine (AI)">
        <IconButton aria-label="Ask Time Machine (AI)" onClick={() => setOpen(true)}
          sx={{ width: 40, height: 40, color: '#FFFFFF', background: `linear-gradient(135deg, ${AI}, #BF5AF2)`, boxShadow: `0 4px 14px ${alpha(AI, 0.4)}`, '&:hover': { background: `linear-gradient(135deg, #4B49D6, #A748DF)` } }}>
          <AutoAwesomeRoundedIcon />
        </IconButton>
      </Tooltip>
      <Drawer anchor="right" open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 420 }, display: 'flex', flexDirection: 'column' } } }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, py: 1.5 }}>
          <Box sx={{ width: 32, height: 32, borderRadius: '10px', display: 'grid', placeItems: 'center', color: '#FFFFFF', background: `linear-gradient(135deg, ${AI}, #BF5AF2)` }}><AutoAwesomeRoundedIcon fontSize="small" /></Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>Ask Time Machine</Typography>
            <Typography variant="caption" color="text.secondary">{where}</Typography>
          </Box>
          <IconButton aria-label="Close" onClick={() => setOpen(false)}><CloseRoundedIcon /></IconButton>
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
              <Box key={i} sx={(t) => ({ alignSelf: m.me ? 'flex-end' : 'flex-start', maxWidth: '85%', px: 1.5, py: 1, borderRadius: '14px', bgcolor: m.me ? AI : alpha(t.palette.text.primary, 0.06), color: m.me ? '#FFFFFF' : 'text.primary' })}>
                <Typography variant="body2">{m.text}</Typography>
              </Box>
            ))}
          </Stack>
        </Box>
        <Box sx={{ p: 2 }}>
          <TextField fullWidth value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about walks, dates, rooms…" onKeyDown={(e) => e.key === 'Enter' && ask(q)}
            slotProps={{ input: { sx: { borderRadius: '14px' }, endAdornment: <InputAdornment position="end"><IconButton aria-label="Send" disabled={!q.trim()} onClick={() => ask(q)}><SendRoundedIcon /></IconButton></InputAdornment> } }} />
        </Box>
      </Drawer>
    </>
  )
}
