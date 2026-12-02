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
  return new Promise((resolve) => {
    const scale = Math.min(1, MAX_SIDE / Math.max(view.width, view.height))
    const host = document.createElement('div')
    host.style.cssText = `position:fixed;left:-20000px;top:0;width:${Math.round(view.width * scale)}px;height:${Math.round(view.height * scale)}px;pointer-events:none;opacity:0;`
    document.body.appendChild(host)
    let done = false
    let map: maplibregl.Map | null = null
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
      resolve(src)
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
      map.once('idle', () => finish(map ? compose(map, pin) : null))
      map.on('error', () => {
        /* tile errors are reported by the idle / timeout path */
      })
    } catch {
      finish(null)
    }
  })
}
