import type { PaletteMode } from '@mui/material/styles'

/** What the shared shell and cards need to know about the look they are drawn in. Every theme carries one as `theme.brand`. */
export interface Brand {
  name: string
  tagline: string
  radius: { md: number; lg: number }
  iconButton: number
  layout: { sidebar: number; sidebarMini: number; appBar: number }
  colors: { primary: string; header: string; sidebarBg: string; paper: string; text: string }
  /** Surface of a card: gradient, border and shadow. */
  card: Record<string, unknown>
  /** Surface of a number tile inside a card. */
  tile: Record<string, unknown>
  /** Page title: the current page, and the section before it. */
  title: { size: number; weight: number; font: string; current: string; section: string }
  nav: { active: string; activeIcon: string; marker: string }
  /** Colour strong enough for small text on a tint of itself. */
  statusText: (color: string, mode: PaletteMode) => string
  strong: number
}

declare module '@mui/material/styles' {
  interface Theme { brand: Brand }
  interface ThemeOptions { brand?: Brand }
}
