import * as maplibregl from 'maplibre-gl'
import type { EarthView } from '../../data/tickets'
import { SATELLITE_STYLE } from './earthStyle'

/**
 * Earth ticket snapshots. The creation frame is the map exactly as the user saw it when placing the ticket;
 * the completion frame re-renders the same map camera (centre, zoom, pitch, bearing, size) off-screen, so the
 * before / after pair lines up like the camera tickets' frames do. Both carry a pin at the ticket location.
 */

const MAX_SIDE = 1600

function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  const r = 9 * scale
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 6 * scale
  // drop shape: circle with a point at (x, y)
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.bezierCurveTo(x - r * 0.4, y - r * 1.1, x - r * 1.3, y - r * 1.6, x - r * 1.3, y - r * 2.3)
  ctx.arc(x, y - r * 2.3, r * 1.3, Math.PI, 0)
  ctx.bezierCurveTo(x + r * 1.3, y - r * 1.6, x + r * 0.4, y - r * 1.1, x, y)
  ctx.closePath()
  ctx.fillStyle = '#0A84FF'
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.lineWidth = 2 * scale
  ctx.strokeStyle = '#FFFFFF'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x, y - r * 2.3, r * 0.5, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.restore()
}

/** The map canvas with a pin drawn at the ticket location, as a JPEG data URL. */
function compose(map: maplibregl.Map, pin: { lat: number; lng: number }): string | null {
  const source = map.getCanvas()
  if (!source.width || !source.height) return null
  // keep the stored image small enough for the API (downscale high-DPI canvases)
  const k = Math.min(1, MAX_SIDE / Math.max(source.width, source.height))
  const out = document.createElement('canvas')
  out.width = Math.round(source.width * k)
  out.height = Math.round(source.height * k)
  const ctx = out.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(source, 0, 0, out.width, out.height)
  const ratio = out.width / Math.max(1, source.clientWidth || source.width)
  const p = map.project([pin.lng, pin.lat])
  drawPin(ctx, p.x * ratio, p.y * ratio, ratio)
  try {
    return out.toDataURL('image/jpeg', 0.85)
  } catch {
    return null
  }
}

/** Creation frame from the live map (the scene currently on screen). */
export function captureLiveEarth(map: maplibregl.Map, pin: { lat: number; lng: number }): { src: string | null; view: EarthView } {
  const c = map.getCenter()
  const canvas = map.getCanvas()
  const view: EarthView = {
    lat: c.lat,
    lng: c.lng,
    zoom: map.getZoom(),
    pitch: map.getPitch(),
    bearing: map.getBearing(),
    width: canvas.clientWidth || 1280,
    height: canvas.clientHeight || 720,
  }
  return { src: compose(map, pin), view }
}

/** Re-renders a stored map camera off-screen (completion frame, or a missing creation frame). */
export function renderEarthSnapshot(view: EarthView, pin: { lat: number; lng: number }, timeoutMs = 20000): Promise<string | null> {
  return renderEarth(view, pin, null, timeoutMs).then((r) => r.src)
}

/**
 * "Adjust view" for Earth tickets: the user zoomed / moved within the creation frame (zoom factor and the
 * chosen centre as a fraction of the frame). The map camera is moved to that point and zoom, rendered,
 * and the new camera returned so the completion frame repeats it.
 */
export function renderEarthAdjusted(
  view: EarthView,
  adjust: { zoom: number; u: number; v: number },
  pin: { lat: number; lng: number },
): Promise<{ src: string | null; view: EarthView }> {
  return renderEarth(view, pin, adjust)
}

function renderEarth(
  view: EarthView,
  pin: { lat: number; lng: number },
  adjust: { zoom: number; u: number; v: number } | null,
  timeoutMs = 20000,
): Promise<{ src: string | null; view: EarthView }> {
  return new Promise((resolve) => {
    const scale = Math.min(1, MAX_SIDE / Math.max(view.width, view.height))
    const w = Math.round(view.width * scale)
    const h = Math.round(view.height * scale)
    const host = document.createElement('div')
    host.style.cssText = `position:fixed;left:-20000px;top:0;width:${w}px;height:${h}px;pointer-events:none;opacity:0;`
    document.body.appendChild(host)
    let done = false
    let map: maplibregl.Map | null = null
    let result: EarthView = view
    const finish = (src: string | null) => {
      if (done) return
      done = true
      window.clearTimeout(timer)
      try {
        map?.remove()
      } catch {
        /* ignore */
      }
      host.remove()
      resolve({ src, view: result })
    }
    const timer = window.setTimeout(() => finish(map ? compose(map, pin) : null), timeoutMs)
    try {
      map = new maplibregl.Map({
        container: host,
        style: SATELLITE_STYLE,
        center: [view.lng, view.lat],
        // a smaller canvas shows less area at the same zoom; adjust so the framing matches
        zoom: view.zoom + Math.log2(scale),
        pitch: view.pitch,
        bearing: view.bearing,
        interactive: false,
        attributionControl: false,
        fadeDuration: 0,
        canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
      })
      const m = map
      if (adjust && (Math.abs(adjust.zoom - 1) > 1e-3 || Math.abs(adjust.u - 0.5) > 1e-3 || Math.abs(adjust.v - 0.5) > 1e-3)) {
        m.once('load', () => {
          const target = m.unproject([adjust.u * w, adjust.v * h])
          const zoom = view.zoom + Math.log2(Math.max(1, adjust.zoom))
          result = { ...view, lat: target.lat, lng: target.lng, zoom }
          m.jumpTo({ center: [target.lng, target.lat], zoom: zoom + Math.log2(scale) })
          m.once('idle', () => finish(compose(m, pin)))
        })
      } else {
        m.once('idle', () => finish(compose(m, pin)))
      }
    } catch {
      finish(null)
    }
  })
}
