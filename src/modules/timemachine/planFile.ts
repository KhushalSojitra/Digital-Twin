import { allLevels, type Project } from './projectData'
import { levelKey } from './levelNames'
import { tradesOf } from './workData'

export interface PlanRow { /** Row number in the file. */ row: number; text: string; levelId?: string; trade?: string; contractor?: string; start?: string; finish?: string; problem?: string; /** Dates were typed as text, so day and month may be swapped. */ typed?: boolean }
const HEAD = {
  building: /^(building|tower|block|wing)/i,
  floor: /^(floor|level|storey|story)/i,
  work: /^(work|activity|task|trade|item)/i,
  contractor: /^(contractor|vendor|agency|sub.?contractor|company)/i,
  start: /\b(start|begin|from)/i,
  finish: /\b(finish|end|complet|until|to\b)/i,
}
type Field = keyof typeof HEAD
const iso = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null }

/** A cell as a day. `null` = something is there but it is not a date. */
function toDay(v: unknown, monthFirst: boolean): { day?: string | null; typed?: boolean } {
  if (v === undefined || v === null || v === '') return {}
  if (typeof v === 'number') return v > 20000 && v < 80000 ? { day: new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10) } : { day: null }
  const s = String(v).trim()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return { day: iso(+m[1], +m[2], +m[3]) }
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/)
  if (m) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return { day: monthFirst ? iso(y, +m[1], +m[2]) : iso(y, +m[2], +m[1]), typed: true } }
  m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[A-Za-z]*[ ,-]+(\d{2,4})$/)
  if (m) { const mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()); return { day: mo >= 0 && mo % 3 === 0 ? iso(+m[3] < 100 ? 2000 + +m[3] : +m[3], mo / 3 + 1, +m[1]) : null } }
  return { day: null }
}

/** Reads an Excel or CSV file of planned dates and says, row by row, what it means for this site. Nothing is saved here. */
export async function readPlanFile(data: ArrayBuffer, p: Project, monthFirst: boolean): Promise<PlanRow[]> {
  const XLSX = await import('xlsx')
  const book = XLSX.read(data, { type: 'array', raw: true })
  const sheet = book.Sheets[book.SheetNames[0]]
  const grid = sheet ? (XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' }) as unknown[][]) : []
  const cols: Partial<Record<Field, number>> = {}
  const top = grid.slice(0, 15).findIndex((r) => {
    const found = (f: Field) => r.findIndex((c) => HEAD[f].test(String(c).trim()))
    if (found('floor') < 0 || found('work') < 0) return false
    ;(Object.keys(HEAD) as Field[]).forEach((f) => { const i = found(f); if (i >= 0) cols[f] = i })
    return true
  })
  if (top < 0) throw new Error('No heading row found. The file needs columns named Floor and Work, and Start or Finish. Download the Excel from the ⋮ menu to see an example.')
  if (cols.start === undefined && cols.finish === undefined && cols.contractor === undefined) throw new Error('The file has no Start, Finish or Contractor column.')
  const levels = allLevels(p), trades = tradesOf(p.id)
  const seen = new Set<string>()
  return grid.slice(top + 1).flatMap((r, n): PlanRow[] => {
    const cell = (f: Field) => (cols[f] === undefined ? '' : r[cols[f]!])
    const word = (f: Field) => String(cell(f) ?? '').trim()
    if (!r.some((c) => String(c).trim())) return []
    const out: PlanRow = { row: top + n + 2, text: [word('building'), word('floor'), word('work')].filter(Boolean).join(' · ') || 'Empty', contractor: word('contractor') || undefined }
    const no = (problem: string) => [{ ...out, problem }]
    const b = word('building').toLowerCase()
    const hits = levels.filter((x) => levelKey(x.l.name) === levelKey(word('floor')) && (!b || x.b.name.toLowerCase() === b))
    if (!hits.length) return no(b && !p.buildings.some((x) => x.name.toLowerCase() === b) ? 'No such building here' : 'No such floor here')
    if (hits.length > 1) return no('More than one building has this floor: add the building')
    const w = word('work').toLowerCase()
    const trade = trades.find((t) => t.label.toLowerCase() === w) ?? trades.find((t) => t.words.test(w))
    if (!trade) return no('Unknown kind of work: add it under Work, Progress settings')
    const s = toDay(cell('start'), monthFirst), f = toDay(cell('finish'), monthFirst)
    if (s.day === null || f.day === null) return no('A date could not be read')
    if (s.day && f.day && f.day < s.day) return no('Finish is before start')
    if (!s.day && !f.day && !out.contractor) return no('Nothing to save in this row')
    const key = `${hits[0].l.id}|${trade.id}`
    if (seen.has(key)) return no('This work is in the file twice')
    seen.add(key)
    return [{ ...out, levelId: hits[0].l.id, trade: trade.id, start: s.day, finish: f.day, typed: s.typed || f.typed }]
  })
}
