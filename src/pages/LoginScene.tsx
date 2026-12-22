import { useEffect, useRef } from 'react'
import { LAND_DOTS } from '../data/landDots'
import { TOKENS } from '../theme/graphite'

/**
 * "Run your whole business in one place", in four seconds: the globe turns and six sites light up, each opening to
 * one thing the product brings together. After that the scene stays and only its small parts keep moving.
 * Drawn in code on one canvas: no video file, no library, works offline.
 */
const W = 600
const H = 560
const GLOBE = { x: 300, y: 280, r: 122 }
const CARD = { w: 156, h: 122 }
/** The small scenes are drawn on a 176 x 104 sheet and scaled to the card. */
const SHEET = 176
const LOOP = 4
/** The finished scene, for people who asked their system for less motion. */
const STILL = 7.9

const C = TOKENS.overlay
const RAD = Math.PI / 180
const clamp = (v: number) => Math.max(0, Math.min(1, v))
/** 0 to 1 between two moments, easing out. */
const ease = (t: number, from: number, to: number) => 1 - (1 - clamp((t - from) / (to - from))) ** 3

type Ctx = CanvasRenderingContext2D
interface Site { lon: number; lat: number; row: 0 | 1 | 2; right?: boolean; label: string; draw: (c: Ctx, t: number) => void }

const SITES: Site[] = [
  { lon: 38, lat: 40, row: 0, label: 'Live cameras', draw: camera },
  { lon: 90, lat: 42, row: 0, right: true, label: 'Site walks', draw: walk },
  { lon: 40, lat: 16, row: 1, label: '360° cameras', draw: around },
  { lon: 78, lat: 20, row: 1, right: true, label: 'Inspections', draw: inspection },
  { lon: 34, lat: -16, row: 2, label: 'Automation', draw: automation },
  { lon: 103, lat: 2, row: 2, right: true, label: 'Integrations', draw: integrations },
]
const FIRST = 0.6
const STEP = 0.4

function project(lon: number, lat: number, turn: number) {
  const tilt = 16 * RAD
  const a = (lon - turn) * RAD
  const b = lat * RAD
  const x = Math.cos(b) * Math.sin(a)
  const y = Math.cos(tilt) * Math.sin(b) - Math.sin(tilt) * Math.cos(b) * Math.cos(a)
  const z = Math.sin(tilt) * Math.sin(b) + Math.cos(tilt) * Math.cos(b) * Math.cos(a)
  return { x: GLOBE.x + x * GLOBE.r, y: GLOBE.y - y * GLOBE.r, z }
}

function line(c: Ctx, pts: number[], part = 1) {
  let total = 0
  for (let i = 2; i < pts.length; i += 2) total += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1])
  let left = total * part
  let x = pts[0]
  let y = pts[1]
  let angle = 0
  c.beginPath()
  c.moveTo(x, y)
  for (let i = 2; i < pts.length && left > 0; i += 2) {
    const dx = pts[i] - pts[i - 2]
    const dy = pts[i + 1] - pts[i - 1]
    const d = Math.hypot(dx, dy)
    const k = Math.min(1, left / d)
    x = pts[i - 2] + dx * k
    y = pts[i - 1] + dy * k
    angle = Math.atan2(dy, dx)
    c.lineTo(x, y)
    left -= d
  }
  c.stroke()
  return { x, y, angle }
}

function circle(c: Ctx, x: number, y: number, r: number, fill?: string, stroke?: string) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  if (fill) { c.fillStyle = fill; c.fill() }
  if (stroke) { c.strokeStyle = stroke; c.stroke() }
}

/** A building going up, a tower crane, and a CCTV camera sweeping over them. */
function camera(c: Ctx, t: number) {
  c.lineWidth = 1.5
  c.strokeStyle = C.line
  for (let f = 0; f < 4; f++) {
    c.globalAlpha = ease(t, 0.1 + f * 0.12, 0.4 + f * 0.12)
    c.strokeRect(84, 84 - f * 15, 46, 15)
    line(c, [99, 84 - f * 15, 99, 99 - f * 15])
    line(c, [115, 84 - f * 15, 115, 99 - f * 15])
  }
  c.globalAlpha = 1
  line(c, [148, 99, 148, 20])
  line(c, [158, 24, 96, 24])
  const load = 104 + 10 * Math.sin((t / LOOP) * Math.PI * 2)
  line(c, [load, 24, load, 33])
  line(c, [14, 99, 164, 99])
  // camera on its pole
  line(c, [26, 99, 26, 42])
  const angle = (14 + 13 * Math.sin((t / LOOP) * Math.PI * 2)) * RAD
  c.save()
  c.translate(26, 40)
  c.rotate(angle)
  const beam = c.createLinearGradient(12, 0, 120, 0)
  beam.addColorStop(0, C.info)
  beam.addColorStop(1, 'transparent')
  c.fillStyle = beam
  c.globalAlpha = 0.45
  c.beginPath()
  c.moveTo(14, 0)
  c.lineTo(122, -26)
  c.lineTo(122, 30)
  c.fill()
  c.globalAlpha = 1
  c.fillStyle = C.text
  c.beginPath()
  c.roundRect(-9, -5.5, 24, 11, 3)
  c.fill()
  c.restore()
  if (t % 1 < 0.6) circle(c, 18, 16, 3.5, C.danger)
}

/** A floor plan with the walked path being drawn, and the 360 view at its end. */
function walk(c: Ctx, t: number) {
  c.lineWidth = 1.5
  c.strokeStyle = C.line
  c.strokeRect(16, 14, 144, 86)
  line(c, [68, 14, 68, 40])
  line(c, [68, 56, 68, 100])
  line(c, [68, 64, 100, 64])
  line(c, [116, 64, 160, 64])
  line(c, [112, 14, 112, 30])
  line(c, [112, 46, 112, 64])
  c.lineWidth = 2.5
  c.strokeStyle = C.info
  c.lineJoin = 'round'
  const at = line(c, [32, 88, 32, 48, 90, 48, 90, 38, 138, 38, 138, 54, 108, 54, 108, 84, 146, 84], clamp((t % LOOP) / (LOOP - 0.8)))
  c.fillStyle = C.info
  c.globalAlpha = 0.4
  c.beginPath()
  c.moveTo(at.x, at.y)
  c.arc(at.x, at.y, 22, at.angle - 0.5, at.angle + 0.5)
  c.fill()
  c.globalAlpha = 1
  c.lineWidth = 2
  circle(c, at.x, at.y, 5, TOKENS.data.path, C.text)
}

/** A checklist: two points pass, one issue is raised, then fixed. */
function inspection(c: Ctx, t: number) {
  const now = t % LOOP
  for (let i = 0; i < 3; i++) {
    const y = 26 + i * 30
    const on = ease(t, 0.15 + i * 0.15, 0.5 + i * 0.15)
    const issue = i === 1
    const fixed = !issue || now > 1.5
    const seen = issue ? now > 0.5 : true
    c.globalAlpha = on
    c.fillStyle = C.control
    c.beginPath()
    c.roundRect(44, y - 4, i === 1 ? 106 : i === 0 ? 88 : 72, 8, 4)
    c.fill()
    const pop = issue ? 1 + 0.35 * (1 - ease(now, fixed ? 1.5 : 0.5, fixed ? 1.9 : 0.9)) : 1
    circle(c, 26, y, 9 * (seen ? pop : 1), !seen ? C.control : fixed ? C.ok : C.danger)
    if (seen) {
      c.strokeStyle = TOKENS.data.ink
      c.lineWidth = 2
      c.lineCap = 'round'
      if (fixed) line(c, [22, y + 0.5, 25, y + 3.5, 30.5, y - 3])
      else {
        line(c, [26, y - 4.5, 26, y + 0.5])
        circle(c, 26, y + 4.2, 1.2, TOKENS.data.ink)
      }
      c.lineCap = 'butt'
    }
  }
  c.globalAlpha = 1
}

/** A 360 camera on its pole, looking all the way round. */
function around(c: Ctx, t: number) {
  const x = 88
  const y = 66
  const a = (t / LOOP) * Math.PI * 2
  c.save()
  c.translate(x, y)
  c.scale(1, 0.42)
  c.lineWidth = 2
  circle(c, 0, 0, 68, undefined, C.line)
  circle(c, 0, 0, 40, undefined, C.control)
  c.fillStyle = C.info
  c.globalAlpha = 0.45
  c.beginPath()
  c.moveTo(0, 0)
  c.arc(0, 0, 68, a - 0.45, a + 0.45)
  c.fill()
  c.globalAlpha = 1
  c.restore()
  c.lineWidth = 1.5
  c.strokeStyle = C.line
  line(c, [x, y, x, 34])
  c.lineWidth = 3
  circle(c, x, 25, 10, C.text, TOKENS.light.header)
  circle(c, x + 5 * Math.cos(a), 25, 3.5, TOKENS.data.path)
}

/** Something happens, a rule runs, the job is done: no one presses anything. */
function automation(c: Ctx, t: number) {
  const xs = [30, 88, 146]
  const y = 54
  const k = clamp((t % LOOP) / 2.6)
  c.lineWidth = 2
  c.strokeStyle = C.line
  line(c, [xs[0], y, xs[2], y])
  c.strokeStyle = C.info
  line(c, [xs[0], y, xs[2], y], k)
  xs.forEach((x, i) => {
    const on = k >= i / 2
    c.lineWidth = 2
    circle(c, x, y, 18, on ? (i === 2 ? C.ok : C.info) : TOKENS.light.textSecondary, TOKENS.light.header)
    c.fillStyle = TOKENS.data.ink
    c.strokeStyle = TOKENS.data.ink
    if (i === 0) {
      c.beginPath()
      ;[[2, -11], [-7, 2], [-1, 2], [-2, 11], [7, -2], [1, -2]].forEach(([dx, dy]) => c.lineTo(x + dx, y + dy))
      c.fill()
    } else if (i === 1) {
      const turn = on ? t * 1.2 : 0
      c.lineWidth = 3.5
      for (let n = 0; n < 8; n++) {
        const g = turn + (n * Math.PI) / 4
        line(c, [x + 6 * Math.cos(g), y + 6 * Math.sin(g), x + 10.5 * Math.cos(g), y + 10.5 * Math.sin(g)])
      }
      c.lineWidth = 3
      circle(c, x, y, 6, undefined, TOKENS.data.ink)
    } else {
      c.lineWidth = 2.5
      line(c, [x - 7, y + 1, x - 2, y + 6, x + 7, y - 5])
    }
  })
}

/** Other companies' tools (messages, documents, calendar, tickets) feeding into the product. */
function integrations(c: Ctx, t: number) {
  const hub = { x: 88, y: 54 }
  const ends = [[28, 26], [148, 26], [28, 82], [148, 82]]
  ends.forEach(([x, y], i) => {
    c.lineWidth = 1.5
    c.strokeStyle = C.line
    line(c, [x, y, hub.x, hub.y])
    const k = (t / 2 + i / 4) % 1
    // in from one side, out to the other: the data goes both ways
    const m = i % 2 ? 1 - k : k
    circle(c, x + (hub.x - x) * m, y + (hub.y - y) * m, 3, C.info)
    c.fillStyle = TOKENS.light.textSecondary
    c.beginPath()
    c.roundRect(x - 16, y - 14, 32, 28, 6)
    c.fill()
    c.strokeStyle = C.text
    c.beginPath()
    if (i === 0) { c.roundRect(x - 9, y - 7, 18, 11, 3); c.moveTo(x - 4, y + 4); c.lineTo(x - 4, y + 9); c.lineTo(x + 1, y + 4) }
    if (i === 1) { c.rect(x - 7, y - 9, 14, 18); c.moveTo(x - 3.5, y - 3); c.lineTo(x + 3.5, y - 3); c.moveTo(x - 3.5, y + 2); c.lineTo(x + 3.5, y + 2) }
    if (i === 2) { c.rect(x - 8, y - 6, 16, 14); c.moveTo(x - 8, y - 1); c.lineTo(x + 8, y - 1); c.moveTo(x - 4, y - 9); c.lineTo(x - 4, y - 5); c.moveTo(x + 4, y - 9); c.lineTo(x + 4, y - 5) }
    if (i === 3) { c.roundRect(x - 10, y - 6, 20, 12, 2); c.moveTo(x + 3, y - 6); c.lineTo(x + 3, y + 6) }
    c.stroke()
  })
  // the emblem's five sides
  c.beginPath()
  for (let n = 0; n < 5; n++) {
    const a = -Math.PI / 2 + (n * Math.PI * 2) / 5
    c.lineTo(hub.x + 21 * Math.cos(a), hub.y + 21 * Math.sin(a))
  }
  c.closePath()
  c.fillStyle = C.info
  c.fill()
  circle(c, hub.x, hub.y, 8, TOKENS.data.path, C.text)
}

function draw(c: Ctx, t: number) {
  c.clearRect(-W, -H, 3 * W, 3 * H)
  const turn = 66 - 80 * (1 - ease(t, 0, 1.3)) + 4 * Math.sin((Math.max(0, t - 1.3) / 12) * Math.PI * 2)

  // globe
  const ball = c.createRadialGradient(GLOBE.x - 42, GLOBE.y - 50, 20, GLOBE.x, GLOBE.y, GLOBE.r)
  ball.addColorStop(0, TOKENS.light.textSecondary)
  ball.addColorStop(1, TOKENS.light.header)
  c.lineWidth = 1
  circle(c, GLOBE.x, GLOBE.y, GLOBE.r, undefined, C.line)
  circle(c, GLOBE.x, GLOBE.y, GLOBE.r, undefined)
  c.fillStyle = ball
  c.fill()
  c.strokeStyle = C.control
  circle(c, GLOBE.x, GLOBE.y, GLOBE.r + 14, undefined, C.control)
  c.fillStyle = C.text
  for (let i = 0; i < LAND_DOTS.length; i += 2) {
    const p = project(LAND_DOTS[i], LAND_DOTS[i + 1], turn)
    if (p.z <= 0.05) continue
    c.globalAlpha = 0.15 + 0.6 * p.z
    c.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4)
  }
  c.globalAlpha = 1

  SITES.forEach((s, i) => {
    const at = FIRST + i * STEP
    const pin = ease(t, at, at + 0.35)
    if (pin <= 0) return
    const p = project(s.lon, s.lat, turn)
    const link = ease(t, at + 0.1, at + 0.45)
    const open = ease(t, at + 0.3, at + 0.75)
    const side = s.right ? 1 : -1
    const card = { x: s.right ? W - CARD.w : 0, y: (s.row * (H - CARD.h)) / 2 }
    const edge = { x: s.right ? card.x : CARD.w, y: card.y + CARD.h / 2 }

    c.strokeStyle = C.info
    c.lineWidth = 1.25
    if (link > 0) line(c, [p.x, p.y, edge.x - side * (s.row === 1 ? 0 : 26), edge.y, edge.x, edge.y], link)
    const pulse = ((t - at) % 2) / 2
    c.globalAlpha = 0.5 * (1 - pulse)
    circle(c, p.x, p.y, 4 + 14 * pulse, C.info)
    c.globalAlpha = pin
    c.lineWidth = 2
    circle(c, p.x, p.y, 5, TOKENS.data.path, C.text)
    c.globalAlpha = 1

    if (open <= 0) return
    c.save()
    c.globalAlpha = open
    c.translate(card.x + side * 10 * (1 - open), card.y)
    c.fillStyle = TOKENS.light.header
    c.beginPath()
    c.roundRect(0, 0, CARD.w, CARD.h, TOKENS.radius.lg)
    c.fill()
    c.fillStyle = C.text
    c.font = `400 13px ${TOKENS.font.body}`
    c.textAlign = 'center'
    c.fillText(s.label, CARD.w / 2, CARD.h - 12)
    if (open > 0.5) {
      c.scale(CARD.w / SHEET, CARD.w / SHEET)
      s.draw(c, t - at - 0.45)
    }
    c.restore()
  })
}

export function LoginScene() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const c = canvas?.getContext('2d')
    if (!canvas || !c) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let last = 0
    let time = 0
    const paint = () => {
      const { width, height } = canvas
      const k = Math.min(width / W, height / H)
      c.setTransform(k, 0, 0, k, (width - W * k) / 2, (height - H * k) / 2)
      draw(c, calm.matches ? STILL : time)
    }
    // About 30 pictures a second is enough; a hidden tab gets none.
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < 30) return
      time += Math.min(0.1, (now - last) / 1000)
      last = now
      paint()
    }
    const start = () => {
      cancelAnimationFrame(frame)
      // On a small screen the panel is hidden: nothing to draw.
      if (!canvas.width || !canvas.height) return
      paint()
      if (!calm.matches) frame = requestAnimationFrame(tick)
    }
    const size = new ResizeObserver(() => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = canvas.clientWidth * dpr
      canvas.height = canvas.clientHeight * dpr
      start()
    })
    size.observe(canvas)
    calm.addEventListener('change', start)
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      calm.removeEventListener('change', start)
    }
  }, [])
  return <canvas ref={ref} role="img" aria-label="A globe of sites joined to live cameras, 360 degree cameras, site walks, inspections, automation and integrations" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
}
