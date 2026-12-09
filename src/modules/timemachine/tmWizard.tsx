import { useState, type ReactElement, type ReactNode } from 'react'
import { Box, Button, IconButton, Stack, Step, StepButton, StepLabel, Stepper, Tooltip, Typography, alpha } from '@mui/material'
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded'
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import InfoTip from '../tickets/InfoTip'
import { TOKENS } from '../../theme/theme'
import { glassCardSx, toolButtonSx } from '../../components/ui/figma'

const S = TOKENS.status

/** Icon-only button; its name shows on hover (and is read by screen readers). */
export function IconBtn({ label, onClick, children, disabled, active, color }: { label: string; onClick?: () => void; children: ReactNode; disabled?: boolean; active?: boolean; color?: string }) {
  return (
    <Tooltip title={label}>
      <span>
        <IconButton
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          sx={(t) => ({ ...toolButtonSx(t), ...(active ? { bgcolor: t.palette.primary.main, color: '#FFFFFF', '&:hover': { bgcolor: t.palette.primary.dark } } : {}), ...(color ? { color } : {}) })}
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
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{title}</Typography>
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
      <Box sx={(t) => ({ width: 44, height: 44, borderRadius: `${TOKENS.radius.md}px`, display: 'grid', placeItems: 'center', bgcolor: selected ? t.palette.primary.main : alpha(t.palette.primary.main, 0.1), color: selected ? '#FFFFFF' : 'primary.main', mb: 1.25, '& svg': { fontSize: 26 } })}>{icon}</Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{title}</Typography>
      {text && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{text}</Typography>}
      {badge && <Box sx={{ position: 'absolute', top: 10, right: 10, px: 1, borderRadius: `${TOKENS.radius.pill}px`, bgcolor: alpha(S.success, 0.15), color: S.success, fontSize: 11, fontWeight: 600 }}>{badge}</Box>}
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
 * Step-by-step set-up. One step on screen at a time, big working area, Back / Next at the bottom.
 * The user can jump back to any finished step from the stepper.
 */
export function Wizard({ title, steps, onCancel, onFinish, finishLabel = 'Save' }: { title: string; steps: WizardStep[]; onCancel: () => void; onFinish: () => void; finishLabel?: string }) {
  const [at, setAt] = useState(0)
  const step = steps[at]
  const last = at === steps.length - 1
  return (
    <Box sx={(t) => ({ ...glassCardSx(t), p: { xs: 1.5, md: 2 }, display: 'flex', flexDirection: 'column', gap: 2 })}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h6">{title}</Typography>
        <Box sx={{ flex: 1 }} />
        <IconBtn label="Cancel and close" onClick={onCancel}><CloseRoundedIcon /></IconBtn>
      </Stack>
      <Stepper nonLinear activeStep={at} alternativeLabel>
        {steps.map((s, i) => (
          <Step key={s.label} completed={i < at}>
            <StepButton onClick={() => i < at && setAt(i)} disabled={i > at}>
              <StepLabel
                slots={{ stepIcon: () => (
                  <Box sx={(t) => ({ width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', color: i <= at ? '#FFFFFF' : 'text.secondary', bgcolor: i < at ? S.success : i === at ? t.palette.primary.main : alpha(t.palette.text.primary, 0.08), '& svg': { fontSize: 20 } })}>
                    {i < at ? <CheckRoundedIcon /> : s.icon}
                  </Box>
                ) }}
              >
                {`${i + 1}. ${s.label}`}
              </StepLabel>
            </StepButton>
          </Step>
        ))}
      </Stepper>
      <Titled title={`Step ${at + 1} · ${step.label}`} info={step.info} />
      <Box sx={{ minHeight: 0 }}>{step.content}</Box>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', pt: 1, borderTop: 1, borderColor: 'divider' }}>
        <Button variant="outlined" startIcon={<ArrowBackRoundedIcon />} disabled={at === 0} onClick={() => setAt(at - 1)}>Back</Button>
        <Box sx={{ flex: 1 }} />
        {!step.ready && step.hint && <Typography variant="caption" color="text.secondary">{step.hint}</Typography>}
        {last ? (
          <Button variant="contained" startIcon={<CheckRoundedIcon />} disabled={!step.ready} onClick={onFinish}>{finishLabel}</Button>
        ) : (
          <Button variant="contained" endIcon={<ArrowForwardRoundedIcon />} disabled={!step.ready} onClick={() => setAt(at + 1)}>Next</Button>
        )}
      </Stack>
    </Box>
  )
}

/** Small 360 thumbnail (the middle of the equirectangular picture). */
export function Thumb({ src, filter, h = 72 }: { src: string; filter?: string; h?: number }) {
  return <Box component="img" src={src} alt="" sx={{ width: '100%', height: h, objectFit: 'cover', objectPosition: 'center', borderRadius: `${TOKENS.radius.md}px`, filter, display: 'block' }} />
}
