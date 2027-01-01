import { useMe } from './pageParts'
import { useTickets } from '../../state/TicketsContext'
import { useState } from 'react'
import { alpha, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded'
import LinkRoundedIcon from '@mui/icons-material/LinkRounded'
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined'
import { TOKENS } from '../../theme/graphite'
import { IconBtn } from './tmWizard'
import { drawingPlace, PATH } from './projectData'
import { saveProof } from './proofFile'
import { counted, finding, fmtDay, getWork, itemStage, STAGE_LABEL, today, tradeLabel, tradesOf, useWork, WHOLE, workActions, workSaved, type Stage, type TradeId } from './workData'
import { viewThumb } from './workPictures'
import { goTo } from './workNav'

/** In the walkthrough: share what the walks show about one work on this level, with the view on screen added if wanted. */
export function ShareProof({ drawingId, walkId, date, i, yaw, pitch, room, src }: { drawingId: string; walkId: string; date: string; i: number; yaw: number; pitch: number; room?: string; src: string }) {
  const w = useWork()
  const me = useMe(), { tickets } = useTickets()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<TradeId | ''>('')
  const [shows, setShows] = useState<Stage | 'out'>('out')
  const [thumb, setThumb] = useState<string>()
  const [copied, setCopied] = useState(false)
  const [full, setFull] = useState(false)
  const place = drawingPlace(drawingId)
  const at = [place?.section, room].filter(Boolean).join(PATH) || WHOLE
  const kinds = place ? tradesOf(place.project.id) : []
  const itemOf = (t: TradeId) => place && w.items.find((x) => x.id === `${place.project.id}|${place.floor.id}|${t}`)
  // Start with the work last seen in this room, else last seen on this level.
  const last = (t: TradeId, here: boolean) => { const it = itemOf(t); return (it && counted(it).filter((s) => !here || s.room === at || s.room === WHOLE).at(-1)?.date) ?? '' }
  const newest = (here: boolean) => kinds.map((t) => ({ id: t.id, d: last(t.id, here) })).filter((x) => x.d).sort((a, b) => b.d.localeCompare(a.d))[0]?.id
  const trade = picked || (newest(true) ?? newest(false) ?? 'structure')
  const it = itemOf(trade)
  const seen = !!it && counted(it).length > 0
  const f = it && finding(it)
  const start = () => { setOpen(true); setPicked(''); setShows('out'); setCopied(false); setFull(false); setThumb(undefined); void viewThumb(src, yaw, pitch).then(setThumb) }

  /** Adds this view if asked, and makes the proof (or takes the one that exists). */
  const ready = () => {
    if (!place) return null
    if (shows !== 'out') {
      workActions.mark(place.project, place.floor.id, trade, { date, room: at, stage: shows, by: me.name, walkId, i, yaw, pitch, thumb })
      if (!workSaved()) { setFull(true); return null }
      setShows('out') // added once, also when a second button is pressed
    }
    const item = getWork().items.find((x) => x.id === `${place.project.id}|${place.floor.id}|${trade}`)
    if (!item) return null
    const old = getWork().claims.find((c) => c.itemId === item.id)
    const id = old?.id ?? workActions.addClaim({ itemId: item.id, title: `${tradeLabel(trade)}, ${place.level.name}, ${place.project.name}`, raisedBy: me.name, date: today(), says: 'done', verdict: 'open' })
    return { item, claim: getWork().claims.find((c) => c.id === id)! }
  }
  const can = !!place && (seen || shows !== 'out') && (shows === 'out' || !!thumb)
  return (
    <>
      <IconBtn label="Share proof" onClick={start}><VerifiedOutlinedIcon /></IconBtn>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center' }}>
          <Typography variant="h6" sx={{ flex: 1 }}>Share proof</Typography>
          <IconBtn label="Close" close onClick={() => setOpen(false)}><CloseRoundedIcon /></IconBtn>
        </DialogTitle>
        <DialogContent dividers>
          {!place ? <Typography variant="body2">This drawing is not on a level yet. Place it on a level in Time Machine Setup first.</Typography> : (
            <Stack spacing={2}>
              <Typography variant="body2" color="textSecondary">{place.project.name} · {place.level.name}</Typography>
              <TextField select label="Proof of" value={trade} onChange={(e) => { setPicked(e.target.value as TradeId); setCopied(false) }}>
                {kinds.map((t) => { const x = itemOf(t.id); return <MenuItem key={t.id} value={t.id}>{t.label} · {x && counted(x).length ? STAGE_LABEL[itemStage(x)].toLowerCase() : 'not seen yet'}</MenuItem> })}
              </TextField>
              <Box sx={(t) => ({ p: 2, borderRadius: `${TOKENS.radius.lg}px`, bgcolor: alpha(t.palette.text.primary, 0.05) })}>
                <Typography variant="body1" sx={{ fontWeight: TOKENS.weight.medium }}>{f?.seen ? f.head : 'Never seen on a walk'}</Typography>
                {f?.seen ? f.lines.map((x) => <Typography key={x} variant="body2">{x}</Typography>) : <Typography variant="body2">Add the view on screen to make a proof.</Typography>}
              </Box>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                {thumb && <Box component="img" src={thumb} alt="The view on screen" sx={{ width: 176, borderRadius: `${TOKENS.radius.lg}px`, display: 'block', flexShrink: 0 }} />}
                <Stack spacing={1} sx={{ flex: 1 }}>
                  <Typography variant="body2">Add this view? {room ?? WHOLE}, {fmtDay(date)}</Typography>
                  <ToggleButtonGroup exclusive size="small" value={shows} onChange={(_, v) => v && setShows(v)} aria-label="What this view shows">
                    <ToggleButton value="out">No</ToggleButton>
                    {(['active', 'done'] as Stage[]).map((x) => <ToggleButton key={x} value={x}>{STAGE_LABEL[x]}</ToggleButton>)}
                  </ToggleButtonGroup>
                </Stack>
              </Stack>
              {full && <Typography variant="body2" color="error">This browser has no space left, so the view could not be added.</Typography>}
              <Typography variant="caption" color="textSecondary">The file opens anywhere. In this prototype, the link opens only in this browser.</Typography>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button startIcon={<LinkRoundedIcon />} disabled={!can} onClick={() => { const r = ready(); if (r) void navigator.clipboard?.writeText(`${window.location.origin}/time-machine?proof=${r.claim.id}`).then(() => setCopied(true)) }}>{copied ? 'Link copied' : 'Copy link'}</Button>
          <Button disabled={!can} onClick={() => { const r = ready(); if (r) { setOpen(false); goTo({ tab: 'proof', claim: r.claim.id }) } }}>Open proof</Button>
          <Button variant="contained" startIcon={<DownloadRoundedIcon />} disabled={!can} onClick={() => { const r = ready(); if (r) void saveProof(r.item, r.claim, tickets) }}>Save file</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
