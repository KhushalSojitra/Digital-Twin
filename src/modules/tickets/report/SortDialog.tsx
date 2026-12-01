import { useState } from 'react'
import { Box, Button, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material'
import SwapVertRoundedIcon from '@mui/icons-material/SwapVertRounded'
import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { ReportDialog, UnsavedGuard, reportMenuZ, useDraft } from './ReportDialog'
import type { SortLevel } from './reportEngine'
import type { ReportColumnMeta } from './reportTypes'

export const MAX_SORT_LEVELS = 5
const menuProps = { MenuProps: { sx: { zIndex: reportMenuZ } } }

export default function SortDialog({
  open,
  columns,
  value,
  onSave,
  onClose,
}: {
  open: boolean
  columns: ReportColumnMeta[]
  value: SortLevel[]
  onSave: (next: SortLevel[]) => void
  onClose: () => void
}) {
  const { draft, setDraft, requestClose, guard } = useDraft(open, value, onSave)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const used = new Set(draft.map((l) => l.col))
  const available = columns.filter((c) => !used.has(c.id))
  const label = (id: string) => columns.find((c) => c.id === id)?.label ?? id

  const move = (from: number, to: number) =>
    setDraft((list) => {
      const next = [...list]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })

  return (
    <>
      <ReportDialog
        open={open}
        icon={<SwapVertRoundedIcon />}
        title="Sort columns"
        info="Rows are sorted by the first level, then by the next level where values tie."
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
        <Typography sx={{ fontSize: 13, fontWeight: 500, mb: 1 }}>Add Sort Level</Typography>
        <TextField
          select
          fullWidth
          size="small"
          value=""
          helperText={draft.length >= MAX_SORT_LEVELS ? `Up to ${MAX_SORT_LEVELS} levels` : undefined}
          disabled={draft.length >= MAX_SORT_LEVELS || available.length === 0}
          onChange={(e) => setDraft((list) => [...list, { col: e.target.value, dir: 'asc' }])}
          slotProps={{ select: { ...menuProps, displayEmpty: true, renderValue: () => 'Select column…' } }}
        >
          {available.map((c) => (
            <MenuItem key={c.id} value={c.id}>
              {c.label}
            </MenuItem>
          ))}
        </TextField>

        {draft.length > 0 && (
          <>
            <Stack direction="row" sx={{ alignItems: 'center', mt: 2.5, mb: 1 }}>
              <Typography sx={{ fontSize: 13, fontWeight: 500, flex: 1 }}>
                Sorted Sequence ({draft.length}/{MAX_SORT_LEVELS})
              </Typography>
              <Button size="small" color="error" onClick={() => setDraft([])}>
                Clear all
              </Button>
            </Stack>
            <Stack spacing={1}>
              {draft.map((level, i) => (
                <Stack
                  key={level.col}
                  direction="row"
                  spacing={1}
                  draggable
                  onDragStart={() => setDragFrom(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragFrom !== null && dragFrom !== i) move(dragFrom, i)
                    setDragFrom(null)
                  }}
                  sx={{ alignItems: 'center', p: 1, border: 1, borderColor: 'divider', borderRadius: '12px', bgcolor: 'background.paper' }}
                >
                  <Box sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: 'primary.main', color: 'primary.contrastText', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                    {i + 1}
                  </Box>
                  <DragIndicatorRoundedIcon sx={{ color: 'text.secondary', cursor: 'grab' }} fontSize="small" aria-label="Drag to reorder" />
                  <Typography sx={{ fontSize: 13.5, minWidth: 120 }}>{label(level.col)}</Typography>
                  <TextField
                    select
                    size="small"
                    value={level.dir}
                    onChange={(e) => setDraft((list) => list.map((l, j) => (j === i ? { ...l, dir: e.target.value as 'asc' | 'desc' } : l)))}
                    slotProps={{ select: menuProps }}
                    sx={{ flex: 1 }}
                  >
                    <MenuItem value="asc">Ascending</MenuItem>
                    <MenuItem value="desc">Descending</MenuItem>
                  </TextField>
                  <IconButton size="small" aria-label={`Remove ${label(level.col)}`} onClick={() => setDraft((list) => list.filter((_, j) => j !== i))}>
                    <CloseRoundedIcon fontSize="small" />
                  </IconButton>
                </Stack>
              ))}
            </Stack>
          </>
        )}
      </ReportDialog>
      <UnsavedGuard what="sorting" {...guard(onClose)} />
    </>
  )
}
