import { useState } from 'react'
import { Box, Button, MenuItem, Slider, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, alpha } from '@mui/material'
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded'
import SkipPreviousRoundedIcon from '@mui/icons-material/SkipPreviousRounded'
import SensorsRoundedIcon from '@mui/icons-material/SensorsRounded'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import type { View } from '../earth/panoramaMath'
import { NeutralChip, StatusChip } from '../../components/ui/figma'
import { TOKENS } from '../../theme/theme'
import InfoTip from '../tickets/InfoTip'
import { DEMO_PANO, FIXED_CAMERAS } from './tmData'
import { ControlBar, DrawingPlan, Note, Seg, TmCard, TmViewer, ToolIcon, useTmSetting } from './tmUi'

const S = TOKENS.status
const START = 7 * 60
const END = 19 * 60

function hhmm(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/* ------------------------------------------------------------------ Fixed cameras */

export function FixedTab() {
  const [interval] = useTmSetting('fixedIntervalMinutes', 15)
  const [fov] = useTmSetting('fov', 55)
  const [camId, setCamId] = useState('C1')
  const cam = FIXED_CAMERAS.find((c) => c.id === camId) ?? FIXED_CAMERAS[0]
  const [minute, setMinute] = useState(9 * 60 + 15)
  const [view, setView] = useState<View>({ yaw: 40, pitch: -6, fov })
  const gap = (id: string, m: number) => id === 'C2' && m >= 12 * 60 && m < 14 * 60
  const clips = (id: string) => Array.from({ length: Math.floor((END - START) / interval) + 1 }, (_, k) => START + k * interval).filter((m) => !gap(id, m))
  const snap = (m: number) => clips(camId).reduce((best, c) => (Math.abs(c - m) < Math.abs(best - m) ? c : best), clips(camId)[0])
  const shade = Math.min(1, Math.max(0, (minute - START) / (END - START)))
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Seg label="Range" value="day" onChange={() => undefined} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
        <TextField size="small" type="date" label="Date" defaultValue="2026-12-08" sx={{ width: 170 }} />
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<SensorsRoundedIcon />} onClick={() => setMinute(snap(9 * 60 + 15))}>Go live</Button>
      </Stack>
      <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TmCard title={`${cam.id} at ${hhmm(minute)}`} sx={{ flex: '3 1 600px' }} actions={<><Button size="small" variant="outlined">Compare with…</Button><Button size="small" variant="outlined">Time lapse</Button><Button size="small" variant="contained">Create ticket from frame</Button></>}>
          <TmViewer
            src={DEMO_PANO}
            filter={`brightness(${0.75 + shade * 0.35}) saturate(${0.8 + shade * 0.3})`}
            view={view}
            onViewChange={setView}
            height={440}
            fadeKey={`${camId}-${minute}`}
            info={<><strong>{cam.id} · {cam.name}</strong><br />08 Dec 2026 · {hhmm(minute)} · clip 30 s · {cam.northOk ? 'north calibrated' : 'north re-check needed'}</>}
            corner="Same view for every clip"
          />
          <ControlBar>
            <ToolIcon label="Previous clip" onClick={() => setMinute(snap(minute - interval))}><SkipPreviousRoundedIcon /></ToolIcon>
            <ToolIcon label="Next clip" onClick={() => setMinute(snap(minute + interval))}><SkipNextRoundedIcon /></ToolIcon>
            <Typography variant="caption" color="text.secondary">Scrub the timeline below; it snaps to the nearest clip.</Typography>
          </ControlBar>
        </TmCard>
        <TmCard title="Cameras on this drawing" sx={{ flex: '1 1 300px', maxWidth: 380 }}>
          <DrawingPlan height={220} cameras={FIXED_CAMERAS} selectedCamera={camId} onCamera={(c) => setCamId(c.id)} ariaLabel="Fixed cameras on the drawing" />
          {FIXED_CAMERAS.map((c, i) => (
            <Stack key={c.id} direction="row" sx={{ alignItems: 'center', py: 0.75, borderBottom: i === 0 ? 1 : 0, borderColor: 'divider', cursor: 'pointer' }} onClick={() => setCamId(c.id)}>
              <Typography variant="body2" sx={{ flex: 1, fontWeight: c.id === camId ? 600 : 400 }}>{c.id} · {c.name}</Typography>
              {c.northOk ? <StatusChip label="Online" color={S.success} /> : <StatusChip label="North re-check" color={S.warning} />}
            </Stack>
          ))}
          <Note>A fixed-camera patrol hops C1 → C2 at the same moment in time.</Note>
        </TmCard>
      </Stack>
      <TmCard title="Timeline · 08 Dec 2026" actions={<><NeutralChip label={`Clip every ${interval} min`} /><StatusChip label="Offline" color={S.danger} /></>}>
        {FIXED_CAMERAS.map((c) => (
          <Box key={c.id} sx={{ py: 0.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, width: 36 }}>{c.id}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>{c.name}</Typography>
              {c.id === 'C2' ? <StatusChip label="2 h gap · 12:00–14:00" color={S.danger} /> : <StatusChip label={`${clips(c.id).length} clips`} color={S.success} />}
            </Stack>
            <Box
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                setCamId(c.id)
                setMinute(snap(START + ((e.clientX - r.left) / r.width) * (END - START)))
              }}
              sx={(t) => ({ position: 'relative', height: 30, borderRadius: `${TOKENS.radius.md}px`, bgcolor: alpha(t.palette.primary.main, 0.08), cursor: 'pointer' })}
            >
              {clips(c.id).map((m) => (
                <Box key={m} sx={{ position: 'absolute', left: `${((m - START) / (END - START)) * 100}%`, top: 6, width: 2, height: 18, bgcolor: S.warning }} />
              ))}
              {c.id === 'C2' && <Box sx={{ position: 'absolute', left: `${((12 * 60 - START) / (END - START)) * 100}%`, width: `${(120 / (END - START)) * 100}%`, top: 2, bottom: 2, borderRadius: 1, border: `1px dashed ${S.danger}`, bgcolor: alpha(S.danger, 0.15) }} />}
              <Box sx={{ position: 'absolute', left: `${((10 * 60 + 40 - START) / (END - START)) * 100}%`, top: -8, px: 0.5, borderRadius: 0.5, bgcolor: S.info, color: '#FFFFFF', fontSize: 10, fontWeight: 700 }} title="Ticket created">T</Box>
              {c.id === camId && <Box sx={{ position: 'absolute', left: `${((minute - START) / (END - START)) * 100}%`, top: -4, bottom: -4, width: 3, borderRadius: 1, bgcolor: S.danger }} />}
            </Box>
          </Box>
        ))}
        <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
          {[7, 9, 11, 13, 15, 17, 19].map((h) => <Typography key={h} variant="caption" color="text.secondary">{hhmm(h * 60)}</Typography>)}
        </Stack>
        <Slider aria-label="Time of day" min={START} max={END} step={interval} value={minute} onChange={(_, v) => setMinute(snap(v as number))} valueLabelDisplay="auto" valueLabelFormat={hhmm} />
        <Note>Phase 2 idea: an activity line under each bar showing how much the picture changed, to find "when did this happen" quickly. Light and rain can trigger it, so it only points; a person decides.</Note>
      </TmCard>
    </Stack>
  )
}

/* ------------------------------------------------------------------ Settings */

interface Def { key: string; label: string; info: string; unit: string; dflt: number; options: number[]; admin?: boolean }

const GROUPS: { title: string; items: Def[] }[] = [
  {
    title: '360 viewer (shared by every screen)',
    items: [
      { key: 'fov', label: 'Field of view', info: 'Zoom used in patrols and walks (945x).', unit: '°', dflt: 55, options: [45, 55, 65, 75] },
      { key: 'transitionMs', label: 'Move transition', info: 'Zoom toward the next spot, then fade (949j).', unit: 'ms', dflt: 1200, options: [800, 1000, 1200, 1500] },
      { key: 'turnSeconds', label: 'One 360 turn at a stop', info: 'Patrol rotation speed (546g).', unit: 's', dflt: 8, options: [6, 8, 12, 16] },
    ],
  },
  {
    title: 'Time lapse',
    items: [{ key: 'secondsPerDate', label: 'Seconds per date', info: 'Speed of "one frame per date" (68).', unit: 's', dflt: 1, options: [0.5, 1, 2, 3] }],
  },
  {
    title: 'Walks',
    items: [
      { key: 'dotInterval', label: 'Dot interval', info: 'One dot per second of video, or per frame (04).', unit: 's', dflt: 1, options: [0.5, 1, 2] },
      { key: 'proximityCm', label: 'Same-place radius', info: 'Used by compare and time lapse for walks (08, 10).', unit: 'cm', dflt: 30, options: [10, 30, 50] },
    ],
  },
  {
    title: 'Fixed cameras',
    items: [
      { key: 'fixedIntervalMinutes', label: 'Capture every', info: 'Needs CEO decision.', unit: 'min', dflt: 15, options: [5, 15, 30, 60], admin: true },
      { key: 'fixedClipSeconds', label: 'Clip length', info: 'Needs CEO decision.', unit: 's', dflt: 30, options: [15, 30, 60], admin: true },
    ],
  },
]

function SettingRow({ d }: { d: Def }) {
  const [value, setValue] = useTmSetting(d.key, d.dflt)
  return (
    <TableRow hover>
      <TableCell>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>{d.label}</Typography>
          <InfoTip label={d.label}>{d.info}</InfoTip>
          {d.admin && <NeutralChip label="Admin" />}
        </Stack>
      </TableCell>
      <TableCell sx={{ color: 'text.secondary' }}>{d.dflt} {d.unit}</TableCell>
      <TableCell>
        <TextField select size="small" value={value} onChange={(e) => setValue(Number(e.target.value))} sx={{ width: 130 }} slotProps={{ htmlInput: { 'aria-label': d.label } }}>
          {d.options.map((o) => <MenuItem key={o} value={o}>{o} {d.unit}</MenuItem>)}
        </TextField>
      </TableCell>
      <TableCell sx={{ width: 120 }}>{value !== d.dflt ? <StatusChip label="My value" color={S.info} dot={false} /> : null}</TableCell>
      <TableCell sx={{ width: 48 }}>
        {value !== d.dflt && <ToolIcon label="Back to default" onClick={() => setValue(d.dflt)}><RestartAltRoundedIcon fontSize="small" /></ToolIcon>}
      </TableCell>
    </TableRow>
  )
}

export function SettingsTab() {
  const [level, setLevel] = useState<'global' | 'menu' | 'page' | 'card'>('page')
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Seg label="Settings level" value={level} onChange={setLevel} options={[{ value: 'global', label: 'Global' }, { value: 'menu', label: 'Left menu' }, { value: 'page', label: 'Page' }, { value: 'card', label: 'Card' }]} />
        <Typography variant="caption" color="text.secondary">Nothing is hard-coded (969). Your own value always wins over the default and is saved to your account (49a).</Typography>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0,1fr))' }, gap: 2.5, alignItems: 'start' }}>
        {GROUPS.map((g) => (
          <TmCard key={g.title} title={g.title} bodySx={{ p: 0 }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>Setting</TableCell><TableCell>Default</TableCell><TableCell>Value</TableCell><TableCell /><TableCell /></TableRow></TableHead>
              <TableBody>{g.items.map((d) => <SettingRow key={d.key} d={d} />)}</TableBody>
            </Table>
          </TmCard>
        ))}
      </Box>
    </Stack>
  )
}
