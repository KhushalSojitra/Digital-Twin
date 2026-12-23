import { samplePicture } from './workPictures'
import { counted, finding, fmtDay, itemPlace, longestGap, roomState, STAGE_LABEL, tradeLabel, VERDICT_LABEL, type Claim, type Sighting, type WorkItem } from './workData'

export const sightingPicture = (it: WorkItem, s: Sighting) => s.thumb ?? samplePicture(it.trade, s.stage)
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** SHA-256 of the evidence, so a changed copy can be told from the original. It does not prove the camera's clock was right. */
export async function fingerprint(it: WorkItem, c: Claim) {
  const text = JSON.stringify({ item: it.id, claim: c.title, by: c.raisedBy, on: c.date, verdict: c.verdict, note: c.note ?? '', sightings: counted(it) })
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** One file that opens anywhere without our software: the finding, room by room, every picture with its date, and what the record cannot show. */
export async function saveProof(it: WorkItem, c: Claim) {
  const f = finding(it), pl = itemPlace(it), all = counted(it), gap = longestGap(it), id = await fingerprint(it, c)
  const sample = all.some((s) => !s.thumb)
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.title)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;color:#1f292e;max-width:880px;margin:32px auto;padding:0 20px}h1{font-weight:400;font-size:28px;margin:0}h2{font-weight:500;font-size:18px;margin:28px 0 8px}.m{color:#546e7a}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}figure{margin:0;break-inside:avoid}img{width:100%;border-radius:9px;display:block}figcaption{font-size:13px;margin-top:4px}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:6px 8px;border-bottom:1px solid #cfd8dc}.b{background:#eef1f3;border-radius:9px;padding:14px 16px}code{font-size:12px;word-break:break-all}</style>
<h1>${esc(c.title)}</h1><p class="m">${esc(pl.project)} · ${esc(pl.level)} · ${tradeLabel(it.trade)}${it.contractor ? ` · ${esc(it.contractor)}` : ''}<br>Raised by ${esc(c.raisedBy)} on ${fmtDay(c.date)}</p>
${sample ? '<p class="b"><b>Demo file.</b> Pictures marked "Sample picture" are drawings, not site photos.</p>' : ''}
<h2>What the walks show</h2><div class="b"><b>${esc(f.head)}</b><br>${f.lines.map(esc).join('<br>')}</div>
<p><b>Decision:</b> ${VERDICT_LABEL[c.verdict]}${c.note ? ` · ${esc(c.note)}` : ''}</p>
<h2>Room by room</h2><table><tr><th>Room</th><th>Last seen</th><th>State</th></tr>${it.rooms.map((r) => { const s = roomState(it, r); return `<tr><td>${esc(r)}</td><td>${fmtDay(s.seen?.date)}</td><td>${s.seen ? STAGE_LABEL[s.stage] : 'Never seen'}</td></tr>` }).join('')}</table>
<h2>Every sighting, oldest first</h2><div class="g">${all.map((s) => `<figure><img src="${sightingPicture(it, s)}" alt=""><figcaption><b>${fmtDay(s.date)}</b> · ${esc(s.room)} · ${STAGE_LABEL[s.stage]}${s.note ? `<br>${esc(s.note)}` : ''}<br><span class="m">${s.walkId ? `Walk ${esc(s.walkId)}${s.i !== undefined ? `, view ${s.i}` : ''}` : 'Walk not linked'} · ${s.suggested ? 'marked by AI, not checked by a person' : `marked by ${esc(s.by)}`}</span></figcaption></figure>`).join('')}</div>
<h2>What this record cannot show</h2><ul>${gap ? `<li>The longest time without a walk was ${gap.days} days, ${fmtDay(gap.from)} to ${fmtDay(gap.to)}.</li>` : ''}<li>Work after ${fmtDay(all.at(-1)?.date)}.</li><li>Quality or hidden faults. Pictures show that work was there, not that it was done well.</li></ul>
<p class="m">Made ${new Date().toLocaleString()} · Evidence fingerprint (SHA-256)<br><code>${id}</code></p></html>`
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
  a.download = `Proof ${c.title.replace(/[^\p{L}\p{N} _-]+/gu, '')}.html`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
