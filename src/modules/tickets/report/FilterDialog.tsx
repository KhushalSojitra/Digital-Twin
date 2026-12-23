import { useState, type ReactNode } from 'react'
import { Autocomplete, Box, Button, IconButton, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material'
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { ReportDialog, UnsavedGuard, reportMenuZ, useDraft } from './ReportDialog'
import { OPS_FOR, OP_LABEL, countConditions, emptyFilter, opNeedsValue, type FilterCondition, type FilterGroup, type FilterNode, type FilterOp } from './reportEngine'
import type { ReportColumnMeta } from './reportTypes'

const MAX_DEPTH = 2
const menuProps = { MenuProps: { sx: { zIndex: reportMenuZ } } }
let seq = 0
const nid = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`

function update(node: FilterGroup, id: string, fn: (n: FilterNode) => FilterNode | null): FilterGroup {
  return {
    ...node,
    children: node.children
      .map((c) => (c.id === id ? fn(c) : c.kind === 'group' ? update(c, id, fn) : c))
      .filter((c): c is FilterNode => c !== null),
  }
}

function ConditionRow({ cond, columns, onChange, onRemove }: { cond: FilterCondition; columns: ReportColumnMeta[]; onChange: (c: FilterCondition) => void; onRemove: () => void }) {
  const col = columns.find((c) => c.id === cond.col)
  const ops = col ? OPS_FOR[col.type] : []
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <TextField
        select
        size="small"
        value={cond.col}
        onChange={(e) => {
          const next = columns.find((c) => c.id === e.target.value)
          onChange({ ...cond, col: e.target.value, op: next ? OPS_FOR[next.type][0] : 'equals', value: '' })
        }}
        slotProps={{ select: menuProps }}
        sx={{ width: 190, flexShrink: 0 }}
      >
        {columns.map((c) => (
          <MenuItem key={c.id} value={c.id}>
            {c.label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        size="small"
        value={ops.includes(cond.op) ? cond.op : ''}
        onChange={(e) => onChange({ ...cond, op: e.target.value as FilterOp })}
        slotProps={{ select: menuProps }}
        sx={{ width: 160, flexShrink: 0 }}
      >
        {ops.map((op) => (
          <MenuItem key={op} value={op}>
            {OP_LABEL[op]}
          </MenuItem>
        ))}
      </TextField>
      {opNeedsValue(cond.op) && col ? (
        col.type === 'date' ? (
          <TextField size="small" type="date" value={cond.value} onChange={(e) => onChange({ ...cond, value: e.target.value })} sx={{ flex: 1 }} />
        ) : col.type === 'number' ? (
          <TextField size="small" type="number" placeholder="Value…" value={cond.value} onChange={(e) => onChange({ ...cond, value: e.target.value })} sx={{ flex: 1 }} />
        ) : (
          <Autocomplete
            freeSolo
            size="small"
            options={col.options ?? []}
            inputValue={cond.value}
            onInputChange={(_, v) => onChange({ ...cond, value: v })}
            slotProps={{ popper: { sx: { zIndex: reportMenuZ } } }}
            renderInput={(params) => <TextField {...params} placeholder="Value…" />}
            sx={{ flex: 1 }}
          />
        )
      ) : (
        <Box sx={{ flex: 1 }} />
      )}
      <IconButton size="small" aria-label="Remove condition" onClick={onRemove}>
        <CloseRoundedIcon fontSize="small" />
      </IconButton>
    </Stack>
  )
}

function GroupEditor({
  group,
  depth,
  columns,
  root,
  setRoot,
}: {
  group: FilterGroup
  depth: number
  columns: ReportColumnMeta[]
  root: FilterGroup
  setRoot: (g: FilterGroup) => void
}) {
  const first = columns[0]
  const newCond = (): FilterCondition => ({ kind: 'cond', id: nid(), col: first?.id ?? '', op: first ? OPS_FOR[first.type][0] : 'equals', value: '' })
  const add = (node: FilterNode) =>
    setRoot(group.id === root.id ? { ...root, children: [...root.children, node] } : update(root, group.id, (g) => ({ ...(g as FilterGroup), children: [...(g as FilterGroup).children, node] })))
  const setCombinator = (combinator: 'and' | 'or') =>
    setRoot(group.id === root.id ? { ...root, combinator } : update(root, group.id, (g) => ({ ...(g as FilterGroup), combinator })))

  const rows: ReactNode[] = group.children.map((child, i) => (
    <Stack key={child.id} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
      <Box sx={{ width: 64, flexShrink: 0, pt: child.kind === 'group' ? 1 : 0.5 }}>
        {i === 0 ? (
          <Typography sx={{ fontSize: 12.5, color: 'text.secondary', pl: 1, pt: 0.5 }}>Where</Typography>
        ) : i === 1 ? (
          <TextField
            select
            size="small"
            value={group.combinator}
            onChange={(e) => setCombinator(e.target.value as 'and' | 'or')}
            slotProps={{ select: menuProps }}
            sx={{ '& .MuiSelect-select': { py: 0.5, fontSize: 12.5, fontWeight: 700 } }}
          >
            <MenuItem value="and">AND</MenuItem>
            <MenuItem value="or">OR</MenuItem>
          </TextField>
        ) : (
          <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: 'primary.main', pl: 1, pt: 0.5 }}>{group.combinator.toUpperCase()}</Typography>
        )}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {child.kind === 'cond' ? (
          <ConditionRow
            cond={child}
            columns={columns}
            onChange={(c) => setRoot(update(root, child.id, () => c))}
            onRemove={() => setRoot(update(root, child.id, () => null))}
          />
        ) : (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Box sx={{ flex: 1, p: 1.25, borderLeft: 3, borderColor: 'primary.main', borderRadius: '10px', bgcolor: 'action.hover' }}>
              <GroupEditor group={child} depth={depth + 1} columns={columns} root={root} setRoot={setRoot} />
            </Box>
            <IconButton size="small" aria-label="Remove group" onClick={() => setRoot(update(root, child.id, () => null))} sx={{ mt: 0.5 }}>
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </Stack>
        )}
      </Box>
    </Stack>
  ))

  return (
    <Stack spacing={1}>
      {group.children.length === 0 && depth === 0 && (
        <Typography variant="body2" color="text.secondary">
          No conditions yet — add one below to start filtering.
        </Typography>
      )}
      {rows}
      <Stack direction="row" spacing={1} sx={{ pl: depth === 0 ? 9 : 1 }}>
        <Button size="small" onClick={() => add(newCond())}>
          + Add condition
        </Button>
        {depth + 1 < MAX_DEPTH && (
          <Button size="small" color="inherit" onClick={() => add({ kind: 'group', id: nid(), combinator: 'and', children: [newCond()] })}>
            + Add group
          </Button>
        )}
      </Stack>
    </Stack>
  )
}

export default function FilterDialog({
  open,
  columns,
  value,
  onSave,
  onClose,
  quickFilters,
  quickCount = 0,
}: {
  open: boolean
  columns: ReportColumnMeta[]
  value: FilterGroup
  onSave: (next: FilterGroup) => void
  onClose: () => void
  /** The existing Ticket Management filters (type, status, priority, people, dates…), kept as-is. */
  quickFilters?: ReactNode
  quickCount?: number
}) {
  const { draft, setDraft, requestClose, guard } = useDraft(open, value, onSave)
  const [tab, setTab] = useState<'conditions' | 'quick'>('conditions')
  const n = countConditions(draft)

  return (
    <>
      <ReportDialog
        open={open}
        icon={<FilterAltRoundedIcon />}
        title="Filter columns"
        info={`Combine conditions with AND / OR, and nest them in groups.${quickFilters ? ' Quick filters work alongside.' : ''}`}
        settings
        width={820}
        height={600}
        onClose={() => requestClose(onClose)}
        footer={
          <>
            <Button color="error" onClick={() => setDraft(emptyFilter())} disabled={tab !== 'conditions' || n === 0}>
              Clear all
            </Button>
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
        {quickFilters && <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, minHeight: 36, '& .MuiTab-root': { minHeight: 36, textTransform: 'none' } }}>
          <Tab value="conditions" label={`Conditions${n ? ` (${n})` : ''}`} />
          <Tab value="quick" label={`Quick filters${quickCount ? ` (${quickCount})` : ''}`} />
        </Tabs>}
        {tab === 'conditions' || !quickFilters ? <GroupEditor group={draft} depth={0} columns={columns} root={draft} setRoot={setDraft} /> : quickFilters}
      </ReportDialog>
      <UnsavedGuard what="filter" {...guard(onClose)} />
    </>
  )
}
