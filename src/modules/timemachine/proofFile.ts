import { TOKENS } from '../../theme/graphite'
import { drawingPlace } from './projectData'
import type { Ticket } from '../../data/tickets'
import { behind, panoUrl, sightingPicture } from './evidencePics'
import { ROUND_SCRIPT, ROUND_VIEWER } from './proofViewer'
import { afterOf, ticketsOfWork } from './TicketRound'
import { getWalkState, momentOf } from './walkData'
import { counted, finding, fmtDay, itemPlace, longestGap, markIn, roomSightings, roomState, STAGE_LABEL, tradeLabel, VERDICT_LABEL, type Claim, type WorkItem } from './workData'

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** SHA-256 of the evidence, so a changed copy can be told from the original. It does not prove the camera's clock was right. */
export async function fingerprint(it: WorkItem, c: Claim) {
  const text = JSON.stringify({ item: it.id, claim: c.title, by: c.raisedBy, on: c.date, verdict: c.verdict, note: c.note ?? '', sightings: counted(it) })
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** A picture as text, so the saved file needs nothing else. */
async function inline(src: string, width: number) {
  try {
    const im = new Image()
    im.src = src
    await im.decode()
    const c = document.createElement('canvas'), k = Math.min(1, width / (im.naturalWidth || width))
    c.width = Math.round((im.naturalWidth || width) * k); c.height = Math.round((im.naturalHeight || width * 0.6) * k)
    const g = c.getContext('2d')!
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.75)
  } catch { return undefined }
}
/** The drawings with the latest place of each room on them. */
async function onDrawings(it: WorkItem) {
  const { drawings } = getWalkState()
  const rows = it.rooms.flatMap((r) => { const s = roomSightings(it, r).map((x) => markIn(x, r)).at(-1), b = s && behind(it, s); return s && b?.at && b.drawingId ? [{ s, at: b.at, id: b.drawingId }] : [] })
  const color = { none: TOKENS.data.neutral, active: TOKENS.status.info, done: TOKENS.status.success }
  return Promise.all([...new Set(rows.map((x) => x.id))].map(async (id) => {
    const d = drawings.find((x) => x.id === id)
    if (!d) return ''
    const place = drawingPlace(id), src = d.src && await inline(d.src, 1600)
    const back = src ? `<image href="${src}" width="1000" height="600"/>` : (d.rooms ?? []).map((q) => `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="none" stroke="#37474f" stroke-width="4"/><text x="${q.x + 10}" y="${q.y + 26}" font-size="18">${esc(q.name)}</text>`).join('')
    return `<figure><svg viewBox="0 0 1000 600" style="width:100%;border:1px solid #cfd8dc;border-radius:9px;background:#fff">${back}${rows.filter((x) => x.id === id).map((x) => `<circle cx="${x.at.x}" cy="${x.at.y}" r="12" fill="${color[x.s.stage]}" stroke="#fff" stroke-width="3"/>`).join('')}</svg><figcaption>${esc(place?.label ?? d.name)}. Each dot is the place a room was last seen from: green done, blue in progress, grey not started.</figcaption></figure>`
  }))
}

/** One file that opens anywhere without our software: the finding, room by room, every picture with its date, and what the record cannot show. */
export async function saveProof(it: WorkItem, c: Claim, tickets: Ticket[] = []) {
  const f = finding(it), pl = itemPlace(it), all = counted(it), gap = longestGap(it), id = await fingerprint(it, c)
  const plans = (await onDrawings(it)).filter(Boolean)
  // Every 360 picture once; the small pictures open it in the direction it was marked.
  const rounds = new Map<string, string>()
  const keep = async (pano?: string) => { if (!pano || rounds.has(pano)) return; rounds.set(pano, ''); const url = await panoUrl(pano), data = url && await inline(url, 2048); if (data) rounds.set(pano, data) }
  for (const s of all) await keep(behind(it, s).pano)
  const closed = ticketsOfWork(it, tickets).filter((x) => !x.open).flatMap((x) => { const v = afterOf(x.t); return v ? [{ ...x, v, pano: v.ref.pano ?? momentOf(v.ref.walkId, v.ref.i)?.pano }] : [] })
  for (const x of closed) await keep(x.pano)
  const keys = [...rounds.keys()]
  const open = (pano: string | undefined, yaw: number, pitch: number, text: string) => (pano && rounds.get(pano) ? ` class="r" tabindex="0" role="button" title="Look around in 360" data-p="${keys.indexOf(pano)}" data-y="${Math.round(yaw)}" data-v="${Math.round(pitch)}" data-t="${esc(text)}"` : '')
  const sample = all.some((s) => s.pano?.startsWith('/') || behind(it, s).pano?.startsWith('/'))
  // Pictures kept as files go into the proof too.
  const shots = new Map(await Promise.all([...new Set(all.map((s) => sightingPicture(it, s)))].map(async (src) => [src, src.startsWith('/') ? await inline(src, 960) ?? '' : src] as const)))
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.title)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;color:#1f292e;max-width:880px;margin:32px auto;padding:0 20px}h1{font-weight:400;font-size:28px;margin:0}h2{font-weight:500;font-size:18px;margin:28px 0 8px}.m{color:#546e7a}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}figure{margin:0;break-inside:avoid}img{width:100%;border-radius:9px;display:block}figcaption{font-size:13px;margin-top:4px}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:6px 8px;border-bottom:1px solid #cfd8dc}.w{display:grid;gap:12px}.b{background:#eef1f3;border-radius:9px;padding:14px 16px}code{font-size:12px;word-break:break-all}</style>
<h1>${esc(c.title)}</h1><p class="m">${esc(pl.project)} · ${esc(pl.level)} · ${tradeLabel(it.trade)}${it.contractor ? ` · ${esc(it.contractor)}` : ''}<br>Raised by ${esc(c.raisedBy)} on ${fmtDay(c.date)}</p>
${sample ? '<p class="b"><b>Demo file.</b> The 360 pictures are real photos, but of other buildings.</p>' : ''}
<h2>What the walks show</h2><div class="b"><b>${esc(f.head)}</b><br>${f.lines.map(esc).join('<br>')}</div>
<p><b>Decision:</b> ${VERDICT_LABEL[c.verdict]}${c.note ? ` · ${esc(c.note)}` : ''}</p>
<h2>Room by room</h2><table><tr><th>Room</th><th>Last seen</th><th>State</th></tr>${it.rooms.map((r) => { const s = roomState(it, r); return `<tr><td>${esc(r)}</td><td>${fmtDay(s.seen?.date)}</td><td>${s.seen ? STAGE_LABEL[s.stage] : 'Never seen'}</td></tr>` }).join('')}</table>
${plans.length ? `<h2>Where it was seen, on the drawing</h2>${plans.join('')}` : ''}
<h2>Every sighting, oldest first</h2><p class="m">Click a picture to look around the whole room in 360.</p><div class="g">${all.map((s) => `<figure><img src="${shots.get(sightingPicture(it, s))}" alt=""${open(behind(it, s).pano, s.yaw ?? behind(it, s).at?.heading ?? 0, s.pitch ?? -5, `${fmtDay(s.date)} · ${s.room} · ${STAGE_LABEL[s.stage]}`)}><figcaption><b>${fmtDay(s.date)}</b> · ${esc(s.room)} · ${STAGE_LABEL[s.stage]}${s.note ? `<br>${esc(s.note)}` : ''}<br><span class="m">${s.walkId ? `Walk ${esc(s.walkId)}${s.i !== undefined ? `, view ${s.i}` : ''}` : 'Walk not linked'} · ${s.suggested ? 'marked by AI, not checked by a person' : `marked by ${esc(s.by)}`}</span></figcaption></figure>`).join('')}</div>
${closed.length ? `<h2>Tickets closed about this work</h2><div class="g">${closed.map((x) => `<figure>${x.v.still || rounds.get(x.pano ?? '') ? `<img src="${x.v.still || rounds.get(x.pano!)}" alt=""${open(x.pano, x.v.ref.yaw, x.v.ref.pitch, x.t.title)}>` : ''}<figcaption><b>${esc(x.t.title)}</b> · closed ${fmtDay(x.t.completedAt ?? x.t.updatedAt)}<br><span class="m">After picture of ${fmtDay(x.v.ref.date)}</span></figcaption></figure>`).join('')}</div>` : ''}
<h2>What this record cannot show</h2><ul>${gap ? `<li>The longest time without a walk was ${gap.days} days, ${fmtDay(gap.from)} to ${fmtDay(gap.to)}.</li>` : ''}<li>Work after ${fmtDay(all.at(-1)?.date)}.</li><li>Quality or hidden faults. Pictures show that work was there, not that it was done well.</li></ul>
<p class="m">Made ${new Date().toLocaleString()} · Evidence fingerprint (SHA-256)<br><code>${id}</code></p>${ROUND_VIEWER}<script type="application/json" id="rounds">${JSON.stringify([...rounds.values()])}</script>${ROUND_SCRIPT}</html>`
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
  a.download = `Proof ${c.title.replace(/[^\p{L}\p{N} _-]+/gu, '')}.html`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
