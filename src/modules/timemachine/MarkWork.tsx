import { useEffect, useState } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined'
import { TOKENS } from '../../theme/graphite'
import { IconBtn } from './tmWizard'
import { drawingPlace } from './projectData'
import { fmtDay, STAGE_LABEL, tradesOf, useWork, WHOLE, workActions, workSaved, type Stage, type TradeId } from './workData'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import { ProgressSettings } from './ProgressSettings'
import { viewThumb } from './workPictures'
import { openItem } from './workNav'
import { useMe } from './pageParts'

/** In the walkthrough: say what work is visible here. This one step feeds progress, timelines, answers and proof. */
export function MarkWork({ drawingId, walkId, date, i, yaw, pitch, room, src, review, trigger = 0 }: { /** While reviewing: the mark stays with the walk and counts once it is published. */ review?: boolean; /** Raise the number to open the dialog from elsewhere, such as a right-click. */ trigger?: number; drawingId: string; walkId: string; date: string; i: number; yaw: number; pitch: number; room?: string; src: string }) {
  const w = useWork()
  const me = useMe()
  const [open, setOpen] = useState(false)
  const [trade, setTrade] = useState<TradeId>('electrical')
  const [stage, setStage] = useState<Stage>('active')
  const [where, setWhere] = useState('')
  const [note, setNote] = useState('')
  const [thumb, setThumb] = useState<string>()
  const [full, setFull] = useState(false)
  const [config, setConfig] = useState(false)
  const place = drawingPlace(drawingId)
  const item = place && w.items.find((x) => x.id === `${place.project.id}|${place.level.id}|${trade}`)
  const rooms = [...new Set([...(item?.rooms ?? []), ...(room ? [room] : []), WHOLE])]
  const at = where && rooms.includes(where) ? where : room && rooms.includes(room) ? room : rooms[0]
  const start = () => { setOpen(true); setWhere(''); setNote(''); setFull(false); setThumb(undefined); void viewThumb(src, yaw, pitch).then(setThumb) }
  useEffect(() => { if (trigger) start() }, [trigger]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!place) return
    const id = workActions.mark(place.project, place.level.id, trade, { date, room: at, stage, note: note.trim() || undefined, by: me.name, walkId, i, yaw, thumb })
    if (!workSaved()) { setFull(true); return }
    setOpen(false)
    if (!review) openItem(id)
  }
  return (
    <>
      <IconBtn label="Mark work seen here" onClick={start}><FactCheckOutlinedIcon /></IconBtn>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center' }}>
          <Typography variant="h6" sx={{ flex: 1 }}>Work seen here</Typography>
          {place && <IconBtn label="Kinds of work and progress settings" onClick={() => setConfig(true)}><SettingsOutlinedIcon /></IconBtn>}
          <IconBtn label="Close" close onClick={() => setOpen(false)}><CloseRoundedIcon /></IconBtn>
        </DialogTitle>
        <DialogContent dividers>
          {!place ? <Typography variant="body2">This drawing is not on a level yet. Attach it to a level in Time Machine Setup, then mark work.</Typography> : (
            <Stack spacing={2}>
              {thumb && <Box component="img" src={thumb} alt="The view being marked" sx={{ width: '100%', borderRadius: `${TOKENS.radius.lg}px`, display: 'block' }} />}
              <Typography variant="body2" color="textSecondary">{place.project.name} · {place.level.name} · {fmtDay(date)}</Typography>
              <TextField select label="Work" value={trade} onChange={(e) => setTrade(e.target.value as TradeId)}>{(place ? tradesOf(place.project.id) : []).map((t) => <MenuItem key={t.id} value={t.id}>{t.label}</MenuItem>)}</TextField>
              <TextField select label="Room" value={at} onChange={(e) => setWhere(e.target.value)}>{rooms.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}</TextField>
              <ToggleButtonGroup exclusive fullWidth size="small" value={stage} onChange={(_, v) => v && setStage(v)}>{(['none', 'active', 'done'] as Stage[]).map((x) => <ToggleButton key={x} value={x}>{STAGE_LABEL[x]}</ToggleButton>)}</ToggleButtonGroup>
              <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
              {review && <Typography variant="body2" color="textSecondary">This counts in Progress and Proof after the walk is published.</Typography>}
              {full && <Typography variant="body2" color="error">This browser has no space left, so the mark is lost when the page closes. Remove old local walks and mark it again.</Typography>}
            </Stack>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="contained" disabled={!place} onClick={save}>Save</Button></DialogActions>
      </Dialog>
      {place && <ProgressSettings p={place.project} open={config} onClose={() => setConfig(false)} />}
    </>
  )
}
