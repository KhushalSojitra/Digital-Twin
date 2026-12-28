import type { ReactNode } from 'react'
import { Autocomplete, Box, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import { useAuth } from '../../auth/AuthContext'
import { DIRECTORY } from '../../auth/users'
import { TOKENS, cardShadow } from '../../theme/graphite'
import { allPlaces, type Project } from './projectData'
import { DAYS } from './siteData'
import { IconBtn } from './tmWizard'

/** Viewers look; everyone else may change things. The database refuses a Viewer's change too. */
export function useMe() { const { currentUser } = useAuth(); return { name: currentUser?.displayName ?? 'You', canEdit: !!currentUser && currentUser.role !== 'Viewer', admin: currentUser?.role === 'Administrator' } }

export function Sheet({ title, sub, open, onClose, actions, children, wide, gear }: { /** Opens the settings this window needs, on top of it. */ gear?: { label: string; onClick: () => void };  title: ReactNode; sub?: ReactNode; open: boolean; onClose: () => void; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth={wide ? 'lg' : 'sm'} fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="h6" noWrap>{title}</Typography>{sub && <Typography variant="body2" color="textSecondary">{sub}</Typography>}</Box>
        {gear && <IconBtn label={gear.label} onClick={gear.onClick}><SettingsOutlinedIcon /></IconBtn>}
        <IconBtn label="Close" close onClick={onClose}><CloseRoundedIcon /></IconBtn>
      </DialogTitle>
      <DialogContent dividers><Stack spacing={2}>{children}</Stack></DialogContent>
      {actions && <DialogActions>{actions}</DialogActions>}
    </Dialog>
  )
}

export function DayPicker({ value, onChange, disabled }: { value: number[]; onChange: (d: number[]) => void; disabled?: boolean }) {
  return (
    <ToggleButtonGroup size="small" value={value} disabled={disabled} onChange={(_, v: number[]) => onChange([...v].sort())} aria-label="Days">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => <ToggleButton key={d} value={d} sx={{ px: 1.25 }}>{DAYS[d]}</ToggleButton>)}
    </ToggleButtonGroup>
  )
}

export function PersonField({ label, value, onChange }: { label: string; value: string; onChange: (username: string) => void }) {
  const all = DIRECTORY.filter((u) => u.role !== 'Viewer')
  return <Autocomplete size="small" options={all} value={all.find((u) => u.username === value) ?? null} getOptionLabel={(u) => u.displayName} isOptionEqualToValue={(a, b) => a.id === b.id} onChange={(_, u) => onChange(u?.username ?? '')} renderInput={(p) => <TextField {...p} label={label} />} />
}

export function FloorsField({ p, value, onChange, label, empty }: { p: Project; value: string[]; onChange: (ids: string[]) => void; label: string; empty?: string }) {
  const all = allPlaces(p).map(({ b, l }) => ({ id: l.id, b: b.name, name: l.name }))
  return (
    <Autocomplete multiple size="small" limitTags={3} disableCloseOnSelect options={all} groupBy={p.buildings.length > 1 ? (o) => o.b : undefined} value={all.filter((o) => value.includes(o.id))} getOptionLabel={(o) => o.name} isOptionEqualToValue={(a, b) => a.id === b.id} onChange={(_, v) => onChange(v.map((o) => o.id))}
      renderInput={(q) => <TextField {...q} label={label} placeholder={value.length ? '' : empty} slotProps={{ ...q.slotProps, inputLabel: { ...q.slotProps?.inputLabel, shrink: true } }} />} />
  )
}

/** An empty page says what the page is for and gives one clear button. */
export function EmptyPage({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <Stack spacing={1.5} sx={{ borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'background.paper', boxShadow: (t) => cardShadow(t.palette.mode), alignItems: 'center', textAlign: 'center', py: 7, px: 2, '& > svg': { fontSize: 44, color: 'text.secondary' } }}>
      {icon}
      <Typography variant="h6">{title}</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ maxWidth: 440, pb: action ? 0.5 : 0 }}>{text}</Typography>
      {action}
    </Stack>
  )
}
export const softBox = { borderRadius: `${TOKENS.radius.lg}px`, bgcolor: 'action.hover', p: 1.5 } as const
