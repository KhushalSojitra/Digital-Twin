import { useEffect, useRef } from 'react'
import { LAND_DOTS } from '../data/landDots'
import { TOKENS } from '../theme/graphite'

/**
 * What the product does, in four seconds: the globe turns, three sites light up, and each opens to a camera
 * on site, a 360 walk and an inspection. After that the scene stays and only its small parts keep moving.
 * Drawn in code on one canvas: no video file, no library, works offline.
 */
const W = 600
const H = 560
const GLOBE = { x: 300, y: 262, r: 148 }
const CARD = { w: 176, h: 132 }
const LOOP = 4
/** The finished scene, for people who asked their system for less motion. */
const STILL = 7.9

const C = TOKENS.overlay
const RAD = Math.PI / 180
const clamp = (v: number) => Math.max(0, Math.min(1, v))
/** 0 to 1 between two moments, easing out. */
const ease = (t: number, from: number, to: number) => 1 - (1 - clamp((t - from) / (to - from))) ** 3

type Ctx = CanvasRenderingContext2D
interface Site { lon: number; lat: number; at: number; card: { x: number; y: number }; label: string; draw: (c: Ctx, t: number) => void }

const SITES: Site[] = [
  { lon: 47, lat: 25, at: 0.8, card: { x: 0, y: 8 }, label: 'Live cameras', draw: camera },
  { lon: 78, lat: 28, at: 1.4, card: { x: W - CARD.w, y: 8 }, label: 'Site walks', draw: walk },
  { lon: 80, lat: 8, at: 2, card: { x: (W - CARD.w) / 2, y: H - CARD.h - 4 }, label: 'Inspections', draw: inspection },
]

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

function draw(c: Ctx, t: number) {
  c.clearRect(-W, -H, 3 * W, 3 * H)
  const turn = 62 - 80 * (1 - ease(t, 0, 1.3)) + 5 * Math.sin((Math.max(0, t - 1.3) / 12) * Math.PI * 2)

  // globe
  const ball = c.createRadialGradient(GLOBE.x - 50, GLOBE.y - 60, 20, GLOBE.x, GLOBE.y, GLOBE.r)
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

  for (const s of SITES) {
    const pin = ease(t, s.at, s.at + 0.35)
    if (pin <= 0) continue
    const p = project(s.lon, s.lat, turn)
    const link = ease(t, s.at + 0.15, s.at + 0.5)
    const open = ease(t, s.at + 0.35, s.at + 0.8)
    const below = s.card.y > GLOBE.y
    const end = { x: s.card.x + CARD.w / 2, y: below ? s.card.y : s.card.y + CARD.h }

    c.strokeStyle = C.info
    c.lineWidth = 1.25
    if (link > 0) line(c, [p.x, p.y, end.x, p.y + (end.y - p.y) * 0.55, end.x, end.y], link)
    const pulse = ((t - s.at) % 2) / 2
    c.globalAlpha = 0.5 * (1 - pulse)
    circle(c, p.x, p.y, 5 + 16 * pulse, C.info)
    c.globalAlpha = pin
    c.lineWidth = 2
    circle(c, p.x, p.y, 5.5, TOKENS.data.path, C.text)
    c.globalAlpha = 1

    if (open <= 0) continue
    c.save()
    c.globalAlpha = open
    c.translate(s.card.x, s.card.y + (below ? 1 : -1) * 10 * (1 - open))
    c.fillStyle = TOKENS.light.header
    c.beginPath()
    c.roundRect(0, 0, CARD.w, CARD.h, TOKENS.radius.lg)
    c.fill()
    c.fillStyle = C.text
    c.font = `400 13px ${TOKENS.font.body}`
    c.textAlign = 'center'
    c.fillText(s.label, CARD.w / 2, CARD.h - 11)
    if (open > 0.5) s.draw(c, t - s.at - 0.5)
    c.restore()
  }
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
  return <canvas ref={ref} role="img" aria-label="Construction sites on a globe, each with live cameras, 360 site walks and inspections" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
}
