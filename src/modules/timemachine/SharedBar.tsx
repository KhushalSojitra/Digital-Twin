import { useEffect, useState, type ReactNode } from 'react'
import { Alert, Box, Button, Chip, CircularProgress, Snackbar, Stack, Tooltip, Typography } from '@mui/material'
import CloudDoneOutlinedIcon from '@mui/icons-material/CloudDoneOutlined'
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined'
import CloudSyncOutlinedIcon from '@mui/icons-material/CloudSyncOutlined'
import { useAuth } from '../../auth/AuthContext'
import { Sheet, useMe } from './pageParts'
import { getProjects } from './projectData'
import { closeNotice, forgetOld, join, onlyHere, shareOld, useShared, type Rec } from './shared'

const LATER = 'tm.shareOld.later'
/** Asked only in Setup, never while a site is being shown; "later" means a week. */
const mayAsk = () => { try { return window.location.pathname.includes('time-machine-setup') && Date.now() > Number(localStorage.getItem(LATER) ?? 0) } catch { return false } }
const askLater = () => { try { localStorage.setItem(LATER, String(Date.now() + 7 * 864e5)) } catch { /* asks again next time */ } }

/** Joins the shared data before a Time Machine page is shown, so nobody edits a copy that is about to be replaced. */
export function SharedData({ children }: { children: ReactNode }) {
  const { currentUser } = useAuth()
  const { canEdit } = useMe()
  const s = useShared()
  const [old, setOld] = useState<Rec[]>([])
  useEffect(() => { if (currentUser) void join(currentUser.id) }, [currentUser])
  useEffect(() => { if (s.mode === 'shared' && canEdit && mayAsk()) setOld(onlyHere()) }, [s.mode, canEdit])
  if (s.mode === 'joining') return <Stack spacing={1.5} sx={{ height: '100%', alignItems: 'center', justifyContent: 'center' }}><CircularProgress /><Typography variant="body2" color="textSecondary">Opening the shared sites</Typography></Stack>
  const sites = old.filter((r) => r.kind === 'site').map((r) => (r.ref as { name: string }).name)
  const touched = [...new Set(old.filter((r) => r.kind !== 'site' && r.site).map((r) => getProjects().find((p) => p.id === r.site)?.name))].filter((n): n is string => !!n && !sites.includes(n))
  return (
    <>
      {children}
      <Snackbar open={!!s.notice} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} onClose={(_, why) => why !== 'clickaway' && closeNotice()}><Alert severity="warning" variant="filled" onClose={closeNotice}>{s.notice}</Alert></Snackbar>
      <Sheet open={old.length > 0} title="Share what is only in this browser?" onClose={() => { askLater(); setOld([]) }} actions={<>
        <Button onClick={() => { forgetOld(); setOld([]) }}>Do not share</Button>
        <Button onClick={() => { askLater(); setOld([]) }}>Ask me later</Button>
        <Button variant="contained" onClick={() => { shareOld(old); forgetOld(); setOld([]) }}>Share with everyone</Button></>}>
        <Typography variant="body2">Sites are now shared: everyone who can sign in to this prototype sees the same ones. This browser still holds things you made before that.</Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5, typography: 'body2' }}>
          {sites.map((n) => <li key={n}>Site: <b>{n}</b></li>)}
          {touched.map((n) => <li key={n}>Your changes in {n}</li>)}
          {!sites.length && !touched.length && <li>{old.length} changed walk{old.length === 1 ? '' : 's or drawings'}</li>}
        </Box>
        <Typography variant="body2" color="textSecondary">Do not share a site whose drawings are confidential. Videos from a folder on this computer are never uploaded.</Typography>
      </Sheet>
    </>
  )
}

/** One small sign that says where the changes go. */
export function SharedChip() {
  const s = useShared()
  const [icon, label, tip] = s.mode === 'local' ? [<CloudOffOutlinedIcon />, 'Only on this computer', `${s.problem ?? 'No connection to the database.'} Changes stay in this browser.`]
    : s.problem ? [<CloudOffOutlinedIcon />, s.problem, 'Keep this page open. It is saved as soon as the connection is back.']
      : s.saving ? [<CloudSyncOutlinedIcon />, 'Saving', 'Your change is on its way.']
        : [<CloudDoneOutlinedIcon />, 'Shared', 'Everyone who can sign in sees the same sites. Changes are saved at once.']
  return <Tooltip title={tip}><Chip size="small" variant="outlined" color={s.mode === 'local' || s.problem ? 'warning' : 'default'} icon={icon} label={label} /></Tooltip>
}
