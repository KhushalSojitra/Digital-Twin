import type React from 'react'
import { useState, type ReactElement, type ReactNode } from 'react'
import { Box, IconButton, Stack, Tooltip, Typography, alpha } from '@mui/material'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import InfoTip from '../tickets/InfoTip'
import { TOKENS, readable } from '../../theme/graphite'
import { closeButtonSx, glassCardSx, toolButtonSx } from '../../components/ui/figma'

const S = TOKENS.status

/** Icon-only button; its name shows on hover (and is read by screen readers). */
export function IconBtn({ label, onClick, children, disabled, active, color, close }: { label: string; onClick?: (e: React.MouseEvent<HTMLElement>) => void; children: ReactNode; disabled?: boolean; active?: boolean; color?: string; /** The red round close button every dialog uses. */ close?: boolean }) {
  return (
    <Tooltip title={label}>
      <span>
        <IconButton
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          data-active={active || undefined}
          sx={(t) => ({ ...(close ? closeButtonSx(t) : toolButtonSx(t)), ...(active ? { bgcolor: t.palette.primary.main, color: t.palette.primary.contrastText, '&:hover': { bgcolor: t.palette.primary.dark } } : {}), ...(color ? { color } : {}) })}
        >
          {children}
        </IconButton>
      </span>
    </Tooltip>
  )
}

/** Section title with an ⓘ that explains it, so the screen itself stays text-light. */
export function Titled({ title, info, actions, children }: { title: string; info?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minHeight: 32 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium }}>{title}</Typography>
        {info && <InfoTip label={`About: ${title}`}>{info}</InfoTip>}
        <Box sx={{ flex: 1 }} />
        {actions}
      </Stack>
      {children}
    </Stack>
  )
}

/** Big clickable choice card: icon, short name, one line. */
export function OptionCard({ icon, title, text, selected, onClick, badge }: { icon: ReactElement; title: string; text?: string; selected: boolean; onClick: () => void; badge?: string }) {
  return (
    <Box
      component="button"
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      sx={(t) => ({
        position: 'relative',
        flex: '1 1 200px',
        minHeight: 130,
        p: 2,
        textAlign: 'left',
        font: 'inherit',
        color: 'text.primary',
        cursor: 'pointer',
        borderRadius: `${TOKENS.radius.lg}px`,
        border: `2px solid ${selected ? t.palette.primary.main : t.palette.divider}`,
        bgcolor: selected ? alpha(t.palette.primary.main, 0.08) : alpha(t.palette.background.paper, 0.6),
        transition: 'border-color 120ms, background-color 120ms',
        '&:hover': { borderColor: t.palette.primary.main },
      })}
    >
      <Box sx={(t) => ({ width: 44, height: 44, borderRadius: `${TOKENS.radius.md}px`, display: 'grid', placeItems: 'center', bgcolor: selected ? t.palette.primary.main : alpha(t.palette.primary.main, 0.1), color: selected ? 'primary.contrastText' : 'primary.main', mb: 1.25, '& svg': { fontSize: 26 } })}>{icon}</Box>
      <Typography variant="subtitle2" sx={{ fontWeight: TOKENS.weight.medium }}>{title}</Typography>
      {text && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{text}</Typography>}
      {badge && <Box sx={{ position: 'absolute', top: 10, right: 10, px: 1, borderRadius: `${TOKENS.radius.pill}px`, bgcolor: alpha(S.success, 0.15), color: (t) => readable(S.success, t.palette.mode), fontSize: TOKENS.size.caption, fontWeight: TOKENS.weight.medium }}>{badge}</Box>}
      {selected && <CheckRoundedIcon sx={{ position: 'absolute', bottom: 10, right: 10, color: 'primary.main' }} />}
    </Box>
  )
}

export interface WizardStep {
  label: string
  icon: ReactElement
  /** What this step is for (ⓘ next to the step title). */
  info: ReactNode
  /** Can the user move on? */
  ready: boolean
  /** Shown under Next when the step isn't ready. */
  hint?: string
  content: ReactNode
}

/**
 * Step-by-step set-up (Apple-style: one compact bar, icons, the work area gets the space).
 * Top bar: title · icon stepper (name on hover, current step named) · ⓘ for the step · close.
 * Bottom: back and next as round icon buttons; why "next" is off shows on hover.
 */
export function Wizard({ title, steps, onCancel, onFinish, finishLabel = 'Save' }: { title: string; steps: WizardStep[]; onCancel: () => void; onFinish: () => void; finishLabel?: string }) {
  const [at, setAt] = useState(0)
  const step = steps[at]
  const last = at === steps.length - 1
  const nextLabel = last ? finishLabel : `Next: ${steps[at + 1].label}`
  return (
    <Box sx={(t) => ({ ...glassCardSx(t), p: { xs: 1, md: 1.5 }, display: 'flex', flexDirection: 'column', gap: 1.25 })}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minHeight: 44 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: TOKENS.weight.medium, whiteSpace: 'nowrap' }}>{title}</Typography>
        <Stack direction="row" sx={{ alignItems: 'center', flex: 1, justifyContent: 'center', minWidth: 0 }}>
          {steps.map((s, i) => (
            <Stack key={s.label} direction="row" sx={{ alignItems: 'center', flex: i < steps.length - 1 ? '1 1 0' : '0 0 auto', maxWidth: i < steps.length - 1 ? 160 : undefined }}>
              <Tooltip title={`${i + 1}. ${s.label}`}>
                <Box
                  component="button"
                  type="button"
                  aria-label={`Step ${i + 1}: ${s.label}`}
                  aria-current={i === at ? 'step' : undefined}
                  disabled={i > at}
                  onClick={() => i < at && setAt(i)}
                  sx={(t) => ({ width: 34, height: 34, flexShrink: 0, p: 0, border: 0, borderRadius: '50%', display: 'grid', placeItems: 'center', cursor: i < at ? 'pointer' : 'default', color: i < at ? '#FFFFFF' : i === at ? 'primary.contrastText' : 'text.secondary', bgcolor: i < at ? S.success : i === at ? t.palette.primary.main : alpha(t.palette.text.primary, 0.08), boxShadow: i === at ? `0 0 0 4px ${alpha(t.palette.primary.main, 0.18)}` : 'none', transition: 'all 160ms', '& svg': { fontSize: 18 } })}
                >
                  {i < at ? <CheckRoundedIcon /> : s.icon}
                </Box>
              </Tooltip>
              {i === at && <Typography variant="body2" sx={{ fontWeight: TOKENS.weight.medium, mx: 1, whiteSpace: 'nowrap' }}>{s.label}</Typography>}
              {i === at && <InfoTip label={`About: ${s.label}`}>{s.info}</InfoTip>}
              {i < steps.length - 1 && <Box sx={(t) => ({ flex: 1, height: 2, mx: 1, minWidth: 12, borderRadius: 1, bgcolor: i < at ? S.success : alpha(t.palette.text.primary, 0.12) })} />}
            </Stack>
          ))}
        </Stack>
        <IconBtn close label="Cancel and close" onClick={onCancel}><CloseRoundedIcon /></IconBtn>
      </Stack>
      <Box sx={{ minHeight: 0 }}>{step.content}</Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <IconBtn label={at === 0 ? 'Back' : `Back: ${steps[at - 1].label}`} disabled={at === 0} onClick={() => setAt(at - 1)}><ArrowBackRoundedIcon /></IconBtn>
        <Box sx={{ flex: 1 }} />
        <Tooltip title={step.ready ? nextLabel : (step.hint ?? nextLabel)}>
          <span>
            <IconButton
              aria-label={nextLabel}
              disabled={!step.ready}
              onClick={last ? onFinish : () => setAt(at + 1)}
              sx={(t) => ({ width: 48, height: 48, bgcolor: t.palette.primary.main, color: t.palette.primary.contrastText, boxShadow: '0 4px 14px rgba(0,0,0,0.18)', '&:hover': { bgcolor: t.palette.primary.dark }, '&.Mui-disabled': { bgcolor: alpha(t.palette.text.primary, 0.12), color: alpha(t.palette.text.primary, 0.35), boxShadow: 'none' } })}
            >
              {last ? <CheckRoundedIcon /> : <ArrowForwardRoundedIcon />}
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    </Box>
  )
}

/** Small 360 thumbnail (the middle of the equirectangular picture). */
export function Thumb({ src, filter, h = 72 }: { src: string; filter?: string; h?: number }) {
  return <Box component="img" src={src} alt="" sx={{ width: '100%', height: h, objectFit: 'cover', objectPosition: 'center', borderRadius: `${TOKENS.radius.md}px`, filter, display: 'block' }} />
}
