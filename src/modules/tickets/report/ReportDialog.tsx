import { useState, type ReactNode } from 'react'
import { Box, Dialog, IconButton, Stack, Tooltip, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import { closeButtonSx, dialogIconSx } from '../../../components/ui/figma'

/** Layer above the Ticket Management popup. */
export const reportLayerZ = (t: { zIndex: { modal: number } }) => t.zIndex.modal + 8
export const reportMenuZ = (t: { zIndex: { modal: number } }) => t.zIndex.modal + 12

/**
 * Dialog shell shared by every Report panel: icon tile, title, info hint, optional settings (developer
 * configuration — shown, intentionally inert for now) and the round close button.
 */
export function ReportDialog({
  open,
  icon,
  title,
  subtitle,
  info,
  settings,
  headerExtra,
  width = 720,
  height,
  onClose,
  footer,
  children,
}: {
  open: boolean
  icon: ReactNode
  title: string
  subtitle?: string
  info?: string
  settings?: boolean
  headerExtra?: ReactNode
  width?: number
  height?: number | string
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      sx={{ zIndex: reportLayerZ }}
      slotProps={{
        paper: {
          sx: {
            width: `min(${width}px, calc(100vw - 24px))`,
            height: height ?? 'auto',
            maxHeight: 'min(760px, 92dvh)',
            borderRadius: '22px',
            display: 'flex',
            flexDirection: 'column',
          },
        },
      }}
    >
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider' }}>
        <Box aria-hidden sx={(t) => ({ ...dialogIconSx(t), width: 36, height: 36 })}>
          {icon}
        </Box>
        <Typography component="h2" sx={{ fontSize: 20, fontWeight: 500 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: 12.5, mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
        {info && (
          <Tooltip title={info}>
            <InfoOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} aria-label={info} />
          </Tooltip>
        )}
        <Box sx={{ flex: 1 }} />
        {headerExtra}
        {settings && (
          <Tooltip title="Developer configuration">
            <IconButton size="small" aria-label="Developer configuration">
              <SettingsRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <IconButton onClick={onClose} aria-label="Close" sx={(t) => closeButtonSx(t)}>
          <CloseRoundedIcon />
        </IconButton>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', px: 2.5, py: 2 }}>{children}</Box>
      {footer && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2.5, py: 1.5, borderTop: 1, borderColor: 'divider' }}>
          {footer}
        </Stack>
      )}
    </Dialog>
  )
}

/** "Unsaved changes" prompt: Back (keep editing), Discard, Save. */
export function UnsavedGuard({ open, what, onBack, onDiscard, onSave }: { open: boolean; what: string; onBack: () => void; onDiscard: () => void; onSave: () => void }) {
  return (
    <Dialog open={open} onClose={onBack} sx={{ zIndex: reportMenuZ }} slotProps={{ paper: { sx: { borderRadius: '18px', p: 2.5, width: 340 } } }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
        <Box aria-hidden sx={(t) => ({ ...dialogIconSx(t), borderRadius: '50%' })}>
          <WarningAmberRoundedIcon />
        </Box>
        <Typography sx={{ fontSize: 18, fontWeight: 500 }}>Unsaved changes</Typography>
      </Stack>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Save your {what} changes before closing?
      </Typography>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Tooltip title="Back">
          <IconButton onClick={onBack} aria-label="Back to editing" sx={{ border: 1, borderColor: 'divider' }}>
            <ArrowBackRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Discard">
          <IconButton onClick={onDiscard} aria-label="Discard changes" sx={{ border: 1, borderColor: 'divider', color: 'error.main' }}>
            <DeleteOutlineRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Save">
          <IconButton onClick={onSave} aria-label="Save changes" sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', '&:hover': { bgcolor: 'primary.dark' } }}>
            <CheckRoundedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
    </Dialog>
  )
}

/**
 * Draft-editing helper for Sort / Filter / Group dialogs: edits stay in a draft until saved; closing with
 * changes asks first.
 */
export function useDraft<T>(open: boolean, value: T, onSave: (next: T) => void) {
  const [draft, setDraft] = useState<T>(value)
  const [openedWith, setOpenedWith] = useState<T>(value)
  const [asking, setAsking] = useState(false)
  const [wasOpen, setWasOpen] = useState(false)
  if (open && !wasOpen) {
    setWasOpen(true)
    setDraft(value)
    setOpenedWith(value)
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(openedWith)
  return {
    draft,
    setDraft,
    dirty,
    asking,
    requestClose: (close: () => void) => (dirty ? setAsking(true) : close()),
    guard: (close: () => void) => ({
      open: asking,
      onBack: () => setAsking(false),
      onDiscard: () => {
        setAsking(false)
        close()
      },
      onSave: () => {
        setAsking(false)
        onSave(draft)
        close()
      },
    }),
  }
}
