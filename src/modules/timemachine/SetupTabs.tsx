import { useEffect, useMemo, useState } from 'react'
import {
  Box, Button, Checkbox, Dialog, DialogContent, FormControlLabel, IconButton, LinearProgress, List, ListItemButton, ListItemText, Menu, MenuItem,
  Radio, RadioGroup, Stack, Step, StepLabel, Stepper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, alpha,
} from '@mui/material'
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import FiberManualRecordRoundedIcon from '@mui/icons-material/FiberManualRecordRounded'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import { NeutralChip, StatTile, StatusChip, closeButtonSx, dialogIconSx } from '../../components/ui/figma'
import { TOKENS } from '../../theme/theme'
import InfoTip from '../tickets/InfoTip'
import {
  CAMERAS, CHANGE_LOG, DRAWING_TREE, FIXED_CAMERAS, HIGHEST_LOCATION_ID, LOCATIONS, QUEUE, SESSIONS, WALKS, capturesAt, fmt,
  type CaptureMode, type DrawingNode, type TmLocation,
} from './tmData'
import { DrawingPlan, KV, Note, TmCard, useTmSetting } from './tmUi'

const S = TOKENS.status
export const MODE_META: Record<CaptureMode, { label: string; color: string }> = {
  tripod: { label: 'Tripod pins', color: S.info },
  fixed: { label: 'Fixed cameras', color: S.warning },
  walk: { label: 'Helmet walk', color: S.success },
}

export type TmTab = 'drawings' | 'setup' | 'recording' | 'sessions' | 'walk' | 'patrols' | 'timelapse' | 'compare' | 'fixed' | 'settings'

/* ------------------------------------------------------------------ My Drawings */

function Tree({ nodes, depth, selected, onSelect, open, toggle }: { nodes: DrawingNode[]; depth: number; selected: string; onSelect: (n: DrawingNode) => void; open: Set<string>; toggle: (id: string) => void }) {
  return (
    <>
      {nodes.map((n) => {
        const folder = !!n.children
        const isOpen = open.has(n.id)
        return (
          <Box key={n.id}>
            <ListItemButton
              selected={selected === n.id}
              onClick={() => (folder ? toggle(n.id) : onSelect(n))}
              sx={{ pl: 1 + depth * 2, minHeight: 36, borderRadius: `${TOKENS.radius.md}px`, gap: 1 }}
            >
              {folder ? isOpen ? <ExpandMoreRoundedIcon fontSize="small" /> : <ChevronRightRoundedIcon fontSize="small" /> : <Box sx={{ width: 20 }} />}
              {folder ? <FolderOutlinedIcon fontSize="small" /> : <PictureAsPdfOutlinedIcon fontSize="small" />}
              <ListItemText primary={n.name} slotProps={{ primary: { sx: { fontSize: TOKENS.size.bodySmall, fontWeight: selected === n.id ? 600 : 400 } } }} />
              {!folder && !!n.captures && <StatusChip label={String(n.captures)} color={S.success} dot={false} />}
            </ListItemButton>
            {folder && isOpen && n.children && <Tree nodes={n.children} depth={depth + 1} selected={selected} onSelect={onSelect} open={open} toggle={toggle} />}
          </Box>
        )
      })}
    </>
  )
}

export function DrawingsTab({ onOpen }: { onOpen: (tab: TmTab) => void }) {
  const [selected, setSelected] = useState('arch-gf-plan')
  const [open, setOpen] = useState(new Set(['site', 'arch', 'arch-gf']))
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <TmCard title="Folders" sx={{ flex: '1 1 260px', maxWidth: 320 }} bodySx={{ p: 1 }} actions={<Button size="small" variant="outlined" startIcon={<AddRoundedIcon />}>Folder</Button>}>
        <List dense disablePadding>
          <Tree nodes={DRAWING_TREE} depth={0} selected={selected} onSelect={(n) => setSelected(n.id)} open={open} toggle={toggle} />
        </List>
        <Box sx={{ px: 1, pb: 1 }}><Note>Green count = captures on that drawing.</Note></Box>
      </TmCard>

      <TmCard
        title="Arch-GF-Plan.pdf"
        sx={{ flex: '3 1 520px' }}
        actions={<><NeutralChip label="Rev C · 12 Nov 2026" /><Button size="small" variant="outlined">Upload drawing</Button></>}
      >
        <Typography variant="caption" color="text.secondary">Al Noor Hospital › 02 Architectural › Ground floor › Arch-GF-Plan.pdf</Typography>
        <DrawingPlan
          height={440}
          pins={LOCATIONS.map((loc) => ({ loc, state: loc.id === 'L4' ? 'ghost' : 'current' }))}
          cameras={FIXED_CAMERAS}
          walk={WALKS[1].dots}
          showStart
          ariaLabel="Ground floor with tripod locations, fixed cameras and a walk path"
        />
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <StatusChip label="L1–L4 tripod locations (ID and position fixed for ever)" color={MODE_META.tripod.color} />
          <StatusChip label="C1, C2 fixed cameras" color={MODE_META.fixed.color} />
          <StatusChip label="Helmet walk · 1 dot per second · ✕ start" color={MODE_META.walk.color} />
          <NeutralChip label="Faded pin = past dates only" />
        </Stack>
      </TmCard>

      <TmCard title="Drawing summary" sx={{ flex: '1 1 280px', maxWidth: 340 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 1 }}>
          {[['Locations', '6'], ['Captures', '142'], ['Sessions', '18'], ['Patrols', '12']].map(([k, v]) => (
            <StatTile key={k} label={k}><Typography sx={{ fontSize: TOKENS.size.title2, fontWeight: 700 }}>{v}</Typography></StatTile>
          ))}
        </Box>
        <Box>
          <KV k="First capture">04 Aug 2026 · 09:14</KV>
          <KV k="Latest capture">08 Dec 2026 · 08:40</KV>
          <KV k="Upload queue"><StatusChip label="3 pending" color={S.warning} /></KV>
          <KV k="Not stitched" last><StatusChip label="1 failed" color={S.danger} /></KV>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 1 }}>
          <Button variant="outlined" onClick={() => onOpen('walk')}>Walk-through</Button>
          <Button variant="outlined" onClick={() => onOpen('patrols')}>Patrols</Button>
          <Button variant="outlined" onClick={() => onOpen('timelapse')}>Time lapse</Button>
          <Button variant="contained" onClick={() => onOpen('compare')}>Compare</Button>
        </Box>
      </TmCard>
    </Stack>
  )
}

/* ------------------------------------------------------------------ Capture setup */

export function SetupTab() {
  const [modes, setModes] = useState<Record<CaptureMode, boolean>>({ fixed: true, tripod: true, walk: true })
  const [step, setStep] = useState(1)
  const [picked, setPicked] = useState<{ video: string[]; plan: string[] }>({ video: ['A'], plan: [] })
  const [distance, setDistance] = useState('1.25')
  const [clip, setClip] = useTmSetting('fixedClipSeconds', 30)
  const [interval, setIntervalMin] = useTmSetting('fixedIntervalMinutes', 15)
  const modeCard = (m: CaptureMode, text: string, chip: string) => (
    <Box
      key={m}
      sx={(t) => ({
        p: 1.75,
        borderRadius: `${TOKENS.radius.lg}px`,
        border: `2px solid ${modes[m] ? t.palette.primary.main : t.palette.divider}`,
        bgcolor: modes[m] ? alpha(t.palette.primary.main, 0.06) : 'transparent',
      })}
    >
      <FormControlLabel
        control={<Checkbox checked={modes[m]} onChange={(e) => setModes((s) => ({ ...s, [m]: e.target.checked }))} />}
        label={<Typography variant="subtitle2">{MODE_META[m].label}</Typography>}
      />
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{text}</Typography>
      <StatusChip label={chip} color={MODE_META[m].color} />
    </Box>
  )
  const pick = (side: 'video' | 'plan') => setPicked((p) => ({ ...p, [side]: p[side].length >= 2 ? ['A'] : [...p[side], p[side].length ? 'B' : 'A'] }))
  return (
    <Stack spacing={2.5}>
      <TmCard title="Capture modes for Arch-GF-Plan.pdf" actions={<Typography variant="caption" color="text.secondary">Any combination. Every capture is stored as Location + time.</Typography>}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0,1fr))' }, gap: 2 }}>
          {modeCard('fixed', 'Mounted for good. Records a clip on a schedule all day. Same view every time, so no true-north problem.', '2 cameras · C1, C2')}
          {modeCard('tripod', 'Camera on a tripod placed at L1…Ln each visit, 15 s or 30 s per pin. One visit = one session = one patrol.', '4 locations · L1–L4')}
          {modeCard('walk', 'Insta360 X5 on a helmet, continuous video up to 20 min. Needs a start point and a 2-point calibration per video.', '2 walks · 1 needs calibration')}
        </Box>
      </TmCard>

      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Cameras" sx={{ flex: '3 1 560px' }} actions={<><Button size="small" variant="outlined">Ping all</Button><Button size="small" variant="contained" startIcon={<AddRoundedIcon />}>Add camera</Button></>} bodySx={{ p: 0 }}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead><TableRow>{['Camera', 'Type', 'Connection', 'Placed at', 'North', 'Status'].map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
              <TableBody>
                {CAMERAS.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell sx={{ fontWeight: 500 }}>{c.name}</TableCell>
                    <TableCell><StatusChip label={`${MODE_META[c.mode].label} · ${c.type}`} color={MODE_META[c.mode].color} dot={false} /></TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{c.connection}</TableCell>
                    <TableCell>{c.placed}</TableCell>
                    <TableCell>{c.north === 'ok' ? <StatusChip label="Calibrated" color={S.success} /> : c.north === 'check' ? <StatusChip label="Re-check" color={S.warning} /> : <NeutralChip label="Per capture" />}</TableCell>
                    <TableCell>{c.status === 'offline' ? <NeutralChip label="Offline" /> : <StatusChip label={c.status === 'online' ? 'Online' : 'Connected'} color={S.success} />}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Box sx={{ px: 2, pb: 1.5 }}><Note>Types: Cupola / RX, Insta360 (primary for recording), Other (545r1). The camera is pinged before streaming.</Note></Box>
        </TmCard>

        <TmCard title="Fixed camera recording" sx={{ flex: '2 1 360px' }} actions={<StatusChip label="Needs CEO decision" color={S.warning} />}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 1.5 }}>
            <TextField select label="Clip length" value={clip} onChange={(e) => setClip(Number(e.target.value))}>
              {[15, 30, 60].map((v) => <MenuItem key={v} value={v}>{v} seconds</MenuItem>)}
            </TextField>
            <TextField select label="Capture every" value={interval} onChange={(e) => setIntervalMin(Number(e.target.value))}>
              {[5, 15, 30, 60].map((v) => <MenuItem key={v} value={v}>{v} minutes</MenuItem>)}
            </TextField>
            <TextField label="Working hours" defaultValue="07:00 – 19:00" />
            <TextField label="Daily key frame" defaultValue="09:00" />
          </Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <NeutralChip label="Every clip · 7 days" /><NeutralChip label="Hourly · 90 days" /><NeutralChip label="Daily key frame · for ever" />
          </Stack>
        </TmCard>
      </Stack>

      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Walk calibration · VID_20261014_092736.insv" sx={{ flex: '3 1 560px' }}>
          <Stepper activeStep={step}>
            {['Start point on drawing', 'Scale pair (2 corners)', 'True north'].map((l) => <Step key={l}><StepLabel>{l}</StepLabel></Step>)}
          </Stepper>
          {step === 1 && (
            <>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 1.5 }}>
                {(['video', 'plan'] as const).map((side) => (
                  <Box
                    key={side}
                    component="button"
                    onClick={() => pick(side)}
                    sx={(t) => ({ position: 'relative', height: 170, borderRadius: `${TOKENS.radius.md}px`, border: `1px dashed ${t.palette.divider}`, bgcolor: alpha(t.palette.primary.main, 0.05), color: 'text.secondary', cursor: 'crosshair', font: 'inherit' })}
                  >
                    {side === 'video' ? '360 frame — click corner A, then B' : 'Drawing — click the same corners'}
                    {picked[side].map((p, i) => (
                      <Box key={p} sx={(t) => ({ position: 'absolute', left: `${30 + i * 32}%`, top: '38%', px: 1, borderRadius: 9, bgcolor: t.palette.primary.main, color: t.palette.primary.contrastText, fontSize: 12, fontWeight: 700 })}>{p}</Box>
                    ))}
                  </Box>
                ))}
              </Box>
              <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <TextField label="Known distance A–B (m)" value={distance} onChange={(e) => setDistance(e.target.value)} sx={{ width: 200 }} />
                <Note>Sets the walk path scale and the Measure tool. A single 360 image has no depth, so measurements are estimates.</Note>
              </Stack>
            </>
          )}
          {step === 2 && <Note>Rotate the video until its north matches the drawing's north arrow, then confirm. Every later capture is aligned to this (992h).</Note>}
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            <Button variant="outlined" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</Button>
            <Button variant="contained" onClick={() => setStep((s) => Math.min(3, s + 1))}>{step === 2 ? 'Finish' : 'Next'}</Button>
          </Stack>
        </TmCard>

        <TmCard title="Admin rules" sx={{ flex: '2 1 360px' }} actions={<NeutralChip label="Admin only" />}>
          <Box>
            <KV k={<>Max active sessions <InfoTip label="546p">Older sessions become read-only once the limit is reached.</InfoTip></>}>3</KV>
            <KV k="Max locations per drawing">150</KV>
            <KV k="Default tripod clip">15 s</KV>
            <KV k="Walk dot interval">1 s</KV>
            <KV k="Same-place radius (walks)">30 cm</KV>
            <KV k="Max gap between captures" last>10 m</KV>
          </Box>
          <Note>Every value comes from settings; nothing is hard-coded (969).</Note>
        </TmCard>
      </Stack>
    </Stack>
  )
}

/* ------------------------------------------------------------------ Recording (Site App) */

interface Rec { loc: string; at: string; stitch: 'stitching' | 'stitched'; upload: 'queued' | 'uploaded' }

export function RecordingTab() {
  const [range, setRange] = useState('30')
  const [menu, setMenu] = useState<{ x: number; y: number; loc: TmLocation } | null>(null)
  const [flow, setFlow] = useState<{ loc: TmLocation | null } | null>(null)
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState<'existing' | 'new'>('existing')
  const [next, setNext] = useState('L4')
  const [count, setCount] = useState(0)
  const [recs, setRecs] = useState<Rec[]>([
    { loc: 'L1', at: '2026-12-08T08:15', stitch: 'stitched', upload: 'uploaded' },
    { loc: 'L2', at: '2026-12-08T08:22', stitch: 'stitching', upload: 'queued' },
  ])
  const done = new Set(recs.map((r) => r.loc))
  const pins = LOCATIONS.map((loc) => ({ loc, state: (done.has(loc.id) ? 'current' : 'ghost') as 'current' | 'ghost' }))

  useEffect(() => {
    if (!flow) return
    if (step === 0) {
      const t = setTimeout(() => setStep(1), 900)
      return () => clearTimeout(t)
    }
    if (step === 3 && count > 0) {
      const t = setTimeout(() => setCount((c) => c - 1), 1000)
      return () => clearTimeout(t)
    }
    if (step === 3 && count === 0) {
      const id = choice === 'new' || !flow.loc ? `L${HIGHEST_LOCATION_ID + 1}` : flow.loc.id
      setRecs((r) => [...r, { loc: id, at: new Date().toISOString(), stitch: 'stitching', upload: 'queued' }])
      setFlow(null)
    }
  }, [flow, step, count, choice])

  const start = (loc: TmLocation | null) => {
    setMenu(null)
    setChoice(loc ? 'existing' : 'new')
    setStep(0)
    setFlow({ loc })
  }
  const routeFrom = flow?.loc ?? LOCATIONS[2]
  const routeTo = LOCATIONS.find((l) => l.id === next) ?? null

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <NeutralChip label="Site App only — the Time Machine at HQ is read-only" />
        <StatusChip label={`Session 7 · started 08:12 · ${recs.length} recordings`} color={S.info} />
        <Box sx={{ flex: 1 }} />
        <TextField select size="small" label="Show past pins from" value={range} onChange={(e) => setRange(e.target.value)} sx={{ width: 190 }}>
          <MenuItem value="7">Last 7 days</MenuItem><MenuItem value="30">Last 30 days</MenuItem><MenuItem value="all">All dates</MenuItem>
        </TextField>
        <Button variant="outlined" startIcon={<AddRoundedIcon />} onClick={() => start(null)}>Record new location</Button>
        <Button variant="contained">Close session &amp; create patrol</Button>
      </Stack>

      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Arch-GF-Plan.pdf" sx={{ flex: '3 1 560px' }} actions={<Typography variant="caption" color="text.secondary">Right-click a pin</Typography>}>
          <DrawingPlan
            height={460}
            pins={pins}
            routeTo={flow && step >= 2 && routeTo ? { from: routeFrom, to: routeTo } : null}
            onPinContext={(loc, e) => setMenu({ x: e.clientX, y: e.clientY, loc })}
            onPin={(loc, e) => setMenu({ x: e.clientX, y: e.clientY, loc })}
            ariaLabel="Drawing with this session's pins and faded pins from past dates"
          />
          <Note>Solid pin = recorded in this session. Faded pin = recorded on a past date: record there again to keep the same ID and position (512).</Note>
        </TmCard>

        <TmCard title="This session" sx={{ flex: '2 1 380px' }} bodySx={{ p: 0 }}>
          <Table size="small">
            <TableHead><TableRow><TableCell>Location</TableCell><TableCell>Time</TableCell><TableCell>Stitch</TableCell><TableCell>Upload</TableCell></TableRow></TableHead>
            <TableBody>
              {recs.map((r, i) => (
                <TableRow key={i} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{r.loc}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{fmt(r.at)}</TableCell>
                  <TableCell>{r.stitch === 'stitched' ? <StatusChip label="Stitched" color={S.success} /> : <StatusChip label="Stitching…" color={S.info} />}</TableCell>
                  <TableCell>{r.upload === 'uploaded' ? <StatusChip label="Uploaded" color={S.success} /> : <StatusChip label="Queued" color={S.warning} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Box sx={{ p: 2 }}><Note>Capture is saved first; stitching runs in the background, so the recorder can move on (44a2-2).</Note></Box>
        </TmCard>
      </Stack>

      <Menu open={!!menu} onClose={() => setMenu(null)} anchorReference="anchorPosition" anchorPosition={menu ? { top: menu.y, left: menu.x } : undefined}>
        {menu && <MenuItem disabled sx={{ fontSize: 12 }}>{menu.loc.id} · last recorded {fmt(capturesAt(menu.loc.id).at(-1)?.at ?? '')}</MenuItem>}
        <MenuItem onClick={() => menu && start(menu.loc)}><FiberManualRecordRoundedIcon fontSize="small" sx={{ color: S.danger, mr: 1 }} />Record at {menu?.loc.id} (same spot)</MenuItem>
        <MenuItem onClick={() => setMenu(null)}>Play recordings of {menu?.loc.id}</MenuItem>
        <MenuItem onClick={() => setMenu(null)}>Edit position (all sessions)…</MenuItem>
      </Menu>

      <Dialog open={!!flow} onClose={() => setFlow(null)} maxWidth="sm" fullWidth>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', px: 2.5, pt: 2 }}>
          <Box sx={(t) => dialogIconSx(t)}><FiberManualRecordRoundedIcon /></Box>
          <Typography variant="subtitle1" sx={{ flex: 1 }}>Record at this spot</Typography>
          <IconButton aria-label="Close" onClick={() => setFlow(null)} sx={(t) => closeButtonSx(t)}><CloseRoundedIcon /></IconButton>
        </Stack>
        <DialogContent>
          <Stepper activeStep={step} alternativeLabel sx={{ mb: 2 }}>
            {['Snapshot', 'Location', 'Route angle', 'Record'].map((l) => <Step key={l}><StepLabel>{l}</StepLabel></Step>)}
          </Stepper>
          {step === 0 && <><Typography variant="body2" sx={{ mb: 1 }}>Creating snapshot…</Typography><LinearProgress /></>}
          {step === 1 && (
            <Stack spacing={1.5}>
              <RadioGroup value={choice} onChange={(e) => setChoice(e.target.value as 'existing' | 'new')}>
                <FormControlLabel value="existing" disabled={!flow?.loc} control={<Radio />} label={<Box><Typography variant="subtitle2">Existing location {flow?.loc?.id ?? ''}</Typography><Typography variant="caption" color="text.secondary">Same ID, same position. Only the date and time change.</Typography></Box>} />
                <FormControlLabel value="new" control={<Radio />} label={<Box><Typography variant="subtitle2">New location → L{HIGHEST_LOCATION_ID + 1}</Typography><Typography variant="caption" color="text.secondary">{HIGHEST_LOCATION_ID} IDs already used on this drawing across all sessions. IDs are never re-used.</Typography></Box>} />
              </RadioGroup>
              {choice === 'new' && (
                <Stack direction="row" spacing={1} sx={(t) => ({ p: 1.25, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.warning.main, 0.12) })}>
                  <WarningAmberRoundedIcon sx={{ color: S.warning }} fontSize="small" />
                  <Typography variant="body2">Check the {HIGHEST_LOCATION_ID} existing locations on the plan first. A new ID is only right for a place that never had one (949b, 946n).</Typography>
                </Stack>
              )}
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}><Button variant="contained" onClick={() => setStep(2)}>Next</Button></Stack>
            </Stack>
          )}
          {step === 2 && (
            <Stack spacing={1.5}>
              <Typography variant="body2">Aim the blue bar at the location you will record next, so patrol arrows point the right way (44e-1).</Typography>
              <TextField select label="Next location" value={next} onChange={(e) => setNext(e.target.value)}>
                {LOCATIONS.map((l) => <MenuItem key={l.id} value={l.id}>{l.id} · {l.label}</MenuItem>)}
              </TextField>
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}><Button variant="contained" startIcon={<FiberManualRecordRoundedIcon />} onClick={() => { setCount(5); setStep(3) }}>Start recording</Button></Stack>
            </Stack>
          )}
          {step === 3 && (
            <Stack spacing={1} sx={{ alignItems: 'center', py: 2 }}>
              <Typography sx={{ fontSize: TOKENS.size.title1, fontWeight: 700 }}>{count}s</Typography>
              <Typography variant="body2" color="text.secondary">Recording (demo shortened from 15 s). Stand clear of the camera.</Typography>
            </Stack>
          )}
        </DialogContent>
      </Dialog>
    </Stack>
  )
}

/* ------------------------------------------------------------------ Sessions & uploads */

export function SessionsTab({ onOpen }: { onOpen: (tab: TmTab) => void }) {
  const [q, setQ] = useState('')
  const rows = useMemo(() => SESSIONS.filter((s) => `${s.id} ${s.drawing} ${s.by}`.toLowerCase().includes(q.toLowerCase())), [q])
  return (
    <Stack spacing={2.5}>
      <TmCard
        title="Sessions"
        actions={<TextField size="small" label="Search session, drawing, recorder" value={q} onChange={(e) => setQ(e.target.value)} sx={{ width: 280 }} />}
        bodySx={{ p: 0 }}
      >
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead><TableRow>{['Session', 'Drawing', 'Mode', 'Started', 'Last recording', 'Closed', 'Captures', 'Recorded by', 'Patrol'].map((h) => <TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {rows.map((s) => (
                <TableRow key={s.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{s.id}</TableCell>
                  <TableCell>{s.drawing}</TableCell>
                  <TableCell><StatusChip label={MODE_META[s.mode].label} color={MODE_META[s.mode].color} dot={false} /></TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{fmt(s.started)}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{fmt(s.last)}</TableCell>
                  <TableCell>{s.closed ? <Typography variant="body2" color="text.secondary">{fmt(s.closed)}</Typography> : <StatusChip label={s.mode === 'fixed' ? 'Auto at 19:00' : 'Active'} color={S.success} />}</TableCell>
                  <TableCell>{s.captures}</TableCell>
                  <TableCell>{s.by}</TableCell>
                  <TableCell>{s.patrol ? <Button size="small" onClick={() => onOpen(s.mode === 'walk' ? 'walk' : s.mode === 'fixed' ? 'fixed' : 'patrols')}>{s.patrol} ›</Button> : <Typography variant="caption" color="text.secondary">On close</Typography>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
        <Box sx={{ p: 2 }}><Note>Started = first recording, Last recording = session end, Closed = when the button was pressed (546m). Fixed cameras get one automatic session per working day (proposal).</Note></Box>
      </TmCard>

      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title="Upload & stitch queue" sx={{ flex: '3 1 560px' }} actions={<Button size="small" variant="outlined" startIcon={<ReplayRoundedIcon />}>Retry failed</Button>}>
          {QUEUE.map((item) => (
            <Box key={item.file} sx={{ py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Typography variant="body2" sx={{ flex: 1, fontWeight: 500 }}>{item.file}</Typography>
                <Typography variant="caption" color="text.secondary">{item.size}</Typography>
                {item.state === 'done' ? <StatusChip label="Done" color={S.success} /> : item.state === 'failed' ? <StatusChip label="Failed" color={S.danger} /> : <StatusChip label="Uploading" color={S.info} />}
              </Stack>
              <LinearProgress variant="determinate" value={item.progress} color={item.state === 'failed' ? 'error' : item.state === 'done' ? 'success' : 'primary'} sx={{ mt: 0.75, borderRadius: 4 }} />
              {item.note && <Typography variant="caption" sx={{ color: item.state === 'failed' ? 'error.main' : 'text.secondary' }}>{item.note}</Typography>}
            </Box>
          ))}
        </TmCard>
        <TmCard title="Location change log" sx={{ flex: '2 1 360px' }}>
          {CHANGE_LOG.map((c, i) => (
            <Box key={c.what} sx={{ py: 0.75, borderBottom: i < CHANGE_LOG.length - 1 ? 1 : 0, borderColor: 'divider' }}>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>{c.what}</Typography>
              <Typography variant="caption" color="text.secondary">{c.who} · {fmt(c.when)} · {c.detail}</Typography>
            </Box>
          ))}
        </TmCard>
      </Stack>
    </Stack>
  )
}
