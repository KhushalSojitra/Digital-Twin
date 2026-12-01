import { useState } from 'react'
import { Box, Button, Chip, IconButton, Stack, Tab, Tabs, TextField, Tooltip, Typography } from '@mui/material'
import ViewQuiltRoundedIcon from '@mui/icons-material/ViewQuiltRounded'
import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded'
import ViewColumnRoundedIcon from '@mui/icons-material/ViewColumnRounded'
import { ReportDialog, UnsavedGuard, useDraft } from './ReportDialog'
import type { ColumnState } from './reportEngine'
import { MAX_COL_WIDTH, MIN_COL_WIDTH, type ReportColumnMeta } from './reportTypes'

const PER_PAGE = 7
const TYPE_LABEL = { text: 'TEXT', number: 'NUMBER', date: 'DATE', boolean: 'YES / NO' } as const

export default function ColumnsDialog({
  open,
  columns,
  value,
  onSave,
  onClose,
}: {
  open: boolean
  columns: ReportColumnMeta[]
  value: ColumnState[]
  onSave: (next: ColumnState[]) => void
  onClose: () => void
}) {
  const { draft, setDraft, requestClose, guard } = useDraft(open, value, onSave)
  const [tab, setTab] = useState<'all' | 'visible' | 'hidden'>('all')
  const [page, setPage] = useState(0)
  const [dragFrom, setDragFrom] = useState<string | null>(null)
  const meta = (id: string) => columns.find((c) => c.id === id)
  const list = draft.filter((c) => (tab === 'all' ? true : tab === 'visible' ? c.visible : !c.visible))
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE))
  const current = Math.min(page, pages - 1)
  const shown = list.slice(current * PER_PAGE, current * PER_PAGE + PER_PAGE)
  const set = (id: string, patch: Partial<ColumnState>) => setDraft((cols) => cols.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  const moveTo = (from: string, to: string) =>
    setDraft((cols) => {
      const next = [...cols]
      const a = next.findIndex((c) => c.id === from)
      const b = next.findIndex((c) => c.id === to)
      const [item] = next.splice(a, 1)
      next.splice(b, 0, item)
      return next
    })

  return (
    <>
      <ReportDialog
        open={open}
        icon={<ViewQuiltRoundedIcon />}
        title="Manage columns"
        info="Drag to reorder, set a width, or show and hide columns. Column headers can also be dragged and resized in the table."
        width={760}
        height={620}
        onClose={() => requestClose(onClose)}
        footer={
          <>
            <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
              Page {current + 1} of {pages}
            </Typography>
            <Button variant="outlined" size="small" disabled={current === 0} onClick={() => setPage(current - 1)}>
              Prev
            </Button>
            <Button variant="outlined" size="small" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
              Next
            </Button>
            <Box sx={{ width: 16 }} />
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
        <Tabs
          value={tab}
          onChange={(_, v) => {
            setTab(v)
            setPage(0)
          }}
          variant="fullWidth"
          sx={{ mb: 1.5, '& .MuiTab-root': { textTransform: 'none', minHeight: 40 } }}
        >
          <Tab value="all" icon={<ViewColumnRoundedIcon fontSize="small" />} iconPosition="start" label={`All (${draft.length})`} />
          <Tab value="visible" icon={<VisibilityRoundedIcon fontSize="small" />} iconPosition="start" label={`Visible (${draft.filter((c) => c.visible).length})`} />
          <Tab value="hidden" icon={<VisibilityOffRoundedIcon fontSize="small" />} iconPosition="start" label={`Hidden (${draft.filter((c) => !c.visible).length})`} />
        </Tabs>
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '14px', overflow: 'hidden' }}>
          <Stack direction="row" sx={{ px: 1.5, py: 1, bgcolor: 'action.hover', fontSize: 12.5, fontWeight: 600, color: 'text.secondary' }}>
            <Box sx={{ flex: 2 }}>Column Name</Box>
            <Box sx={{ flex: 1 }}>Type</Box>
            <Box sx={{ flex: 1.2 }}>Width</Box>
            <Box sx={{ flex: 1 }}>Visibility</Box>
          </Stack>
          {shown.map((c) => {
            const m = meta(c.id)
            return (
              <Stack
                key={c.id}
                direction="row"
                draggable
                onDragStart={() => setDragFrom(c.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragFrom && dragFrom !== c.id) moveTo(dragFrom, c.id)
                  setDragFrom(null)
                }}
                sx={{ alignItems: 'center', px: 1.5, py: 0.75, borderTop: 1, borderColor: 'divider' }}
              >
                <Stack direction="row" spacing={1} sx={{ flex: 2, alignItems: 'center' }}>
                  <DragIndicatorRoundedIcon fontSize="small" sx={{ color: 'text.secondary', cursor: 'grab' }} />
                  <Typography sx={{ fontSize: 13.5 }}>{m?.label ?? c.id}</Typography>
                </Stack>
                <Box sx={{ flex: 1 }}>
                  <Chip size="small" label={TYPE_LABEL[m?.type ?? 'text']} sx={{ fontSize: 10.5, fontWeight: 700, borderRadius: '6px' }} />
                </Box>
                <Stack direction="row" spacing={0.75} sx={{ flex: 1.2, alignItems: 'center' }}>
                  <TextField
                    size="small"
                    type="number"
                    value={c.width}
                    onChange={(e) => set(c.id, { width: Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, Number(e.target.value) || MIN_COL_WIDTH)) })}
                    slotProps={{ htmlInput: { min: MIN_COL_WIDTH, max: MAX_COL_WIDTH, step: 10, 'aria-label': `${m?.label} width` } }}
                    sx={{ width: 90 }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    px
                  </Typography>
                </Stack>
                <Box sx={{ flex: 1 }}>
                  <Tooltip title={m?.locked ? 'Always shown' : c.visible ? 'Hide' : 'Show'}>
                    <span>
                      <IconButton size="small" disabled={m?.locked} onClick={() => set(c.id, { visible: !c.visible })} aria-label={c.visible ? `Hide ${m?.label}` : `Show ${m?.label}`}>
                        {c.visible ? <VisibilityRoundedIcon fontSize="small" color="primary" /> : <VisibilityOffRoundedIcon fontSize="small" />}
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Chip size="small" label={c.visible ? 'Visible' : 'Hidden'} color={c.visible ? 'primary' : 'default'} variant="outlined" sx={{ ml: 0.5, fontSize: 11 }} />
                </Box>
              </Stack>
            )
          })}
          {shown.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center', borderTop: 1, borderColor: 'divider' }}>
              No columns here.
            </Typography>
          )}
        </Box>
      </ReportDialog>
      <UnsavedGuard what="column" {...guard(onClose)} />
    </>
  )
}
