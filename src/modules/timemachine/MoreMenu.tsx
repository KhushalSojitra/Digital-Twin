import { useState, type ReactNode } from 'react'
import { IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from '@mui/material'
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded'
import { TOKENS, readable } from '../../theme/graphite'
import { IconBtn } from './tmWizard'

export interface MoreItem { label: string; icon: ReactNode; onClick: (el: HTMLElement) => void; danger?: boolean }
/** Everything that changes a thing sits behind one ⋮ button; what people open every day stays outside it. */
export function MoreMenu({ label, items, onDark }: { label: string; items: MoreItem[]; onDark?: boolean }) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  return (
    <>
      {onDark
        ? <Tooltip title={label}><IconButton aria-label={label} onClick={(e) => setEl(e.currentTarget)} sx={{ bgcolor: TOKENS.overlay.bg, color: '#FFFFFF', '&:hover': { bgcolor: TOKENS.overlay.bgHover } }}><MoreVertRoundedIcon /></IconButton></Tooltip>
        : <IconBtn label={label} onClick={(e) => setEl(e.currentTarget)}><MoreVertRoundedIcon /></IconBtn>}
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)}>
        {items.map((x) => (
          <MenuItem key={x.label} onClick={() => { const at = el!; setEl(null); x.onClick(at) }} sx={{ color: (t) => (x.danger ? readable(TOKENS.status.danger, t.palette.mode) : undefined), '& .MuiListItemIcon-root': { color: 'inherit' } }}>
            <ListItemIcon>{x.icon}</ListItemIcon><ListItemText>{x.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
