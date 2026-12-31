import { useRef, type ReactNode } from 'react'
import { alpha, Box } from '@mui/material'
import { usePreference } from '../../state/PreferencesContext'
import { TOKENS } from '../../theme/graphite'
import { useTmSetting } from './tmUi'

/** Two cards of the same size, 50-50 until someone drags the line between them. */
export function SplitPane({ left, right, height, compare }: { left: ReactNode; right: ReactNode; height: string; /** Two pictures on the right: they get more room, with a width of their own. */ compare?: boolean }) {
  const ok = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 100
  const one = usePreference<number>('tm.walk.splitPct', 50, ok)
  const two = usePreference<number>('tm.walk.splitPct.compare', 28, ok)
  const [pct, setPct] = compare ? two : one
  const [minPct] = useTmSetting('walk.splitMin', 10)
  const [maxPct] = useTmSetting('walk.splitMax', 90)
  const host = useRef<HTMLDivElement>(null)
  const drag = (e: React.PointerEvent) => {
    e.preventDefault()
    const move = (ev: PointerEvent) => {
      const r = host.current?.getBoundingClientRect()
      if (r) setPct(Math.min(maxPct, Math.max(minPct, ((ev.clientX - r.left) / r.width) * 100)))
    }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <Box ref={host} sx={{ display: 'flex', height, minHeight: 0, gap: 0 }}>
      <Box sx={(t) => ({ width: `${pct}%`, minWidth: 0, borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.7), color: 'text.primary', position: 'relative' })}>{left}</Box>
      <Box role="separator" aria-label="Drag to resize map and video" onPointerDown={drag} sx={{ width: 14, flexShrink: 0, cursor: 'col-resize', display: 'grid', placeItems: 'center', touchAction: 'none', '&:hover > div': { bgcolor: 'primary.main' } }}>
        <Box sx={{ width: 4, height: 48, borderRadius: 2, bgcolor: 'divider' }} />
      </Box>
      <Box sx={(t) => ({ flex: 1, minWidth: 0, position: 'relative', borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', border: 1, borderColor: 'divider', bgcolor: alpha(t.palette.background.paper, 0.7), color: 'text.primary' })}>{right}</Box>
    </Box>
  )
}
