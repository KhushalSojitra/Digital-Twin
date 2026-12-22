import { Box, Typography } from '@mui/material'
import { PRODUCT } from '../theme/brand'

/** The Crystal Ball emblem, cut out of the supplied logo picture. */
export function LogoMark({ size = 36 }: { size?: number }) {
  const src = `${import.meta.env.BASE_URL}${size > 48 ? 'crystal-ball.webp' : 'crystal-ball-96.webp'}`
  return <Box component="img" src={src} alt="" sx={{ width: size, height: size, display: 'block', flexShrink: 0 }} />
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
      <LogoMark size={compact ? 32 : 40} />
      <Box sx={{ lineHeight: 1, minWidth: 0 }}>
        <Typography component="div" sx={{ fontWeight: 700, fontSize: compact ? 17 : 20, letterSpacing: -0.3, lineHeight: 1.1 }}>
          {PRODUCT.name}
        </Typography>
        <Typography
          component="div"
          sx={{
            fontSize: 11,
            fontWeight: 400,
            letterSpacing: 1.4,
            textTransform: 'uppercase',
            color: 'text.secondary',
            whiteSpace: 'nowrap',
          }}
        >
          {PRODUCT.line}
        </Typography>
      </Box>
    </Box>
  )
}
