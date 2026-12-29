import type { Stage, TradeId } from './workData'

/**
 * Drawn stand-in for a photo of a room at a stage of work. Used only for sample sightings, and says so in the picture:
 * the demo walks have no real site photos of the same room over months.
 */
const cache = new Map<string, string>()
export function samplePicture(trade: TradeId, stage: Stage): string {
  const key = `${trade}-${stage}`
  const hit = cache.get(key)
  if (hit) return hit
  const at = { none: 0, active: 1, done: 2 }[stage]
  const early = trade === 'electrical' || trade === 'plumbing' || trade === 'plaster'
  const bare = '#B0694B', plaster = '#C9C6BF', paint = '#DDE5E1'
  const brick = (x: number, y: number, w: number, h: number) => {
    let o = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bare}"/>`
    for (let r = 0; r * 12 < h; r++) {
      o += `<path d="M${x} ${y + r * 12}h${w}" stroke="#D9B8A6" stroke-width="1.5"/>`
      for (let c = r % 2 ? 14 : 0; c < w; c += 28) o += `<path d="M${x + c} ${y + r * 12}v${Math.min(12, h - r * 12)}" stroke="#D9B8A6" stroke-width="1.5"/>`
    }
    return o
  }
  const tiles = (from: number) => {
    let o = `<clipPath id="f"><path d="M0 300L90 214H390L480 300Z"/></clipPath><g clip-path="url(#f)"><rect x="${from}" y="214" width="${480 - from}" height="86" fill="#E9E4D8"/><g stroke="#B9B2A2" stroke-width="1.5">`
    for (let k = -6; k <= 14; k++) { const a = 90 + k * 37.5, b = k * 60; if (b >= from - 60) o += `<path d="M${a} 214L${b} 300"/>` }
    for (const y of [226, 242, 266]) o += `<path d="M${from} ${y}H480"/>`
    return `${o}</g></g>`
  }
  let wall = `<rect x="90" y="46" width="300" height="168" fill="${early ? (at === 2 ? plaster : bare) : trade === 'painting' ? plaster : paint}"/>`
  if (early && at < 2) wall = brick(90, 46, 300, 168)
  let extra = ''
  if (trade === 'electrical') {
    if (at === 1) extra = '<g fill="none" stroke="#F5F5F5" stroke-width="5"><path d="M150 46V150M150 96H300V60M300 96V150"/></g><g fill="#37474F"><rect x="140" y="148" width="20" height="16"/><rect x="290" y="148" width="20" height="16"/></g>'
    if (at === 2) extra = '<g fill="#FFF" stroke="#90A4AE"><rect x="138" y="146" width="24" height="18" rx="3"/><rect x="288" y="146" width="24" height="18" rx="3"/></g><circle cx="240" cy="26" r="9" fill="#FFF3C4"/><circle cx="240" cy="26" r="20" fill="#FFF3C4" opacity=".45"/>'
  } else if (trade === 'plumbing') {
    if (at > 0) extra = `<g fill="none" stroke-width="6"><path d="M180 ${at === 1 ? 70 : 128}V160H250" stroke="#1E88E5"/><path d="M200 ${at === 1 ? 70 : 128}V146H250" stroke="#E53935"/></g>`
    if (at === 2) extra += '<path d="M236 150h70v14q-35 26-70 0z" fill="#FFF" stroke="#90A4AE" stroke-width="2"/><path d="M270 150v-16h12" stroke="#78909C" stroke-width="5" fill="none"/>'
  } else if (trade === 'plaster') {
    if (at === 1) extra = `<path d="M90 46H262L230 120L252 214H90Z" fill="${plaster}"/>`
  } else if (trade === 'tiling') extra = at ? tiles(at === 1 ? 240 : 0) : ''
  else if (trade === 'painting') {
    if (at === 1) extra = '<path d="M90 46H250V214H90Z" fill="#A9C5BB"/>'
    if (at === 2) extra = '<rect x="90" y="46" width="300" height="168" fill="#A9C5BB"/>'
  } else if (trade === 'doors') {
    extra = '<rect x="205" y="92" width="70" height="122" fill="#546E7A"/>'
    if (at > 0) extra += '<rect x="205" y="92" width="70" height="122" fill="none" stroke="#8D6E63" stroke-width="8"/>'
    if (at === 2) extra += '<rect x="209" y="96" width="62" height="118" fill="#A1887F"/><circle cx="262" cy="158" r="4" fill="#FFECB3"/>'
  } else if (trade === 'brick') {
    wall = '<rect x="90" y="46" width="300" height="168" fill="#BFD3DE"/>'
    if (at) extra = brick(90, at === 1 ? 140 : 46, 300, at === 1 ? 74 : 168)
  } else {
    wall = '<rect x="90" y="46" width="300" height="168" fill="#BFD3DE"/>'
    if (at) extra = '<g fill="#9E9E9E"><rect x="110" y="46" width="24" height="168"/><rect x="228" y="46" width="24" height="168"/><rect x="346" y="46" width="24" height="168"/></g>'
  }
  const ceiling = trade === 'structure' && at < 2 ? '#BFD3DE' : '#D5D2CB'
  const side = trade === 'structure' || trade === 'brick' ? (trade === 'brick' && at === 2 ? '#9C5A40' : '#AFC4CF') : early && at < 2 ? '#9C5A40' : '#BEBAB1'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300"><rect width="480" height="300" fill="${side}"/><path d="M0 0H480L390 46H90Z" fill="${ceiling}"/><path d="M0 300L90 214H390L480 300Z" fill="#8F8B84"/>${wall}${extra}<rect x="368" y="274" width="104" height="18" rx="4" fill="#000" opacity=".55"/><text x="420" y="287" font-family="sans-serif" font-size="11" fill="#FFF" text-anchor="middle">Sample picture</text></svg>`
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
  cache.set(key, url)
  return url
}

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
