import type { LevelKind } from './projectData'

/** Reads level names out of a drawing title: "TYPICAL FLOOR PLAN (2ND TO 5TH)" gives Floor 2, 3, 4, 5. Fixed rules, no AI. */
const ORDINALS = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH', 'SEVENTH', 'EIGHTH', 'NINTH', 'TENTH', 'ELEVENTH', 'TWELFTH', 'THIRTEENTH', 'FOURTEENTH', 'FIFTEENTH', 'SIXTEENTH', 'SEVENTEENTH', 'EIGHTEENTH', 'NINETEENTH', 'TWENTIETH']

export function parseLevels(text: string): string[] {
  let t = ` ${text.toUpperCase().replace(/[_()[\]{}:;"'.]+/g, ' ').replace(/[–—]/g, '-').replace(/\s+/g, ' ')} `
  ORDINALS.forEach((w, i) => { t = t.replace(new RegExp(`\\b${w}\\b`, 'g'), `${i + 1}TH`) })
  const out = new Set<string>()
  const take = (re: RegExp, f: (m: RegExpMatchArray) => string | string[] | null) => {
    for (const m of [...t.matchAll(re)]) { const v = f(m); if (v) { [v].flat().forEach((x) => out.add(x)); t = t.replace(m[0], ' | ') } }
  }
  const range = (a: number, b: number, name: (n: number) => string) => (b > a && b - a <= 80 ? Array.from({ length: b - a + 1 }, (_, i) => name(a + i)) : null)
  const floor = (n: number) => (n === 0 ? 'Ground floor' : `Floor ${n}`)

  take(/\b(?:BASEMENTS?|B)[ -]?(\d) ?(?:TO|-|&|AND|,) ?(?:BASEMENT|B)?[ -]?(\d)\b/g, (m) => range(+m[1], +m[2], (n) => `Basement ${n}`))
  take(/\bBASEMENT[ -]?(?:LEVEL )?-?(\d)\b|\b(\d)(?:ST|ND|RD|TH)? BASEMENT\b|\bB-?(\d)\b(?= ?(?:LEVEL|FLOOR|PLAN|PARKING|LAYOUT|$))/g, (m) => `Basement ${m[1] ?? m[2] ?? m[3]}`)
  take(/\bLOWER BASEMENT\b/g, () => 'Basement 2')
  take(/\b(?:UPPER )?(?:BASEMENT|CELLAR)\b/g, () => 'Basement 1')
  take(/\bLOWER GROUND(?: FLOOR| LEVEL)?\b/g, () => 'Lower ground')
  take(/\bGROUND ?(?:FLOOR|FLR|LEVEL)?\b|\bG ?F\b|\bGF\b/g, () => 'Ground floor')
  take(/\bMEZZANINE(?: FLOOR| LEVEL)?\b/g, () => 'Mezzanine')
  take(/\bSTILT(?: FLOOR| LEVEL)?\b/g, () => 'Stilt')
  take(/\bPODIUM(?: FLOOR| LEVEL)?\b/g, () => 'Podium')
  take(/\b(?:TERRACE|ROOF(?:TOP)?)(?: FLOOR| LEVEL)?\b/g, () => 'Roof')
  take(/\b(?:FOUNDATION|FOOTING)S?\b/g, () => 'Foundation')

  if (/\b(FLOORS?|FLR|LEVELS?|STOREY)\b/.test(t)) {
    const N = '(\\d{1,3})(?:ST|ND|RD|TH)?'
    take(new RegExp(`\\b${N}(?: FLOOR| LEVEL)? ?(?:TO|THRU|THROUGH|-) ?(?:FLOOR |LEVEL )?${N}\\b`, 'g'), (m) => range(+m[1], +m[2], floor))
    // "2nd, 3rd & 4th floor": every number in the list counts
    take(/\b\d{1,3}(?:ST|ND|RD|TH)(?: FLOOR)?(?:(?: ?, ?| ?& ?| AND )\d{1,3}(?:ST|ND|RD|TH)?(?: FLOOR)?)+\b/g, (m) => [...m[0].matchAll(/\d{1,3}/g)].map((x) => floor(+x[0])))
    take(new RegExp(`\\b(?:FLOOR|LEVEL|FLR) ?(?:NO ?)?-? ?0*${N}\\b|\\b(\\d{1,3})(?:ST|ND|RD|TH) (?:TYPICAL )?(?:FLOOR|LEVEL|FLR|STOREY)\\b|\\b(\\d{1,3})(?:ST|ND|RD|TH)\\b`, 'g'), (m) => floor(+(m[1] ?? m[2] ?? m[3])))
  } else take(/\bFF\b/g, () => 'Floor 1')
  return [...out]
}

/** Two spellings of one level compare equal: "First floor" and "Floor 1". */
export const levelKey = (name: string) => { const p = parseLevels(name); return p.length === 1 ? p[0] : name.trim().toLowerCase() }

/** Height order, for placing a new level between the others. Undefined when the name says nothing. */
export function levelRank(name: string): number | undefined {
  const k = levelKey(name)
  const n = Number(k.match(/\d+$/)?.[0])
  if (k.startsWith('Basement ')) return -n
  if (k.startsWith('Floor ')) return n
  return { Foundation: -99, 'Lower ground': -0.5, Stilt: -0.2, 'Ground floor': 0, Mezzanine: 0.4, Podium: 0.6, Roof: 999 }[k]
}
export const levelKind = (n: string): LevelKind => (/basement/i.test(n) ? 'basement' : /roof|terrace/i.test(n) ? 'roof' : /foundation|footing/i.test(n) ? 'foundation' : /external|outside|parking/i.test(n) ? 'external' : 'floor')

/** "Flat 1 to 8" and "Flat 301-304" become one name each. */
export function namesIn(text: string): string[] {
  return text.split(/[,;\n]+/).flatMap((x) => {
    const t = x.trim()
    const m = t.match(/^(.*?)(\d+)\s*(?:to|-|–)\s*(?:\1)?(\d+)$/i)
    if (!m) return t ? [t] : []
    const a = Number(m[2]), z = Number(m[3])
    return z > a && z - a < 100 ? Array.from({ length: z - a + 1 }, (_, i) => `${m[1]}${String(a + i).padStart(m[2].length, '0')}`) : [t]
  })
}
