import { useMemo, useState } from 'react'
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material'
import IosShareRoundedIcon from '@mui/icons-material/IosShareRounded'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import ListAltRoundedIcon from '@mui/icons-material/ListAltRounded'
import ViewColumnRoundedIcon from '@mui/icons-material/ViewColumnRounded'
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded'
import { ReportDialog, reportMenuZ } from './ReportDialog'
import { FORMAT_LABEL, downloadTable, estimateSize, type ExportFormat, type ExportTable } from './exportFile'

const menuProps = { MenuProps: { sx: { zIndex: reportMenuZ } } }

export default function ExportDialog({
  open,
  views,
  currentViewId,
  buildTable,
  what = 'Tickets',
  onExported,
  onClose,
}: {
  open: boolean
  views: Array<{ id: string; name: string }>
  currentViewId: string
  /** The rows and visible columns a view produces right now ('current' = what is on screen). */
  buildTable: (viewId: string) => ExportTable
  /** What a row is, for the texts. */
  what?: string
  onExported: (format: ExportFormat, table: ExportTable) => void
  onClose: () => void
}) {
  const [format, setFormat] = useState<ExportFormat>('xlsx')
  const [viewId, setViewId] = useState('current')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const table = useMemo(() => (open ? buildTable(viewId) : null), [open, buildTable, viewId])

  const summary = table
    ? [
        { icon: <DescriptionOutlinedIcon fontSize="small" />, label: 'Format', value: FORMAT_LABEL[format] },
        { icon: <ListAltRoundedIcon fontSize="small" />, label: `${what} to Export`, value: table.rows.length.toLocaleString() },
        { icon: <ViewColumnRoundedIcon fontSize="small" />, label: 'Columns to Export', value: String(table.headers.length) },
        { icon: <DescriptionOutlinedIcon fontSize="small" />, label: 'Estimated File Size', value: estimateSize(table, format) },
      ]
    : []

  return (
    <ReportDialog
      open={open}
      icon={<IosShareRoundedIcon />}
      title="Export Report"
      info={`Exports the ${what.toLowerCase()} and visible columns of the chosen view, with its filters and sorting.`}
      width={720}
      onClose={onClose}
      footer={
        <>
          <Box sx={{ flex: 1 }} />
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="contained"
            startIcon={<DownloadRoundedIcon />}
            disabled={busy || !table || table.rows.length === 0}
            onClick={async () => {
              if (!table) return
              setBusy(true)
              setError('')
              try {
                await downloadTable(table, format)
                onExported(format, table)
                onClose()
              } catch (e) {
                setError(e instanceof Error ? e.message : 'The file could not be created.')
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Preparing…' : `Download ${format === 'xlsx' ? 'Excel' : format.toUpperCase()}`}
          </Button>
        </>
      }
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        <TextField select fullWidth size="small" label="Choose File Format" value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)} slotProps={{ select: menuProps }}>
          {(Object.keys(FORMAT_LABEL) as ExportFormat[]).map((f) => (
            <MenuItem key={f} value={f}>
              {FORMAT_LABEL[f]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          fullWidth
          size="small"
          label="Report View"
          value={viewId}
          onChange={(e) => setViewId(e.target.value)}
          slotProps={{ select: menuProps, input: { startAdornment: <VisibilityRoundedIcon fontSize="small" sx={{ mr: 1, color: 'primary.main' }} /> } }}
        >
          <MenuItem value="current">Current view (as shown)</MenuItem>
          {views.map((v) => (
            <MenuItem key={v.id} value={v.id}>
              {v.name}
              {v.id === currentViewId ? ' (saved)' : ''}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '14px', overflow: 'hidden' }}>
        <Typography sx={{ px: 2, py: 1.25, fontWeight: 600, fontSize: 13.5, bgcolor: 'action.hover' }}>Export Summary</Typography>
        {summary.map((s) => (
          <Stack key={s.label} direction="row" spacing={1.5} sx={{ alignItems: 'center', px: 2, py: 1.25, borderTop: 1, borderColor: 'divider' }}>
            <Box sx={{ color: 'primary.main', display: 'flex' }}>{s.icon}</Box>
            <Typography sx={{ flex: 1, fontSize: 13.5 }}>{s.label}</Typography>
            <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>{s.value}</Typography>
          </Stack>
        ))}
      </Box>
      {table && table.rows.length === 0 && (
        <Alert severity="info" sx={{ mt: 1.5 }}>
          This view has no tickets to export.
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}
    </ReportDialog>
  )
}
