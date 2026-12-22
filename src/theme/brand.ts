import type { PaletteMode } from '@mui/material/styles'

import file from './graphite.theme.json'

/** The product (Khushal, 22 Dec 2026: Crystal Ball replaces OominiEye). OominiEye stays as the company in the footer. */
export const PRODUCT = {
  name: file.snap.appName,
  /** Always in small letters under the name, as in the logo. */
  line: 'Command Control Centre',
  /** The promise, shown large on the sign-in page. */
  tagline: file.snap.appTagline,
}

/** What the shared shell and cards need to know about the look they are drawn in. Every theme carries one as `theme.brand`. */
export interface Brand {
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
