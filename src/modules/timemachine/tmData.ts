/**
 * Time Machine demo data (frontend only).
 * One model for all three capture modes: a Location has a fixed ID and a fixed position on the
 * drawing for ever (949b); a Capture is 360 media taken at a Location at a point in time.
 * Positions are in drawing units (0–1000 × 0–600).
 */

export type CaptureMode = 'tripod' | 'walk' | 'fixed'

export interface DrawingNode {
  id: string
  name: string
  children?: DrawingNode[]
  /** Number of captures on this drawing (shown as a badge, 544x). */
  captures?: number
}

export const DRAWING_TREE: DrawingNode[] = [
  {
    id: 'site',
    name: 'Al Noor Hospital',
    children: [
      { id: 'str', name: '01 Structural', children: [{ id: 'str-found', name: 'Foundation-Details.pdf', captures: 0 }] },
      {
        id: 'arch',
        name: '02 Architectural',
        children: [
          {
            id: 'arch-gf',
            name: 'Ground floor',
            children: [
              { id: 'arch-gf-plan', name: 'Arch-GF-Plan.pdf', captures: 142 },
              { id: 'arch-gf-sec', name: 'Arch-GF-Sections.pdf', captures: 36 },
            ],
          },
          { id: 'arch-ff', name: 'First floor', children: [{ id: 'arch-ff-plan', name: 'Arch-FF-Plan.pdf', captures: 0 }] },
        ],
      },
      { id: 'mep', name: '03 MEP', children: [] },
    ],
  },
]

export interface Room {
  name: string
  x: number
  y: number
}

/** Simple wall layout used to draw the demo plan. */
export const PLAN = {
  outline: { x: 40, y: 40, w: 920, h: 520 },
  walls: ['M40 250h340', 'M380 40v210', 'M380 330v230', 'M600 40v280', 'M600 400v160', 'M740 250h220', 'M740 250v310', 'M170 380h210'],
  rooms: [
    { name: 'Lobby', x: 180, y: 140 },
    { name: 'Ward A', x: 480, y: 150 },
    { name: 'Ward B', x: 800, y: 140 },
    { name: 'Store', x: 110, y: 470 },
    { name: 'Corridor', x: 470, y: 470 },
    { name: 'Lift lobby', x: 840, y: 420 },
  ] as Room[],
}

export interface TmLocation {
  id: string
  label: string
  x: number
  y: number
  /** Created in this session number (IDs are never re-used). */
  createdIn: number
}

export const LOCATIONS: TmLocation[] = [
  { id: 'L1', label: 'Lobby entrance', x: 200, y: 200, createdIn: 1 },
  { id: 'L2', label: 'Ward A centre', x: 490, y: 110, createdIn: 1 },
  { id: 'L3', label: 'Corridor', x: 470, y: 420, createdIn: 1 },
  { id: 'L4', label: 'Store door', x: 130, y: 420, createdIn: 2 },
]

/** Highest location number ever used on this drawing (new ID = this + 1, 946n). */
export const HIGHEST_LOCATION_ID = 27

export interface FixedCamera {
  id: string
  name: string
  x: number
  y: number
  ip: string
  online: boolean
  northOk: boolean
  /** View direction drawn as a cone on the plan, degrees. */
  heading: number
}

export const FIXED_CAMERAS: FixedCamera[] = [
  { id: 'C1', name: 'Ward B fixed 360', x: 820, y: 110, ip: '10.0.4.21', online: true, northOk: true, heading: 200 },
  { id: 'C2', name: 'Lift lobby fixed 360', x: 860, y: 500, ip: '10.0.4.22', online: true, northOk: false, heading: 250 },
]

export interface TmCamera {
  id: string
  name: string
  type: string
  mode: CaptureMode
  connection: string
  placed: string
  north: 'ok' | 'check' | 'per-capture'
  status: 'online' | 'offline' | 'connected'
}

export const CAMERAS: TmCamera[] = [
  { id: 'C1', name: 'Ward B fixed 360', type: 'Cupola Omni', mode: 'fixed', connection: '10.0.4.21', placed: 'C1 · Ward B', north: 'ok', status: 'online' },
  { id: 'C2', name: 'Lift lobby fixed 360', type: 'Cupola Omni', mode: 'fixed', connection: '10.0.4.22', placed: 'C2 · Lift lobby', north: 'check', status: 'online' },
  { id: 'T1', name: 'Field tripod camera', type: 'Insta360 X5', mode: 'tripod', connection: 'Wi-Fi 192.168.42.1', placed: 'Moves pin to pin', north: 'per-capture', status: 'connected' },
  { id: 'H1', name: 'Helmet camera', type: 'Insta360 X5', mode: 'walk', connection: 'Upload .insv / .mp4', placed: 'Start point per video', north: 'per-capture', status: 'offline' },
]

/** Demo imagery: the same scene with a different filter per date stands in for real captures. */
export const DEMO_PANO = '/panoramas/construction_site.png'
export const DEMO_WALK_PANO = '/panoramas/urban_street_01.jpg'

const FILTERS = [
  'saturate(0.55) brightness(1.08) sepia(0.25)',
  'saturate(0.7) brightness(1.04) sepia(0.15)',
  'saturate(0.85) brightness(1.02)',
  'saturate(1) brightness(1)',
  'saturate(1.1) contrast(1.05)',
  'saturate(1.2) contrast(1.08)',
]

export interface Capture {
  id: string
  locationId: string
  /** ISO date-time */
  at: string
  session: number
  seconds: number
  src: string
  filter: string
}

const DATES = ['2026-08-04T09:14', '2026-08-25T09:20', '2026-09-22T09:05', '2026-10-14T16:40', '2026-11-18T09:30', '2026-12-06T17:40']

export const CAPTURES: Capture[] = LOCATIONS.flatMap((loc) =>
  DATES.map((at, i) => ({
    id: `${loc.id}-${i}`,
    locationId: loc.id,
    at: loc.id === 'L4' && i === 0 ? '2026-08-04T09:30' : at,
    session: i + 1,
    seconds: 15,
    src: DEMO_PANO,
    filter: FILTERS[i],
  })),
).filter((c) => !(c.locationId === 'L4' && c.session === 1))

export function capturesAt(locationId: string) {
  return CAPTURES.filter((c) => c.locationId === locationId).sort((a, b) => a.at.localeCompare(b.at))
}

export interface WalkDot {
  x: number
  y: number
  /** Seconds from the start of the video. */
  t: number
  /** Walking direction in degrees (0 = east on the plan). */
  heading: number
}

export interface Walk {
  id: string
  video: string
  at: string
  dots: WalkDot[]
}

function walkDots(offset: number): WalkDot[] {
  const pts: [number, number][] = [
    [90, 300], [150, 298], [210, 300], [270, 302], [330, 300], [380, 296], [430, 330], [470, 370], [520, 372], [570, 368], [620, 340], [680, 320], [740, 318], [800, 330],
  ]
  return pts.map(([x, y], i) => {
    const next = pts[Math.min(i + 1, pts.length - 1)]
    const prev = pts[Math.max(i - 1, 0)]
    const heading = (Math.atan2(next[1] - prev[1], next[0] - prev[0]) * 180) / Math.PI
    return { x: x + offset, y: y + offset, t: i, heading }
  })
}

export const WALKS: Walk[] = [
  { id: 'W2', video: 'VID_20261007_091012.insv', at: '2026-10-07T09:10', dots: walkDots(0) },
  { id: 'W3', video: 'VID_20261014_092736.insv', at: '2026-10-14T09:27', dots: walkDots(6) },
]

export interface Session {
  id: string
  mode: CaptureMode
  drawing: string
  started: string
  last: string
  closed: string | null
  captures: string
  by: string
  patrol?: string
}

export const SESSIONS: Session[] = [
  { id: 'S7', mode: 'tripod', drawing: 'Arch-GF-Plan.pdf', started: '2026-12-08T08:12', last: '2026-12-08T08:22', closed: null, captures: '2', by: 'A. Kumar' },
  { id: 'S6', mode: 'tripod', drawing: 'Arch-GF-Plan.pdf', started: '2026-12-06T17:05', last: '2026-12-06T17:40', closed: '2026-12-06T17:52', captures: '4', by: 'A. Kumar', patrol: 'P-12' },
  { id: 'D-08', mode: 'fixed', drawing: 'Arch-GF-Plan.pdf · C1, C2', started: '2026-12-08T07:00', last: '2026-12-08T09:15', closed: null, captures: '18', by: 'System', patrol: 'F-08' },
  { id: 'W3', mode: 'walk', drawing: 'Arch-GF-Plan.pdf', started: '2026-10-14T09:27', last: '2026-10-14T09:44', closed: '2026-10-14T10:02', captures: '2 videos', by: 'R. Shah', patrol: 'W-03' },
  { id: 'S5', mode: 'tripod', drawing: 'Arch-GF-Plan.pdf', started: '2026-11-18T09:20', last: '2026-11-18T09:42', closed: '2026-11-18T09:50', captures: '4', by: 'R. Shah', patrol: 'P-11' },
]

export interface Patrol {
  id: string
  drawing: string
  source: string
  created: string
  stops: string[]
  route: 'loop' | 'return' | 'path' | 'hop'
}

export const PATROLS: Patrol[] = [
  { id: 'P-12', drawing: 'Arch-GF-Plan.pdf', source: 'Session 6 · tripod', created: '2026-12-06T17:52', stops: ['L1', 'L2', 'L3', 'L4'], route: 'loop' },
  { id: 'P-11', drawing: 'Arch-GF-Plan.pdf', source: 'Session 5 · tripod', created: '2026-11-18T09:50', stops: ['L1', 'L2', 'L3', 'L4'], route: 'loop' },
  { id: 'W-03', drawing: 'Arch-GF-Plan.pdf', source: 'Walk · 2 videos', created: '2026-10-14T10:02', stops: [], route: 'path' },
  { id: 'F-08', drawing: 'Arch-GF-Plan.pdf', source: 'Fixed · C1 → C2', created: '2026-12-08T09:15', stops: ['C1', 'C2'], route: 'hop' },
  { id: 'P-10', drawing: 'Arch-GF-Sections.pdf', source: 'Session 1 · tripod', created: '2026-12-02T16:30', stops: ['L1', 'L2', 'L3'], route: 'return' },
]

export interface QueueItem {
  file: string
  progress: number
  size: string
  state: 'uploading' | 'done' | 'failed' | 'stitching'
  note?: string
}

export const QUEUE: QueueItem[] = [
  { file: 'Arch-GF-Plan_08122026-082204.insv', progress: 64, size: '112 MB', state: 'uploading' },
  { file: 'VID_20261014_093148.insv', progress: 100, size: '199 MB', state: 'done', note: 'Walk path computed' },
  { file: 'Arch-GF-Plan_06122026-173512.insv', progress: 0, size: '—', state: 'failed', note: 'Stitch failed: file incomplete. Re-copy from the camera SD card, then Retry.' },
]

export const CHANGE_LOG = [
  { what: 'L3 position moved 40 cm', who: 'A. Kumar', when: '2026-12-07T10:14', detail: 'Applied to all 6 sessions' },
  { what: 'L27 created (new location)', who: 'R. Shah', when: '2026-12-02T16:30', detail: 'Confirmed after reviewing 26 existing' },
  { what: 'C2 north re-check flagged', who: 'System', when: '2026-12-08T07:02', detail: 'View moved more than 2°' },
]

export function fmt(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}
