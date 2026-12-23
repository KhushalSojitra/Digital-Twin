import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabaseClient'

/**
 * Sleep when nobody is using the app (Khushal, 23 Dec: Vercel Hobby plan; an idle prototype must not make any call).
 *
 * Asleep = no mouse, key or touch for 3 minutes, or the tab hidden for 1 minute. The live connection is then closed, so its
 * heartbeat and token renewals stop too. The first movement, or coming back to the tab, opens it again and catches up.
 */
const IDLE_MS = 3 * 60_000
const HIDDEN_MS = 60_000

let awake = true
let last = Date.now()
let timer: number | undefined
const subs = new Set<(on: boolean) => void>()
export const isAwake = () => awake
/** Told when the app falls asleep and when it wakes. */
export function onAwake(f: (on: boolean) => void): () => void { subs.add(f); return () => { subs.delete(f) } }
const tell = (on: boolean) => { if (awake === on) return; awake = on; subs.forEach((f) => f(on)) }

function check() {
  const left = last + (document.visibilityState === 'hidden' ? HIDDEN_MS : IDLE_MS) - Date.now()
  if (left <= 0) { timer = undefined; tell(false) } else timer = window.setTimeout(check, left)
}
function used() {
  if (awake && timer !== undefined && Date.now() - last < 1000) return
  last = Date.now()
  if (timer === undefined) timer = window.setTimeout(check, IDLE_MS)
  tell(true)
}
if (typeof window !== 'undefined') {
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(e, used, { passive: true, capture: true })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { used(); return }
    if (!awake) return
    last = Date.now()
    window.clearTimeout(timer)
    timer = window.setTimeout(check, HIDDEN_MS)
  })
  timer = window.setTimeout(check, IDLE_MS)
}

let count = 0
/**
 * A live subscription that exists only while the app is in use. `open` gets a fresh channel, adds what it listens to and
 * subscribes; on SUBSCRIBED it should catch up, because changes made during the sleep were not received.
 */
export function keepLive(name: string, open: (channel: RealtimeChannel) => void): () => void {
  let channel: RealtimeChannel | null = null
  // Its own name each time: an old channel of the same name may still be closing.
  const start = () => { channel = supabase.channel(`${name}-${++count}`); open(channel) }
  const stop = () => { if (channel) void supabase.removeChannel(channel); channel = null }
  const off = onAwake((on) => (on ? start() : stop()))
  if (awake) start()
  return () => { off(); stop() }
}
