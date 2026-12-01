import { useState } from 'react'
import { Box, Button, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material'
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded'
import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded'
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded'
import EditRoundedIcon from '@mui/icons-material/EditRounded'
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded'
import { ReportDialog, UnsavedGuard, reportMenuZ, useDraft } from './ReportDialog'
import type { ReportColumnMeta } from './reportTypes'

export const MAX_GROUP_LEVELS = 3
const menuProps = { MenuProps: { sx: { zIndex: reportMenuZ } } }
const TYPE_LABEL = { text: 'TEXT', number: 'NUMBER', date: 'DATE', boolean: 'YES / NO' } as const

export default function GroupDialog({
  open,
  columns,
  value,
  onSave,
  onClose,
}: {
  open: boolean
  columns: ReportColumnMeta[]
  value: string[]
  onSave: (next: string[]) => void
  onClose: () => void
}) {
  const { draft, setDraft, requestClose, guard } = useDraft(open, value, onSave)
  const [editing, setEditing] = useState<{ index: number; col: string } | null>(null)
  const col = (id: string) => columns.find((c) => c.id === id)
  const available = columns.filter((c) => !draft.includes(c.id))
  const swap = (i: number, j: number) =>
    setDraft((list) => {
      const next = [...list]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })

  return (
    <>
      <ReportDialog
        open={open}
        icon={<AccountTreeRoundedIcon />}
        title="Group configuration"
        info="Rows are grouped by the first level, then nested by the next levels. Groups can be expanded or collapsed."
        settings
        height={560}
        onClose={() => requestClose(onClose)}
        footer={
          <>
            <Box sx={{ flex: 1 }} />
            <Button onClick={onClose}>Cancel</Button>
            <Button
              variant="contained"
              onClick={() => {
                onSave(draft)
                onClose()
              }}
            >
              Apply
            </Button>
          </>
        }
      >
        {editing ? (
          <Box sx={{ p: 2, borderRadius: '12px', border: 1, borderColor: 'warning.main', bgcolor: 'action.hover' }}>
            <Typography sx={{ fontSize: 13.5, mb: 1.5 }}>Edit Group Level {editing.index + 1}</Typography>
            <TextField select size="small" value={editing.col} onChange={(e) => setEditing({ ...editing, col: e.target.value })} slotProps={{ select: menuProps }} sx={{ minWidth: 220 }}>
              {columns
                .filter((c) => c.id === editing.col || !draft.includes(c.id))
                .map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.label} ({TYPE_LABEL[c.type]})
                  </MenuItem>
                ))}
            </TextField>
            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
              <Button
                variant="contained"
                color="warning"
                onClick={() => {
                  setDraft((list) => list.map((c, i) => (i === editing.index ? editing.col : c)))
                  setEditing(null)
                }}
              >
                Save
              </Button>
              <Button variant="outlined" color="inherit" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </Stack>
          </Box>
        ) : (
          <>
            <Typography sx={{ fontSize: 13, fontWeight: 500, mb: 1 }}>Add Group Level</Typography>
            <TextField
              select
              fullWidth
              size="small"
              value=""
              helperText={draft.length >= MAX_GROUP_LEVELS ? `Up to ${MAX_GROUP_LEVELS} levels` : undefined}
              disabled={draft.length >= MAX_GROUP_LEVELS}
              onChange={(e) => setDraft((list) => [...list, e.target.value])}
              slotProps={{ select: { ...menuProps, displayEmpty: true, renderValue: () => 'Select a column…' } }}
            >
              {available.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.label} ({TYPE_LABEL[c.type]})
                </MenuItem>
              ))}
            </TextField>
            {draft.length > 0 && (
              <>
                <Stack direction="row" sx={{ alignItems: 'center', mt: 2.5, mb: 1 }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 500, flex: 1 }}>Active Group Levels</Typography>
                  <Button size="small" color="error" onClick={() => setDraft([])}>
                    Clear all
                  </Button>
                </Stack>
                <Stack spacing={1}>
                  {draft.map((id, i) => (
                    <Stack key={id} direction="row" spacing={1.25} sx={{ alignItems: 'center', p: 1.25, border: 1, borderColor: 'divider', borderRadius: '12px', bgcolor: 'background.paper', ml: i * 2 }}>
                      <Box sx={{ px: 1, py: 0.25, borderRadius: '999px', bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 12, fontWeight: 700 }}>L{i + 1}</Box>
                      <Box sx={{ flex: 1 }}>
                        <Typography sx={{ fontSize: 13.5 }}>{col(id)?.label ?? id}</Typography>
                        <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>{TYPE_LABEL[col(id)?.type ?? 'text']}</Typography>
                      </Box>
                      <IconButton size="small" disabled={i === 0} aria-label="Move up" onClick={() => swap(i, i - 1)}>
                        <KeyboardArrowUpRoundedIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" disabled={i === draft.length - 1} aria-label="Move down" onClick={() => swap(i, i + 1)}>
                        <KeyboardArrowDownRoundedIcon fontSize="small" />
                      </IconButton>
                      <Tooltip title="Edit">
                        <IconButton size="small" aria-label="Edit level" onClick={() => setEditing({ index: i, col: id })}>
                          <EditRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" aria-label="Delete level" onClick={() => setDraft((list) => list.filter((_, j) => j !== i))}>
                          <DeleteRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  ))}
                </Stack>
              </>
            )}
          </>
        )}
      </ReportDialog>
      <UnsavedGuard what="grouping" {...guard(onClose)} />
    </>
  )
}
