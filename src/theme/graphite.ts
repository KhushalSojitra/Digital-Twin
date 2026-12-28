import { alpha, createTheme, darken, lighten, type PaletteMode } from '@mui/material/styles'

import type { Brand } from './brand'
import { autocompleteDefaults, menuDefaults } from './fitMenus'
import graphite from './graphite.theme.json'

/**
 * Graphite: the look of the Time Machine screens only (the rest of the app uses theme.ts). It comes from a theme file exported by the Theme application
 * (graphite.theme.json): replace that file to change the brand, not the components.
 * An empty text or a 0 in the file means "default", so each has a fallback here.
 */
const T = graphite.snap
const or = <V,>(value: V, fallback: V): V => (value ? value : fallback)

/** Light or dark when the user has not chosen. */
export const DEFAULT_MODE: PaletteMode = T.mode === 'dark' ? 'dark' : 'light'

export const TOKENS = {
  font: {
    heading: `"${T.headingFont}", system-ui, -apple-system, "Segoe UI", sans-serif`,
    body: `"${T.fontFamily}", system-ui, -apple-system, "Segoe UI", sans-serif`,
  },
  size: { title1: or(T.h1Size, 28), title2: or(T.h2Size, 22), title3: or(T.h3Size, 18), subheadline: 16, body: T.baseFontPx, bodySmall: T.baseFontPx - 1, footnote: 13, caption: 12 },
  // The theme's light 300 weight is for body text and titles. Small labels use regular and medium: 300 is hard to read at 12-13 px.
  weight: { light: T.bodyWeight, regular: 400, medium: 500, display: T.headingWeight, heading: 500, hero: 500 },
  radius: { sm: Math.round(T.radiusVal / 2), md: T.radiusVal, lg: T.radiusVal, xl: T.radiusVal + 3, pill: 9999 },
  space: [2, 4, 6, 8, 12, 16, 24, 48],
  control: { buttonHeight: 36, buttonHeightSmall: 30, iconButton: 32 },
  layout: { sidebar: T.sidebarWidth, sidebarMini: 68, appBar: or(T.appBarH, 56) },
  light: {
    primary: T.primaryHex,
    primaryHover: '#37474f',
    accent: T.primaryHex,
    header: '#263238', // primary, darkened
    pageBg: or(T.pageBgHex, '#F4F6F7'), // "snow" surface
    sidebarBg: '#FFFFFF',
    paper: or(T.cardBgHex, '#FFFFFF'),
    text: or(T.textPrimaryHex, '#1F292E'),
    textSecondary: or(T.textSecondaryHex, '#546E7A'), // secondaryHex is only 3.4:1 on white, too faint for text
    divider: or(T.dividerHex, 'rgba(69,90,100,0.16)'),
    nested: '#EEF1F3', // recessed areas inside a card
    inputBg: 'rgba(69,90,100,0.07)',
  },
  // The export is light only; dark is derived from the same hues.
  dark: {
    primary: T.highlightHex,
    primaryHover: '#B0BEC5',
    accent: T.highlightHex,
    header: '#0F1518',
    pageBg: '#12191D',
    sidebarBg: '#182126',
    paper: '#1D272C',
    text: '#ECEFF1',
    textSecondary: '#A7B6BE',
    divider: 'rgba(144,164,174,0.20)',
    nested: '#161F23',
    inputBg: 'rgba(144,164,174,0.12)',
  },
  status: { success: T.successHex, warning: T.warningHex, danger: T.errorHex, info: T.infoHex },
  /** Marks on drawings, paths and pictures: they carry meaning, so they stay distinct from the slate UI. */
  data: {
    path: T.infoHex,
    compare: T.ccBadge,
    start: T.successHex,
    end: '#263238',
    unsure: T.warningHex,
    severe: T.errorHex,
    calibration: '#AD1457',
    door: '#8D6E63',
    /** Work further than the plan says. */
    ahead: '#7E57C2',
    neutral: T.secondaryHex,
    ink: '#263238',
    white: '#FFFFFF',
  },
  /** Controls floating on video and 360 pictures: same in light and dark. */
  overlay: {
    bg: 'rgba(15,21,24,0.72)',
    bgHover: 'rgba(15,21,24,0.88)',
    control: 'rgba(255,255,255,0.14)',
    controlHover: 'rgba(255,255,255,0.26)',
    line: 'rgba(255,255,255,0.50)',
    text: '#FFFFFF',
    ok: '#A5D6A7',
    info: '#81D4FA',
    danger: '#EF9A9A',
    caution: '#FFCC80',
  },
}

export type ThemeColors = typeof TOKENS.light

export function themeColors(mode: PaletteMode): ThemeColors {
  return mode === 'dark' ? TOKENS.dark : TOKENS.light
}

/** Floating card shadow (theme: cardShadowPx). */
export function cardShadow(mode: PaletteMode, lifted = false) {
  const px = T.cardShadowPx * (lifted ? 1.75 : 1)
  return `0 ${Math.round(px / 4)}px ${px}px ${mode === 'dark' ? 'rgba(0,0,0,0.40)' : alpha(T.primaryHex, lifted ? 0.24 : 0.14)}`
}

/** A status or data colour made strong enough for small text. */
export function readable(color: string, mode: PaletteMode) {
  return mode === 'dark' ? lighten(color, 0.45) : darken(color, 0.28)
}

/** Picture stand-in for a project without a photo: slate, with a slight hue shift so cards differ. */
export function signatureGradient(hue: number) {
  return `linear-gradient(135deg, hsl(${hue} 10% 44%), hsl(${hue} 14% 22%))`
}

function graphiteBrand(mode: PaletteMode): Brand {
  const c = themeColors(mode)
  return {
    radius: TOKENS.radius,
    iconButton: TOKENS.control.iconButton,
    layout: TOKENS.layout,
    colors: c,
    card: { border: `1px solid ${mode === 'dark' ? c.divider : 'transparent'}`, boxShadow: cardShadow(mode) },
    tile: { backgroundColor: c.nested },
    title: { size: TOKENS.size.title2, weight: TOKENS.weight.display, font: TOKENS.font.heading, current: 'primary.main', section: 'text.secondary' },
    nav: { active: 'primary.main', activeIcon: 'primary.main', marker: 'primary.main' },
    statusText: readable,
    strong: TOKENS.weight.medium,
  }
}

export function buildGraphite(mode: PaletteMode) {
  const dark = mode === 'dark'
  const c = themeColors(mode)
  const { radius, size, weight, control } = TOKENS

  return createTheme({
    brand: graphiteBrand(mode),
    palette: {
      mode,
      primary: { main: c.primary, dark: c.primaryHover, contrastText: dark ? '#0F1518' : '#FFFFFF' },
      secondary: { main: dark ? T.highlightHex : T.secondaryHex, contrastText: dark ? '#0F1518' : '#FFFFFF' },
      success: { main: TOKENS.status.success },
      error: { main: TOKENS.status.danger },
      warning: { main: TOKENS.status.warning },
      info: { main: TOKENS.status.info },
      divider: c.divider,
      background: { default: c.pageBg, paper: c.paper },
      text: { primary: c.text, secondary: c.textSecondary },
    },
    shape: { borderRadius: radius.lg },
    typography: {
      fontFamily: TOKENS.font.body,
      htmlFontSize: 16,
      h4: { fontFamily: TOKENS.font.heading, fontSize: size.title1, fontWeight: weight.display, lineHeight: 1.2 },
      h5: { fontFamily: TOKENS.font.heading, fontSize: size.title2, fontWeight: weight.display, lineHeight: 1.25 },
      h6: { fontFamily: TOKENS.font.heading, fontSize: size.title3, fontWeight: weight.regular, lineHeight: 1.3 },
      subtitle1: { fontSize: size.subheadline, fontWeight: weight.heading, lineHeight: 1.35 },
      subtitle2: { fontSize: size.body, fontWeight: weight.heading, lineHeight: 1.4 },
      body1: { fontSize: size.body, fontWeight: weight.light, lineHeight: 1.45 },
      body2: { fontSize: size.bodySmall, fontWeight: weight.regular, lineHeight: 1.45 },
      button: { textTransform: T.btnCase === 'upper' ? 'uppercase' : 'none', fontWeight: weight.medium, fontSize: 13, letterSpacing: 0.4 },
      caption: { fontSize: size.caption, fontWeight: weight.regular, lineHeight: 1.35 },
      overline: { fontSize: 11, fontWeight: weight.heading, letterSpacing: 0.5, lineHeight: 1.3 },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: radius.md,
            paddingInline: 18,
            minHeight: control.buttonHeight,
          },
          contained: { '&:hover': { filter: 'brightness(0.92)' } },
          outlined: {
            borderColor: c.divider,
            color: c.text,
            backgroundColor: dark ? 'transparent' : alpha('#FFFFFF', 0.7),
            '&:hover': { borderColor: alpha(c.primary, 0.4), backgroundColor: alpha(c.primary, 0.06) },
          },
          sizeSmall: { minHeight: control.buttonHeightSmall, fontSize: size.caption, paddingInline: 12 },
          sizeLarge: { minHeight: 40, fontSize: size.body },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: radius.md,
            '&:hover': { backgroundColor: alpha(c.primary, dark ? 0.16 : 0.08) },
            '&:focus-visible': { outline: `2px solid ${alpha(c.accent, 0.6)}`, outlineOffset: 2 },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none' },
          rounded: { borderRadius: radius.lg },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            border: dark ? `1px solid ${c.divider}` : '1px solid transparent',
            boxShadow: cardShadow(mode),
            borderRadius: radius.lg,
          },
        },
      },
      // All fields: label sits on the top-left edge of a filled, borderless field (Figma).
      MuiTextField: {
        defaultProps: { variant: 'outlined' },
      },
      MuiInputLabel: {
        defaultProps: { shrink: true },
        styleOverrides: { root: { fontSize: size.caption + 1, fontWeight: weight.medium, color: c.textSecondary, '&.Mui-focused': { color: c.text } } },
      },
      MuiFilledInput: {
        defaultProps: { disableUnderline: true },
        styleOverrides: {
          root: {
            borderRadius: radius.md,
            backgroundColor: c.inputBg,
            '&:hover': { backgroundColor: alpha(c.primary, dark ? 0.12 : 0.14) },
            '&.Mui-focused': {
              backgroundColor: alpha(c.primary, dark ? 0.12 : 0.12),
              boxShadow: `0 0 0 2px ${alpha(c.accent, 0.45)}`,
            },
          },
        },
      },
      MuiOutlinedInput: {
        defaultProps: { notched: true },
        styleOverrides: {
          root: {
            borderRadius: radius.md,
            backgroundColor: c.inputBg,
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: alpha(c.primary, 0.3) },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: c.accent },
          },
          notchedOutline: { borderColor: 'transparent' },
        },
      },
      MuiSwitch: {
        styleOverrides: {
          root: { width: 40, height: 22, padding: 0 },
          switchBase: {
            padding: 2,
            '&.Mui-checked': {
              transform: 'translateX(18px)',
              color: '#fff',
              '& + .MuiSwitch-track': { backgroundColor: TOKENS.status.success, opacity: 1 },
            },
          },
          thumb: { width: 18, height: 18, boxShadow: '0 1px 3px rgba(0,0,0,0.25)' },
          track: { borderRadius: 11, backgroundColor: dark ? 'rgba(255,255,255,0.22)' : 'rgba(17,20,23,0.18)', opacity: 1 },
        },
      },
      MuiTabs: {
        styleOverrides: {
          root: { minHeight: 40, borderBottom: `1px solid ${c.divider}` },
          indicator: { backgroundColor: c.primary, height: 2 },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 40,
            textTransform: 'none',
            letterSpacing: 0,
            fontSize: size.bodySmall,
            fontWeight: weight.medium,
            color: c.textSecondary,
            borderTopLeftRadius: radius.md,
            borderTopRightRadius: radius.md,
            '&.Mui-selected': { color: c.text, backgroundColor: alpha(c.primary, dark ? 0.18 : 0.10) },
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { borderRadius: radius.sm + 2, fontSize: size.caption, fontWeight: weight.medium, backgroundColor: alpha(c.header, 0.94) },
        },
      },
      MuiAutocomplete: { defaultProps: autocompleteDefaults },
      MuiMenu: {
        defaultProps: menuDefaults,
        styleOverrides: {
          paper: {
            borderRadius: radius.lg,
            border: `1px solid ${c.divider}`,
            backdropFilter: 'saturate(160%) blur(16px)',
            backgroundColor: alpha(c.paper, 0.92),
          },
        },
      },
      MuiMenuItem: {
        styleOverrides: { root: { borderRadius: radius.md - 2, marginInline: 6, minHeight: 36, fontSize: size.bodySmall } },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: {
            borderRadius: radius.md,
            '&.Mui-selected': { backgroundColor: alpha(c.primary, dark ? 0.18 : 0.10) },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: weight.medium, borderRadius: radius.md },
          sizeSmall: { fontSize: 11, height: 22 },
          outlined: { borderColor: c.divider, backgroundColor: dark ? 'transparent' : '#FFFFFF' },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: radius.xl,
            backgroundColor: c.paper,
            border: `1px solid ${c.divider}`,
          },
        },
      },
      MuiPopover: {
        styleOverrides: { paper: { border: `1px solid ${c.divider}`, backgroundImage: 'none' } },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: c.divider, fontSize: size.bodySmall },
          head: { fontWeight: weight.medium, backgroundColor: c.primary, color: dark ? '#0F1518' : '#FFFFFF' },
          stickyHeader: { backgroundColor: c.primary },
        },
      },
      MuiTableSortLabel: {
        styleOverrides: {
          root: { color: 'inherit', '&:hover, &.Mui-active': { color: 'inherit' }, '&.Mui-active .MuiTableSortLabel-icon': { color: 'inherit' } },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: { borderColor: c.divider, '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: c.primary, color: dark ? '#0F1518' : '#FFFFFF' } },
        },
      },
      MuiSnackbar: {
        defaultProps: { anchorOrigin: { vertical: 'bottom', horizontal: 'right' } },
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: { fontFamily: TOKENS.font.heading, fontSize: size.title3, fontWeight: weight.regular, color: dark ? c.text : c.primary },
        },
      },
    },
  })
}
