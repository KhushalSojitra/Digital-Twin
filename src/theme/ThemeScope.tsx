import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ThemeProvider, type PaletteMode } from '@mui/material'
import { ThemeModeContext, useThemeMode } from './ThemeModeContext'
import { DEFAULT_MODE, buildGraphite } from './graphite'
import { buildTheme } from './theme'

const KEY = 'oomnieye.theme.timemachine'

/**
 * Time Machine screens (with the header and menu around them) use Graphite; every other screen keeps the
 * app's own theme. Time Machine remembers its own light / dark choice. To use Graphite everywhere, drop the path test.
 */
export default function ThemeScope() {
  const app = useThemeMode()
  const scoped = useLocation().pathname.startsWith('/time-machine')
  const [own, setOwn] = useState<PaletteMode>(() => {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : DEFAULT_MODE
  })
  const value = useMemo(() => {
    if (!scoped) return app
    const setMode = (m: PaletteMode) => { localStorage.setItem(KEY, m); setOwn(m) }
    return { mode: own, setMode, toggleMode: () => setMode(own === 'dark' ? 'light' : 'dark') }
  }, [scoped, app, own])
  const theme = useMemo(() => (scoped ? buildGraphite(value.mode) : buildTheme(value.mode)), [scoped, value.mode])

  // The page behind the app and the browser's own controls (date pickers, scroll bars) follow the same mode.
  useEffect(() => {
    const { style } = document.documentElement
    style.colorScheme = value.mode
    document.body.style.backgroundColor = theme.palette.background.default
    return () => { style.colorScheme = ''; document.body.style.backgroundColor = '' }
  }, [value.mode, theme])

  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={theme}><Outlet /></ThemeProvider>
    </ThemeModeContext.Provider>
  )
}
