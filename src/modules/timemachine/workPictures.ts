import type { Stage, TradeId } from './workData'

/**
 * 360 photo of a room at a stage of work, for the sample sites without walks over months. Real photos of other buildings (Poly Haven,
 * CC0), the same ones as Lakeview Hotel. Every picture of work opens in 360, samples too (Khushal, 1 Jan).
 */
const LOOK: Record<string, [none: string, active: string, done: string]> = {
  structure: ['porch', 'frame', 'frame'], brick: ['frame', 'brick', 'brick'], plumbing: ['brick', 'brick', 'plaster'], electrical: ['brick', 'brick', 'plaster'],
  plaster: ['brick', 'brick', 'plaster'], tiling: ['plaster', 'plaster', 'room'], painting: ['plaster', 'plaster', 'room'], doors: ['plaster', 'room', 'suite'],
}
export const samplePano = (trade: TradeId, stage: Stage) => `/panoramas/real_${(LOOK[trade] ?? LOOK.plaster)[{ none: 0, active: 1, done: 2 }[stage]]}.jpg`
/** The ordinary picture cut from a 360 photo of the app, where there is one. */
export const flatOf = (pano: string) => pano.replace('/real_', '/shot_')

/** What the person sees now, as a small picture: the part of the 360 frame around the view direction. */
export async function viewThumb(src: string, yaw: number, pitch: number): Promise<string | undefined> {
  try {
    const im = new Image()
    im.src = src
    await im.decode()
    const W = im.naturalWidth, H = im.naturalHeight
    const w = W / 4, h = Math.min(H, w * 0.625)
    const x = ((((yaw / 360) * W - w / 2) % W) + W) % W
    const y = Math.max(0, Math.min(H - h, (0.5 - pitch / 180) * H - h / 2))
    const c = document.createElement('canvas')
    c.width = 480
    c.height = 300
    const g = c.getContext('2d')!
    const first = Math.min(w, W - x)
    g.drawImage(im, x, y, first, h, 0, 0, (first / w) * 480, 300)
    if (first < w) g.drawImage(im, 0, y, w - first, h, (first / w) * 480, 0, (1 - first / w) * 480, 300)
    return c.toDataURL('image/jpeg', 0.7)
  } catch {
    return undefined
  }
}
