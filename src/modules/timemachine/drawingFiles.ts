/**
 * Turns dropped files into sheets, one per floor plan. A PDF gives a sheet per page; a page holding several plans is cut into
 * one sheet per plan. The level comes from the drawing's own title text, else the file name. Fixed rules on this computer:
 * nothing is sent anywhere, and the person checks the result before it is saved.
 */
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { parseLevels } from './levelNames'
import type { SheetKind } from './projectData'

export interface Box { x: number; y: number; w: number; h: number }
export interface Sheet { key: string; file: File; page: number; box?: Box; thumb: string; title?: string; levels: string[]; kind: SheetKind; /** Looks like a floor plan (not a cover, section or schedule). */ plan: boolean }
export interface PageRead { key: string; file: File; page: number; pages: number; whole: Sheet; parts: Sheet[]; split: boolean }

const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
export const DRAWING_TYPES = 'application/pdf,image/png,image/jpeg'
export const canRead = (f: File) => isPdf(f) || /\.(png|jpe?g)$/i.test(f.name) || /^image\/(png|jpeg)$/.test(f.type)
export const baseName = (f: File) => f.name.replace(/\.[^.]+$/, '')

/* ---------- opening files */
const docs = new WeakMap<File, Promise<PDFDocumentProxy>>()
function pdf(file: File) {
  let d = docs.get(file)
  if (!d) {
    d = (async () => {
      const [lib, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
      lib.GlobalWorkerOptions.workerSrc = worker.default
      return lib.getDocument({ data: await file.arrayBuffer() }).promise
    })()
    docs.set(file, d)
  }
  return d
}
function sheetCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#FFFFFF'
  g.fillRect(0, 0, c.width, c.height)
  return { c, g }
}
async function pdfCanvas(page: PDFPageProxy, long: number) {
  const v1 = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: long / Math.max(v1.width, v1.height) })
  const { c, g } = sheetCanvas(viewport.width, viewport.height)
  await page.render({ canvasContext: g, viewport, canvas: c }).promise
  return c
}
async function imageCanvas(file: File, long: number) {
  const im = await createImageBitmap(file)
  const k = Math.min(1, long / Math.max(im.width, im.height))
  const { c, g } = sheetCanvas(im.width * k, im.height * k)
  g.drawImage(im, 0, 0, c.width, c.height)
  im.close()
  return c
}
const pageCanvas = async (file: File, page: number, long: number) => (isPdf(file) ? pdfCanvas(await (await pdf(file)).getPage(page), long) : imageCanvas(file, long))
function cut(c: HTMLCanvasElement, b: Box | undefined, long: number, quality: number) {
  const r = b ? { x: b.x * c.width, y: b.y * c.height, w: b.w * c.width, h: b.h * c.height } : { x: 0, y: 0, w: c.width, h: c.height }
  const k = Math.min(1, long / Math.max(r.w, r.h))
  const { c: o, g } = sheetCanvas(r.w * k, r.h * k)
  g.imageSmoothingQuality = 'high'
  g.drawImage(c, r.x, r.y, r.w, r.h, 0, 0, o.width, o.height)
  return o.toDataURL('image/jpeg', quality)
}
/** The sheet in full quality, for saving: readable when zoomed in. */
export async function sheetPicture(s: Sheet) {
  const long = 3200
  const c = await pageCanvas(s.file, s.page, Math.min(6000, s.box ? long / Math.max(s.box.w, s.box.h) : long))
  return cut(c, s.box, long, 0.85)
}

/* ---------- reading titles */
interface Line { text: string; x: number; y: number; size: number }
async function pageLines(page: PDFPageProxy): Promise<Line[]> {
  const v = page.getViewport({ scale: 1 })
  const { items } = await page.getTextContent()
  const bits = items.flatMap((i) => {
    if (!('str' in i) || !i.str.trim()) return []
    const [x, y] = v.convertToViewportPoint(i.transform[4], i.transform[5]) as [number, number]
    return [{ text: i.str, x, y, w: i.width, size: Math.hypot(i.transform[2], i.transform[3]) || i.height || 1 }]
  }).sort((a, b) => a.y - b.y || a.x - b.x)
  // Words of one line are often separate pieces in a PDF: join them again.
  const lines: (typeof bits)[] = []
  for (const b of bits) {
    const row = lines.find((l) => { const e = l[l.length - 1]; return Math.abs(e.y - b.y) < b.size * 0.4 && Math.abs(e.size - b.size) < b.size * 0.4 && b.x - (e.x + e.w) < b.size * 1.6 && b.x >= e.x })
    if (row) row.push(b)
    else lines.push([b])
  }
  return lines.map((l) => {
    const e = l[l.length - 1]
    return { text: l.map((b) => b.text.trim()).join(' '), x: (l[0].x + e.x + e.w) / 2 / v.width, y: l[0].y / v.height, size: l[0].size / Math.max(v.width, v.height) }
  })
}
const PLAN = /\b(PLAN|LAYOUT)\b/i
const NOT_PLAN = /\b(ELEVATIONS?|SECTIONS?|SCHEDULE|DETAILS?|INDEX|LEGEND|CONTENTS|COVER|NOTES|SITE PLAN|LOCATION PLAN|KEY PLAN)\b/i
export function kindOfText(t: string): SheetKind {
  if (/ELECTRIC|LIGHTING|POWER/i.test(t)) return 'Electrical'
  if (/PLUMB|DRAINAGE|SANITARY|WATER SUPPLY/i.test(t)) return 'Plumbing'
  if (/HVAC|DUCT|MECHANICAL|AIR ?CON/i.test(t)) return 'HVAC'
  if (/FIRE|SPRINKLER/i.test(t)) return 'Fire safety'
  if (/STRUCT|COLUMN|BEAM|SLAB|FOOTING|FOUNDATION/i.test(t)) return 'Structure'
  if (/CEILING|\bRCP\b/i.test(t)) return 'Ceiling'
  return 'Floor plan'
}
/** Lines that name a level, strongest first: a line that also says "plan" beats a bigger one that does not. */
const titlesOf = (lines: Line[]) =>
  lines.filter((l) => l.text.length < 90).map((l) => ({ ...l, levels: parseLevels(l.text), plan: PLAN.test(l.text) })).filter((l) => l.levels.length && (l.plan || /FLOOR|LEVEL|BASEMENT|TERRACE|ROOF/i.test(l.text)))
    .sort((a, b) => b.size * (b.plan ? 3 : 1) - a.size * (a.plan ? 3 : 1))

/* ---------- finding separate plans on one page */
/** Groups of ink with clear white space between them, as parts of the page. Exported for tests. */
export function findPlans(px: Uint8ClampedArray, W: number, H: number): Box[] {
  const CELL = Math.max(2, Math.round(Math.max(W, H) / 300))
  const w = Math.ceil(W / CELL), h = Math.ceil(H / CELL)
  const lum = (i: number) => px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11
  let dark = 0
  for (let i = 0; i < px.length; i += 64) if (lum(i) < 128) dark++
  const inverted = dark > px.length / 128
  const ink = new Uint8Array(w * h)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const l = lum((y * W + x) * 4); if (inverted ? l > 90 : l < 190) ink[Math.floor(y / CELL) * w + Math.floor(x / CELL)] = 1 }
  // connected pieces
  let bs: { x0: number; y0: number; x1: number; y1: number; n: number }[] = []
  const stack: number[] = []
  for (let s = 0; s < ink.length; s++) {
    if (ink[s] !== 1) continue
    const b = { x0: w, y0: h, x1: 0, y1: 0, n: 0 }
    ink[s] = 2
    stack.push(s)
    while (stack.length) {
      const q = stack.pop()!, x = q % w, y = (q - x) / w
      b.n++
      b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy
        if (X >= 0 && Y >= 0 && X < w && Y < h && ink[Y * w + X] === 1) { ink[Y * w + X] = 2; stack.push(Y * w + X) }
      }
    }
    bs.push(b)
  }
  // The border around the whole sheet is not a plan.
  bs = bs.filter((b) => !((b.x1 - b.x0 > w * 0.85 && b.y1 - b.y0 > h * 0.8) && b.n < (b.x1 - b.x0) * (b.y1 - b.y0) * 0.12))
  const gap = Math.max(w, h) * 0.022
  for (let again = true; again;) {
    again = false
    for (let i = 0; i < bs.length; i++) for (let j = bs.length - 1; j > i; j--) {
      const a = bs[i], b = bs[j]
      if (a.x0 - gap <= b.x1 && b.x0 - gap <= a.x1 && a.y0 - gap <= b.y1 && b.y0 - gap <= a.y1) {
        bs[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), n: a.n + b.n }
        bs.splice(j, 1)
        again = true
      }
    }
  }
  const area = (b: (typeof bs)[number]) => (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1)
  const top = Math.max(0, ...bs.map(area))
  const pad = 2
  return bs.filter((b) => area(b) > w * h * 0.05 && area(b) > top * 0.4 && (b.x1 - b.x0) / (b.y1 - b.y0 + 1) < 6 && (b.y1 - b.y0) / (b.x1 - b.x0 + 1) < 6)
    .map((b) => { const x = Math.max(0, b.x0 - pad), y = Math.max(0, b.y0 - pad); return { x: x / w, y: y / h, w: (Math.min(w, b.x1 + 1 + pad) - x) / w, h: (Math.min(h, b.y1 + 1 + pad) - y) / h } })
    // reading order: rows from the top, then left to right
    .sort((a, b) => (Math.abs(a.y - b.y) < Math.min(a.h, b.h) * 0.5 ? a.x - b.x : a.y - b.y))
}
const away = (l: Line, b: Box) => Math.hypot(Math.max(b.x - l.x, 0, l.x - b.x - b.w), Math.max(b.y - l.y, 0, l.y - b.y - b.h))

/* ---------- all together */
async function readPage(file: File, page: number, pages: number): Promise<PageRead> {
  const c = await pageCanvas(file, page, 1200)
  const lines = isPdf(file) ? await pageLines(await (await pdf(file)).getPage(page)) : []
  const titles = titlesOf(lines)
  const named = titles.filter((t) => t.plan)
  const head = named[0] ?? titles[0]
  const biggest = [...lines].filter((l) => l.text.length > 3 && l.text.length < 90).sort((a, b) => b.size - a.size)[0]
  const key = `${file.name}|${file.size}|${file.lastModified}|${page}`
  const single = pages === 1 ? baseName(file) : ''
  const notPlan = !named.length && lines.some((l) => NOT_PLAN.test(l.text) && l.size >= (biggest?.size ?? 0) * 0.6)

  const boxes = findPlans(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, c.width, c.height)
  const each = [...new Set(named.flatMap((t) => t.levels))]
  // With text, cut only when it names more than one level's plan. Without text (a scan), go by the picture.
  const split = boxes.length > 1 && (lines.length > 5 ? each.length > 1 && named.length > 1 : true) && !notPlan
  // A page listing many plans in small type and drawing none is a cover or index.
  const index = named.length >= 3 && boxes.length < 2 && named.every((t) => Math.abs(t.size - named[0].size) < named[0].size * 0.2)
  const wholeText = head?.text ?? single
  const whole: Sheet = {
    key, file, page, thumb: cut(c, undefined, 520, 0.75), title: index ? 'Drawing list' : head?.text ?? (notPlan ? biggest?.text : undefined),
    levels: index || notPlan ? [] : each.length > 1 && head ? (split ? [] : head.levels) : head?.levels ?? parseLevels(single),
    kind: kindOfText(wholeText), plan: !index && !notPlan,
  }
  // Each title goes to the nearest plan; a plan's title usually stands under it.
  const parts: Sheet[] = boxes.length > 1 ? boxes.map((box, i) => {
    const own = named.filter((t) => boxes.every((o) => o === box || away(t, box) <= away(t, o))).sort((a, b) => away(a, box) - away(b, box))[0]
    return { key: `${key}|${i}`, file, page, box, thumb: cut(c, box, 520, 0.8), title: own?.text, levels: own?.levels ?? [], kind: kindOfText(own?.text ?? wholeText), plan: true }
  }) : []
  return { key, file, page, pages, whole, parts, split }
}

/** Read every file, page by page. `onPage` is called as each is ready, so a long PDF fills in while it is being read. */
export async function readDrawings(files: File[], onPage: (p: PageRead) => void, progress: (text: string) => void, stopped: () => boolean = () => false): Promise<string[]> {
  const bad: string[] = []
  for (const f of files) {
    if (!canRead(f)) { bad.push(f.name); continue }
    try {
      const pages = isPdf(f) ? (await pdf(f)).numPages : 1
      for (let n = 1; n <= pages && !stopped(); n++) {
        progress(pages > 1 ? `Reading ${f.name}, page ${n} of ${pages}` : `Reading ${f.name}`)
        const p = await readPage(f, n, pages)
        if (!stopped()) onPage(p)
      }
    } catch { bad.push(f.name) }
  }
  return bad
}
/** The sheets a page gives, following its cut or whole choice. */
export const sheetsOf = (p: PageRead) => (p.split && p.parts.length ? p.parts : [p.whole])
