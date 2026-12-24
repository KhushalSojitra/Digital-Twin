import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { allPlaces, projectDrawingIds, type Project } from './projectData'
import { useWalks } from './walkData'
import { WalksTable } from './WalksTable'
import { WalkthroughScreen } from './WalkScreens'
import { goTo, useNav } from './workNav'

/** Walkthrough of one site: its published walks in a list; a click opens the drawing and the 360 view. */
export function SiteWalks({ p }: { p: Project }) {
  const s = useWalks()
  const nav = useNav()
  const navigate = useNavigate()
  const [open, setOpen] = useState<string | null>(nav.walk?.id ?? null)
  useEffect(() => setOpen(nav.walk?.id ?? null), [nav.go, nav.walk])
  const ids = projectDrawingIds(p)
  const walks = s.walks.filter((w) => w.status === 'published' && ids.includes(w.drawingId))
  const walk = open ? walks.find((w) => w.id === open) : undefined
  if (!walk) return <WalksTable p={p} drawings={s.drawings} walks={walks} offset={310} onOpen={(w) => goTo({ tab: 'walkthrough', project: p.id, walk: { id: w.id } })} />
  const level = allPlaces(p).map((x) => x.l).find((l) => l.versions.some((v) => v.drawingId === walk.drawingId))
  return (
    <WalkthroughScreen key={`${walk.id}-${nav.go}`} scope={level ? level.versions.map((v) => v.drawingId) : [walk.drawingId]} initialWalk={walk.id} initialAt={nav.walk?.id === walk.id ? nav.walk : undefined}
      backLabel={nav.fromSetup ? 'Back to setup' : 'All walks of this site'} onBack={() => { const setup = nav.fromSetup; goTo({ tab: 'walkthrough', project: p.id }); if (setup) navigate('/time-machine-setup') }} />
  )
}
