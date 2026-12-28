import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import StarRoundedIcon from '@mui/icons-material/StarRounded'
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded'
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import EditRoundedIcon from '@mui/icons-material/EditRounded'
import LinkRoundedIcon from '@mui/icons-material/LinkRounded'
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded'
import PublicRoundedIcon from '@mui/icons-material/PublicRounded'
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded'
import SaveRoundedIcon from '@mui/icons-material/SaveRounded'
import { ReportDialog, reportMenuZ } from './ReportDialog'
import type { ReportView } from './reportData'

export interface ViewSummary {
  filters: number
  sorting: string
  grouping: string
}

/** Create / edit a saved view (name, description, what it captures, default checkbox). */
export function ViewFormDialog({
  open,
  mode,
  initial,
  summary,
  example = 'My open tickets',
  onSubmit,
  onClose,
}: {
  open: boolean
  mode: 'create' | 'edit'
  initial?: { name: string; description: string; isDefault: boolean }
  summary: ViewSummary
  example?: string
  onSubmit: (v: { name: string; description: string; isDefault: boolean }) => Promise<void>
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [seenOpen, setSeenOpen] = useState(false)
  if (open && !seenOpen) {
    setSeenOpen(true)
    setName(initial?.name ?? '')
    setDescription(initial?.description ?? '')
    setIsDefault(initial?.isDefault ?? false)
    setError('')
  } else if (!open && seenOpen) setSeenOpen(false)

  return (
    <ReportDialog
      open={open}
      icon={<SaveRoundedIcon />}
      title={mode === 'create' ? 'Create New Report View' : 'Edit Report View'}
      width={640}
      onClose={onClose}
      footer={
        <>
          <Box sx={{ flex: 1 }} />
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="contained"
            startIcon={<SaveRoundedIcon />}
            disabled={busy || !name.trim()}
            onClick={async () => {
              setBusy(true)
              setError('')
              try {
                await onSubmit({ name: name.trim(), description: description.trim(), isDefault })
                onClose()
              } catch (e) {
                setError(e instanceof Error ? e.message : 'The view could not be saved.')
              } finally {
                setBusy(false)
              }
            }}
          >
            {mode === 'create' ? 'Create report view' : 'Save'}
          </Button>
        </>
      }
    >
      <Stack spacing={2}>
        <TextField
          autoFocus
          size="small"
          required
          label="View Name"
          placeholder={`e.g., ${example}`}
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 50))}
          helperText={`${name.length} / 50`}
        />
        <TextField size="small" label="Description (optional)" multiline minRows={2} value={description} onChange={(e) => setDescription(e.target.value.slice(0, 300))} />
        {mode === 'create' && (
          <Box sx={{ p: 1.5, borderRadius: '12px', border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
            <Typography sx={{ fontSize: 13.5, mb: 0.5 }}>This view will capture:</Typography>
            <Typography component="ul" sx={{ m: 0, pl: 2.5, fontSize: 13 }}>
              <li>
                {summary.filters} filter{summary.filters === 1 ? '' : 's'}
              </li>
              <li>Sorting: {summary.sorting || 'None'}</li>
              <li>Grouping: {summary.grouping || 'None'}</li>
              <li>Column order, width & visibility, list / grid layout</li>
            </Typography>
          </Box>
        )}
        <FormControlLabel control={<Checkbox checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />} label="Set as my default view" />
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </ReportDialog>
  )
}

/** The "Default View ▾" chip with personal views, ★ default, ⋮ actions and "Create New Report View". */
export default function ViewsMenu({
  views,
  me,
  currentId,
  myDefaultId,
  dirty,
  onSelect,
  onStar,
  onCreate,
  onEdit,
  onCopyLink,
  onClone,
  onShare,
  onDelete,
}: {
  views: ReportView[]
  me: string
  currentId: string | null
  myDefaultId: string | null
  dirty: boolean
  onSelect: (v: ReportView) => void
  onStar: (v: ReportView) => void
  onCreate: () => void
  onEdit: (v: ReportView) => void
  /** Left out where a view has no link of its own. */
  onCopyLink?: (v: ReportView) => void
  onClone: (v: ReportView) => void
  /** Left out where views stay personal. */
  onShare?: (v: ReportView) => void
  onDelete: (v: ReportView) => void
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [more, setMore] = useState<{ anchor: HTMLElement; view: ReportView } | null>(null)
  const current = views.find((v) => v.id === currentId)
  const mine = views.filter((v) => v.owner === me)
  const shared = views.filter((v) => v.owner !== me && v.sharedDefault)
  const ownCount = mine.length

  const row = (v: ReportView) => (
    <MenuItem
      key={v.id}
      selected={v.id === currentId}
      onClick={() => {
        setAnchor(null)
        onSelect(v)
      }}
      sx={{ borderRadius: '10px', mx: 0.75, gap: 1 }}
    >
      <Box sx={{ width: 18, display: 'flex', color: 'primary.main' }}>{v.id === currentId && <CheckRoundedIcon fontSize="small" />}</Box>
      <ListItemText
        primary={v.name}
        secondary={v.sharedDefault ? 'Default for all users' : v.description || undefined}
        slotProps={{ primary: { sx: { fontSize: 14, fontWeight: v.id === currentId ? 600 : 400 } }, secondary: { sx: { fontSize: 11.5 } } }}
      />
      <Tooltip title={v.id === myDefaultId ? 'My default view' : 'Make this my default view'}>
        <IconButton
          size="small"
          onClick={(e) => {
            e.stopPropagation()
            onStar(v)
          }}
          aria-label="Make default view"
        >
          {v.id === myDefaultId ? <StarRoundedIcon fontSize="small" color="warning" /> : <StarBorderRoundedIcon fontSize="small" />}
        </IconButton>
      </Tooltip>
      <IconButton
        size="small"
        onClick={(e) => {
          e.stopPropagation()
          setMore({ anchor: e.currentTarget, view: v })
        }}
        aria-label={`More actions for ${v.name}`}
      >
        <MoreVertRoundedIcon fontSize="small" />
      </IconButton>
    </MenuItem>
  )

  const mv = more?.view
  const isMine = mv?.owner === me
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        endIcon={<KeyboardArrowDownRoundedIcon />}
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-label={`View: ${current?.name ?? 'Default View'}`}
        sx={{
          height: 32,
          borderRadius: '999px',
          textTransform: 'none',
          fontWeight: 600,
          maxWidth: 220,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          ...(dirty ? { borderColor: 'warning.main', color: 'warning.main', bgcolor: 'rgba(237,108,2,0.08)' } : {}),
        }}
      >
        {current?.name ?? 'Default View'}
        {dirty ? ' *' : ''}
      </Button>
      <Menu
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        sx={{ zIndex: reportMenuZ }}
        slotProps={{ paper: { sx: { width: 330, borderRadius: '16px', py: 0.5 } } }}
      >
        <Typography sx={{ px: 2, py: 1, fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'text.secondary' }}>PERSONAL VIEWS</Typography>
        {mine.map(row)}
        {shared.length > 0 && <Typography sx={{ px: 2, pt: 1.5, pb: 0.5, fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: 'text.secondary' }}>SHARED</Typography>}
        {shared.map(row)}
        <Divider sx={{ my: 0.5 }} />
        <MenuItem
          onClick={() => {
            setAnchor(null)
            onCreate()
          }}
          sx={{ color: 'primary.main', mx: 0.75, borderRadius: '10px' }}
        >
          <ListItemIcon sx={{ color: 'inherit' }}>
            <AddRoundedIcon fontSize="small" />
          </ListItemIcon>
          Create New Report View
        </MenuItem>
      </Menu>
      <Menu open={Boolean(more)} anchorEl={more?.anchor} onClose={() => setMore(null)} sx={{ zIndex: (t) => reportMenuZ(t) + 1 }} slotProps={{ paper: { sx: { minWidth: 230, borderRadius: '14px' } } }}>
        {[
          isMine && { key: 'edit', icon: <EditRoundedIcon fontSize="small" />, label: 'Edit', run: onEdit },
          onCopyLink && { key: 'link', icon: <LinkRoundedIcon fontSize="small" />, label: 'Copy Link', run: onCopyLink },
          { key: 'clone', icon: <ContentCopyRoundedIcon fontSize="small" />, label: 'Clone', run: onClone },
          isMine && onShare && {
            key: 'share',
            icon: <PublicRoundedIcon fontSize="small" />,
            label: mv?.sharedDefault ? 'Remove as Default for All Users' : 'Set as Default for All Users',
            run: onShare,
          },
        ]
          .filter((x): x is { key: string; icon: React.ReactElement; label: string; run: (v: ReportView) => void } => Boolean(x))
          .map((item) => (
            <MenuItem
              key={item.key}
              onClick={() => {
                const v = more!.view
                setMore(null)
                setAnchor(null)
                item.run(v)
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              {item.label}
            </MenuItem>
          ))}
        {isMine && <Divider />}
        {isMine && (
          <MenuItem
            disabled={ownCount <= 1}
            onClick={() => {
              const v = more!.view
              setMore(null)
              setAnchor(null)
              onDelete(v)
            }}
            sx={{ color: 'error.main' }}
          >
            <ListItemIcon sx={{ color: 'inherit' }}>
              <DeleteOutlineRoundedIcon fontSize="small" />
            </ListItemIcon>
            Delete
          </MenuItem>
        )}
      </Menu>
    </>
  )
}
