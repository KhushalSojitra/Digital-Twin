import { useEffect, useRef, useState } from 'react'
import { TOKENS } from '../../theme/graphite'
import { Box, Dialog, Stack, Typography } from '@mui/material'
import CropRoundedIcon from '@mui/icons-material/CropRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import { IconBtn } from './tmWizard'
import InfoTip from '../tickets/InfoTip'

export interface CropRect { x: number; y: number; w: number; h: number }

/** Natural size of a picture. */
export const imageSize = (src: string) =>
  new Promise<{ w: number; h: number }>((resolve, reject) => {
    const im = new Image()
    im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight })
    im.onerror = reject
    im.src = src
  })

/** Cut a picture to a rectangle (natural pixels). */
export async function cropImage(src: string, r: CropRect) {
  const im = new Image()
  im.src = src
  await im.decode()
  const c = document.createElement('canvas')
  c.width = Math.round(r.w)
  c.height = Math.round(r.h)
  const g = c.getContext('2d')!
  g.fillStyle = '#FFFFFF'
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(im, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.92)
}

/** Drawing frame (1000 × 600, picture fitted in the middle): frame point → picture pixel and back. */
export function fitOf(w: number, h: number) {
  const s = Math.min(1000 / w, 600 / h)
  return { s, ox: (1000 - w * s) / 2, oy: (600 - h * s) / 2 }
}

/** Drag a rectangle over the drawing to keep only that part. */
export function CropDialog({ src, onCancel, onCrop }: { src: string | null; onCancel: () => void; onCrop: (r: CropRect, size: { w: number; h: number }) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [r, setR] = useState<CropRect | null>(null)
  useEffect(() => { setR(null); setSize(null); if (src) void imageSize(src).then(setSize) }, [src])
  const toPic = (e: { clientX: number; clientY: number }) => {
    const b = box.current!.getBoundingClientRect()
    const k = size!.w / b.width
    return { x: Math.max(0, Math.min(size!.w, (e.clientX - b.left) * k)), y: Math.max(0, Math.min(size!.h, (e.clientY - b.top) * k)) }
  }
  const down = (e: React.PointerEvent) => {
    if (!size) return
    e.preventDefault()
    const a = toPic(e)
    const move = (ev: PointerEvent) => { const b = toPic(ev); setR({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) }) }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const ok = !!(r && size && r.w > 40 && r.h > 40)
  const pct = (v: number, of: number) => `${(v / of) * 100}%`
  return (
    <Dialog open={!!src} onClose={onCancel} maxWidth="lg" fullWidth>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, pt: 1.5 }}>
        <CropRoundedIcon />
        <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium }}>Crop drawing</Typography>
        <InfoTip label="About: crop">Drag a rectangle around the part of the drawing you need (the floor plan without margins and title block). Walks already on this drawing are moved with it.</InfoTip>
        <Box sx={{ flex: 1 }} />
        <IconBtn label="Clear the rectangle" disabled={!r} onClick={() => setR(null)}><RestartAltRoundedIcon /></IconBtn>
        <IconBtn label="Cancel" onClick={onCancel}><CloseRoundedIcon /></IconBtn>
        <IconBtn label={ok ? 'Crop to this rectangle' : 'Drag a rectangle first'} disabled={!ok} active onClick={() => ok && onCrop(r!, size!)}><CheckRoundedIcon /></IconBtn>
      </Stack>
      <Box sx={{ p: 2, display: 'grid', placeItems: 'center', bgcolor: 'action.hover', m: 2, borderRadius: 2 }}>
        {src && (
          <Box ref={box} onPointerDown={down} sx={{ position: 'relative', cursor: 'crosshair', userSelect: 'none', touchAction: 'none', maxHeight: '70vh', aspectRatio: size ? `${size.w} / ${size.h}` : undefined, height: '70vh', maxWidth: '100%' }}>
            <img src={src} alt="Drawing" draggable={false} style={{ width: '100%', height: '100%', display: 'block', objectFit: 'contain' }} />
            {r && size && (
              <Box sx={{ position: 'absolute', left: pct(r.x, size.w), top: pct(r.y, size.h), width: pct(r.w, size.w), height: pct(r.h, size.h), outline: '2px solid #0A84FF', boxShadow: '0 0 0 9999px rgba(0,0,0,0.45)', pointerEvents: 'none' }} />
            )}
          </Box>
        )}
      </Box>
    </Dialog>
  )
}
