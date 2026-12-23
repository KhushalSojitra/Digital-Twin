import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded'
import PersonRoundedIcon from '@mui/icons-material/PersonRounded'
import LockRoundedIcon from '@mui/icons-material/LockRounded'
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded'
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded'
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded'
import { useAuth } from '../auth/AuthContext'
import { DEMO_ACCOUNTS } from '../auth/users'
import { HOME } from '../layout/modules'
import { LoginScene } from './LoginScene'
import { TOKENS, cardShadow } from '../theme/graphite'
import { PRODUCT } from '../theme/brand'
import { LogoMark, Wordmark } from '../components/Logo'
import { useThemeMode } from '../theme/ThemeModeContext'
import { initials } from '../utils/format'

export default function LoginPage() {
  const { login, sessions, currentUser, switchAccount } = useAuth()
  const { mode, toggleMode } = useThemeMode()
  const navigate = useNavigate()
  const location = useLocation()
  const target = (location.state as { from?: string } | null)?.from ?? HOME
  const addingAccount = new URLSearchParams(location.search).get('add') === '1'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (currentUser && !addingAccount) return <Navigate to={target} replace />

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username || !password) {
      setError('Enter both your username and password.')
      return
    }
    setBusy(true)
    setError(null)
    const result = await login(username, password)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    navigate(target, { replace: true })
  }

  const fillDemo = (u: string) => {
    setUsername(u)
    setPassword('')
    setError(null)
  }

  return (
    <Box sx={{ minHeight: '100%', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, color: 'text.primary' }}>
      <BrandPanel />
      <Box sx={{ display: 'grid', placeItems: 'center', p: 2, pb: 6, position: 'relative', bgcolor: 'background.default' }}>
      <Tooltip title={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
        <IconButton onClick={toggleMode} sx={{ position: 'absolute', top: 16, right: 16 }}>
          {mode === 'dark' ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
        </IconButton>
      </Tooltip>

      <Paper
        elevation={0}
        sx={(t) => ({
          width: '100%',
          maxWidth: 420,
          p: { xs: 3, sm: 4 },
          borderRadius: `${TOKENS.radius.lg}px`,
          boxShadow: cardShadow(t.palette.mode),
        })}
      >
        <Stack spacing={3}>
          <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center' }}>
            {/* The brand is on the left panel; on a small screen that panel is hidden. */}
            <Box sx={{ display: { md: 'none' } }}><Wordmark /></Box>
            <Box>
              <Typography variant="h5">{addingAccount ? 'Add another account' : 'Sign in'}</Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
                {addingAccount
                  ? 'Sign in with a second set of credentials. You can switch between accounts at any time.'
                  : `Use your ${PRODUCT.name} account.`}
              </Typography>
            </Box>
          </Stack>

          {sessions.length > 0 && !addingAccount && (
            <>
              <List disablePadding sx={{ borderRadius: `${TOKENS.radius.md}px`, overflow: 'hidden', bgcolor: 'action.hover' }}>
                {sessions.map((s) => (
                  <ListItemButton
                    key={s.user.id}
                    onClick={() => {
                      switchAccount(s.user.id)
                      navigate(target, { replace: true })
                    }}
                    sx={{ borderRadius: 0 }}
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ bgcolor: s.user.avatarColor, width: 36, height: 36, fontSize: 14, fontWeight: 700 }}>
                        {initials(s.user.displayName)}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText primary={s.user.displayName} secondary={`${s.user.role} · signed in`} />
                    <ArrowForwardIosRoundedIcon sx={{ fontSize: 14, color: 'text.disabled' }} />
                  </ListItemButton>
                ))}
              </List>
              <Divider>
                <Typography variant="caption" color="textSecondary">
                  or sign in with another account
                </Typography>
              </Divider>
            </>
          )}

          <Box component="form" onSubmit={handleSubmit} noValidate>
            <Stack spacing={1.5}>
              <TextField
                label="Username"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <PersonRoundedIcon fontSize="small" />
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockRoundedIcon fontSize="small" />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          edge="end"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((v) => !v)}
                        >
                          {showPassword ? <VisibilityOffRoundedIcon fontSize="small" /> : <VisibilityRoundedIcon fontSize="small" />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />
              {error && (
                <Alert severity="error" variant="filled" sx={{ borderRadius: `${TOKENS.radius.md}px` }}>
                  {error}
                </Alert>
              )}
              <Button type="submit" size="large" variant="contained" loading={busy} fullWidth sx={{ mt: 0.5 }}>
                {addingAccount ? 'Add account' : 'Sign in'}
              </Button>
              {addingAccount && (
                <Button variant="text" onClick={() => navigate(-1)}>
                  Cancel
                </Button>
              )}
            </Stack>
          </Box>

          <Box>
            <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
              Demo accounts: tap to fill username
            </Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {DEMO_ACCOUNTS.map((a) => (
                <Chip
                  key={a.username}
                  size="small"
                  variant="outlined"
                  label={`${a.username} · ${a.role}`}
                  onClick={() => fillDemo(a.username)}
                />
              ))}
            </Stack>
          </Box>
        </Stack>
      </Paper>

      <Typography
        variant="caption"
        color="textSecondary"
        sx={{ position: 'absolute', bottom: 12, left: 0, right: 0, textAlign: 'center' }}
      >
        © 2026 OominiEye. All rights reserved.
      </Typography>
      </Box>
    </Box>
  )
}

/** Left half of the split sign-in: the brand and a short scene of what the product does. */
function BrandPanel() {
  const { overlay, font, weight, size } = TOKENS
  return (
    <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', gap: 3, p: { md: 4, lg: 6 }, minHeight: 0, bgcolor: TOKENS.light.primary, color: overlay.text }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <LogoMark size={72} />
        <Box>
          <Typography sx={{ fontFamily: font.heading, fontSize: size.title1, fontWeight: weight.display, lineHeight: 1.2 }}>{PRODUCT.name}</Typography>
          <Typography sx={{ fontSize: size.caption, fontWeight: weight.regular, letterSpacing: 1.6, textTransform: 'uppercase' }}>{PRODUCT.line}</Typography>
        </Box>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative' }}><LoginScene /></Box>
      <Typography sx={{ fontFamily: font.heading, fontSize: size.title1, fontWeight: weight.display }}>{PRODUCT.tagline}</Typography>
    </Box>
  )
}
