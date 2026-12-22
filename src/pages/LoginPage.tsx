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
  const addingAccount = new URLSearchParams(location.search).get('add') === '1'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (currentUser && !addingAccount) return <Navigate to="/earth" replace />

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
    navigate('/earth', { replace: true })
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
                      navigate('/earth', { replace: true })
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

/** Left half of the split sign-in: brand colour with a floor plan and a walked path. */
function BrandPanel() {
  const { overlay, data, font, weight, size } = TOKENS
  return (
    <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'space-between', p: 6, bgcolor: TOKENS.light.primary, color: overlay.text }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <LogoMark size={36} />
        <Typography sx={{ fontFamily: font.heading, fontSize: size.title2, fontWeight: weight.display }}>{PRODUCT.name}</Typography>
      </Stack>
      <Box component="svg" viewBox="0 0 480 300" aria-hidden sx={{ width: '100%', maxWidth: 560, alignSelf: 'center' }} fill="none">
        <path d="M20 20H460V280H20ZM180 20V110M180 150V280M320 20V70M320 110V190M180 190H270M310 190H460M320 230V280" stroke={overlay.line} strokeWidth={3} />
        <path d="M70 250V130H250V90H390V150H290V240H400" stroke={overlay.text} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 11" />
        <circle cx={70} cy={250} r={8} fill={data.start} stroke={overlay.text} strokeWidth={3} />
        <circle cx={400} cy={240} r={9} fill={data.path} stroke={overlay.text} strokeWidth={3} />
      </Box>
      <Typography sx={{ fontFamily: font.heading, fontSize: size.title1, fontWeight: weight.display }}>{PRODUCT.tagline}</Typography>
    </Box>
  )
}
