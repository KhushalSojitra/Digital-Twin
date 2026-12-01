import { useEffect, useMemo, useState } from 'react'
import { Avatar, Box, Button, CircularProgress, IconButton, Stack, Switch, Tab, Tabs, Tooltip, Typography } from '@mui/material'
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded'
import SortRoundedIcon from '@mui/icons-material/SortRounded'
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded'
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded'
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded'
import FullscreenExitRoundedIcon from '@mui/icons-material/FullscreenExitRounded'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import { ReportDialog } from './ReportDialog'
import { AUDIT_CATEGORY_LABEL, AUDIT_EVENTS, fetchAudit, type AuditCategory, type AuditEntry } from './reportData'

const PER_PAGE = 12

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} minute${s < 120 ? '' : 's'} ago`
  if (s < 86400) return `${Math.floor(s / 3600)} hour${s < 7200 ? '' : 's'} ago`
  return new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function Entry({ e, me }: { e: AuditEntry; me: string }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', p: 1.25, borderRadius: '12px', '&:hover': { bgcolor: 'action.hover' } }}>
      <Avatar variant="rounded" sx={{ width: 32, height: 32, fontSize: 13, fontWeight: 700, bgcolor: 'action.selected', color: 'text.primary' }}>
        {AUDIT_CATEGORY_LABEL[e.category][0]}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 13.5, fontWeight: 600 }} noWrap>
          {e.action}
          {e.detail ? ` — ${e.detail}` : ''}
        </Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{me}</Typography>
      </Box>
      <Typography sx={{ fontSize: 12, color: 'text.secondary', flexShrink: 0 }}>{ago(e.at)}</Typography>
    </Stack>
  )
}

export default function AuditDialog({
  open,
  me,
  settings,
  onSettings,
  onClose,
}: {
  open: boolean
  me: string
  settings: Record<string, boolean>
  onSettings: (next: Record<string, boolean>) => void
  onClose: () => void
}) {
  const [items, setItems] = useState<AuditEntry[] | null>(null)
  const [error, setError] = useState('')
  const [newestFirst, setNewestFirst] = useState(true)
  const [grouped, setGrouped] = useState(false)
  const [full, setFull] = useState(false)
  const [mode, setMode] = useState<'list' | 'settings'>('list')
  const [settingsTab, setSettingsTab] = useState<AuditCategory>('filters')
  const [page, setPage] = useState(0)

  useEffect(() => {
    if (!open) return
    setMode('list')
    setPage(0)
    setItems(null)
    fetchAudit()
      .then(setItems)
      .catch((e) => setError(e instanceof Error ? e.message : 'Audit history could not be loaded.'))
  }, [open])

  const ordered = useMemo(() => (items ? (newestFirst ? items : [...items].reverse()) : []), [items, newestFirst])
  const pages = Math.max(1, Math.ceil(ordered.length / PER_PAGE))
  const current = Math.min(page, pages - 1)
  const shown = ordered.slice(current * PER_PAGE, current * PER_PAGE + PER_PAGE)
  const groups = (Object.keys(AUDIT_CATEGORY_LABEL) as AuditCategory[]).map((c) => ({ c, list: shown.filter((e) => e.category === c) })).filter((g) => g.list.length > 0)

  const iconSx = (on: boolean) => ({ bgcolor: on ? 'action.selected' : undefined })

  return (
    <ReportDialog
      open={open}
      icon={<HistoryRoundedIcon />}
      title="Audit History"
      subtitle={mode === 'list' && items ? `${items.length} event${items.length === 1 ? '' : 's'} recorded` : undefined}
      info="Changes you made to Ticket Management views: filters, sorting, grouping, columns, views, exports and scheduled reports."
      width={full ? 1200 : 760}
      height={full ? '92dvh' : 620}
      onClose={onClose}
      headerExtra={
        <>
          {mode === 'list' && (
            <>
              <Tooltip title={newestFirst ? 'Newest first' : 'Oldest first'}>
                <IconButton size="small" onClick={() => setNewestFirst((v) => !v)} sx={iconSx(!newestFirst)} aria-label="Change order">
                  <SortRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Group by category">
                <IconButton size="small" onClick={() => setGrouped((v) => !v)} sx={iconSx(grouped)} aria-label="Group by category">
                  <AccountTreeRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </>
          )}
          <Tooltip title="Settings">
            <IconButton size="small" onClick={() => setMode((m) => (m === 'list' ? 'settings' : 'list'))} sx={iconSx(mode === 'settings')} aria-label="Audit settings">
              <SettingsRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={full ? 'Exit full screen' : 'Full screen'}>
            <IconButton size="small" onClick={() => setFull((v) => !v)} aria-label="Full screen">
              {full ? <FullscreenExitRoundedIcon fontSize="small" /> : <FullscreenRoundedIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </>
      }
      footer={
        mode === 'list' ? (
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
          </>
        ) : undefined
      }
    >
      {mode === 'settings' ? (
        <>
          <Button size="small" startIcon={<ChevronLeftRoundedIcon />} onClick={() => setMode('list')} sx={{ mb: 1 }}>
            Audit History › Settings
          </Button>
          <Tabs value={settingsTab} onChange={(_, v) => setSettingsTab(v)} variant="scrollable" sx={{ mb: 1.5, '& .MuiTab-root': { textTransform: 'none' } }}>
            {(Object.keys(AUDIT_EVENTS) as AuditCategory[]).map((c) => {
              const on = AUDIT_EVENTS[c].filter((a) => settings[a] !== false).length
              return <Tab key={c} value={c} label={`${AUDIT_CATEGORY_LABEL[c]} (${on}/${AUDIT_EVENTS[c].length})`} />
            })}
          </Tabs>
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '14px', overflow: 'hidden' }}>
            {AUDIT_EVENTS[settingsTab].map((action, i) => (
              <Stack key={action} direction="row" sx={{ alignItems: 'center', px: 2, py: 0.75, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
                <Typography sx={{ flex: 1, fontSize: 13.5, fontWeight: 500 }}>{action}</Typography>
                <Switch checked={settings[action] !== false} onChange={(e) => onSettings({ ...settings, [action]: e.target.checked })} slotProps={{ input: { 'aria-label': `Record ${action}` } }} />
              </Stack>
            ))}
          </Box>
        </>
      ) : error ? (
        <Typography color="error">{error}</Typography>
      ) : !items ? (
        <Stack sx={{ alignItems: 'center', py: 6 }}>
          <CircularProgress size={22} />
        </Stack>
      ) : items.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
          Nothing recorded yet.
        </Typography>
      ) : grouped ? (
        groups.map((g) => (
          <Box key={g.c} sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: 'text.secondary', mb: 0.5 }}>
              ● {AUDIT_CATEGORY_LABEL[g.c]} ({g.list.length})
            </Typography>
            {g.list.map((e) => (
              <Entry key={e.id} e={e} me={me} />
            ))}
          </Box>
        ))
      ) : (
        shown.map((e) => <Entry key={e.id} e={e} me={me} />)
      )}
    </ReportDialog>
  )
}
