import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { allPlaces, projectDrawingIds, type Project } from './projectData'
import { dueWalks, useDocs } from './siteData'
import { useTmSetting } from './tmUi'
import { useWalks } from './walkData'
import { WalksTable } from './WalksTable'
import { WalkthroughScreen } from './WalkScreens'
import { goTo, useNav } from './workNav'

/** Walks of one site in one list: the published ones, and planned ones that nobody made (Khushal, 28 Dec). A click opens the drawing and the 360 view. */
export function SiteWalks({ p }: { p: Project }) {
  const s = useWalks()
  const nav = useNav()
  const navigate = useNavigate()
  const [open, setOpen] = useState<string | null>(nav.walk?.id ?? null)
  useEffect(() => setOpen(nav.walk?.id ?? null), [nav.go, nav.walk])
  const ids = projectDrawingIds(p)
  const walks = s.walks.filter((w) => w.status === 'published' && ids.includes(w.drawingId))
  const docs = useDocs(), [back] = useTmSetting('plan.backDays', 30)
  const due = useMemo(() => dueWalks(p, docs, s.walks, back).filter((d) => d.state !== 'done'), [p, docs, s.walks, back])
  const walk = open ? walks.find((w) => w.id === open) : undefined
  if (!walk) return <WalksTable due={due} p={p} drawings={s.drawings} walks={walks} offset={310} onOpen={(w) => goTo({ tab: 'walkthrough', project: p.id, walk: { id: w.id } })} />
  const level = allPlaces(p).map((x) => x.l).find((l) => l.versions.some((v) => v.drawingId === walk.drawingId))
  return (
    <WalkthroughScreen key={`${walk.id}-${nav.go}`} scope={level ? level.versions.map((v) => v.drawingId) : [walk.drawingId]} initialWalk={walk.id} initialAt={nav.walk?.id === walk.id ? nav.walk : undefined}
      backLabel={nav.fromSetup ? 'Back to setup' : 'All walks of this site'} onBack={() => { const setup = nav.fromSetup; goTo({ tab: 'walkthrough', project: p.id }); if (setup) navigate('/time-machine-setup') }} />
  )
}
