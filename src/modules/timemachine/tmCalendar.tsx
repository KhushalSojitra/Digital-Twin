import { useState } from 'react'
import { Box, Button, IconButton, Popover, Stack, Tooltip, Typography, alpha } from '@mui/material'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import { TOKENS } from '../../theme/graphite'

const S = TOKENS.status
const pad = (n: number) => String(n).padStart(2, '0')
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const label = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })

/**
 * Day picker like Sir's "‹ Mar 31 ›" navigator: arrows step to the previous / next day that has recordings,
 * the date opens a calendar where recorded days are marked and days without recordings can't be picked.
 */
export function RecordingDatePicker({ value, onChange, days, title = 'Day' }: { value: string; onChange: (d: string) => void; days: string[]; title?: string }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const sorted = [...days].sort()
  const i = sorted.indexOf(value)
  const prev = i > 0 ? sorted[i - 1] : undefined
  const next = i >= 0 && i < sorted.length - 1 ? sorted[i + 1] : undefined
  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
      <Tooltip title={prev ? `Previous recorded day · ${label(prev)}` : 'No earlier recordings'}>
        <span><IconButton size="small" aria-label="Previous recorded day" disabled={!prev} onClick={() => prev && onChange(prev)}><ChevronLeftRoundedIcon /></IconButton></span>
      </Tooltip>
      <Button
        size="small"
        variant="outlined"
        startIcon={<CalendarMonthOutlinedIcon />}
        aria-label={`${title}: ${label(value)}. Open calendar`}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ minWidth: 150 }}
      >
        {label(value)}
      </Button>
      <Tooltip title={next ? `Next recorded day · ${label(next)}` : 'No later recordings'}>
        <span><IconButton size="small" aria-label="Next recorded day" disabled={!next} onClick={() => next && onChange(next)}><ChevronRightRoundedIcon /></IconButton></span>
      </Tooltip>
      <CalendarPopover anchor={anchor} onClose={() => setAnchor(null)} value={value} days={days} onPick={(d) => { onChange(d); setAnchor(null) }} />
    </Stack>
  )
}

/** Month calendar: days with recordings are green and clickable; other days are greyed out. */
export function CalendarPopover({ anchor, onClose, value, days, onPick, title }: { anchor: HTMLElement | null; onClose: () => void; value?: string; days: string[]; onPick: (d: string) => void; title?: string }) {
  const startFrom = value ?? [...days].sort().at(-1) ?? new Date().toISOString().slice(0, 10)
  const [month, setMonth] = useState(() => ({ y: Number(startFrom.slice(0, 4)), m: Number(startFrom.slice(5, 7)) - 1 }))
  const set = new Set(days)
  const first = new Date(month.y, month.m, 1)
  const lead = (first.getDay() + 6) % 7 // weeks start on Monday
  const count = new Date(month.y, month.m + 1, 0).getDate()
  const inMonth = days.filter((d) => d.startsWith(`${month.y}-${pad(month.m + 1)}`)).length
  const shift = (n: number) => setMonth(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }))
  return (
    <Popover open={!!anchor} anchorEl={anchor} onClose={onClose} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} slotProps={{ paper: { sx: { p: 1.5, borderRadius: `${TOKENS.radius.lg}px`, width: 300 } } }}>
        {title && <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>}
        <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
          <IconButton size="small" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeftRoundedIcon /></IconButton>
          <Box sx={{ flex: 1, textAlign: 'center' }}>
            <Typography variant="subtitle2">{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Typography>
            <Typography variant="caption" color="text.secondary">{inMonth} recorded {inMonth === 1 ? 'day' : 'days'}</Typography>
          </Box>
          <IconButton size="small" aria-label="Next month" onClick={() => shift(1)}><ChevronRightRoundedIcon /></IconButton>
        </Stack>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, textAlign: 'center' }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, n) => <Typography key={n} variant="caption" color="text.secondary">{d}</Typography>)}
          {Array.from({ length: lead }, (_, n) => <span key={`b${n}`} />)}
          {Array.from({ length: count }, (_, n) => {
            const k = key(month.y, month.m, n + 1)
            const has = set.has(k)
            const on = k === value
            return (
              <Box
                key={k}
                component="button"
                disabled={!has}
                aria-label={`${label(k)}${has ? '' : ', no recordings'}`}
                onClick={() => onPick(k)}
                sx={(t) => ({
                  position: 'relative',
                  height: 34,
                  border: 0,
                  borderRadius: `${TOKENS.radius.sm}px`,
                  cursor: has ? 'pointer' : 'default',
                  font: 'inherit',
                  fontSize: 13,
                  fontWeight: has ? 600 : 400,
                  color: on ? '#FFFFFF' : has ? 'text.primary' : 'text.disabled',
                  bgcolor: on ? t.palette.primary.main : has ? alpha(S.success, 0.12) : 'transparent',
                  '&:hover': has && !on ? { bgcolor: alpha(S.success, 0.24) } : undefined,
                })}
              >
                {n + 1}
                {has && <Box component="span" sx={{ position: 'absolute', left: '50%', bottom: 3, width: 4, height: 4, ml: '-2px', borderRadius: '50%', bgcolor: on ? '#FFFFFF' : S.success }} />}
              </Box>
            )
          })}
        </Box>
        <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: 'center' }}>
          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: S.success }} />
          <Typography variant="caption" color="text.secondary">Recorded · grey days have no recordings</Typography>
        </Stack>
      </Popover>
  )
}
