import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { ThemeModeProvider } from './theme/ThemeModeContext'
import { CameraSelectionProvider } from './state/CameraSelectionContext'
import { TicketsProvider } from './state/TicketsContext'
import { WorkflowProvider } from './state/WorkflowContext'
import { TicketReadsProvider } from './state/TicketReadsContext'
import { TicketQueryProvider } from './state/TicketQueryContext'
import { PreferencesProvider } from './state/PreferencesContext'
import { InboxProvider } from './state/InboxContext'
import { IntegrationsProvider } from './state/IntegrationsContext'
import ThemeScope from './theme/ThemeScope'
import AppShell from './layout/AppShell'
import LoginPage from './pages/LoginPage'
import EarthModule from './modules/earth/EarthModule'
import ModulePlaceholder from './modules/ModulePlaceholder'
import Administration from './modules/admin/Administration'
import TimeMachine, { TimeMachineSetup } from './modules/timemachine/TimeMachine'
import { HOME, MODULES } from './layout/modules'

function RequireAuth() {
  const { currentUser, ready } = useAuth()
  const location = useLocation()
  if (!ready) return null
  // Shared links (a walk, a proof, a ticket) open their page after sign-in.
  if (!currentUser) return <Navigate to="/login" replace state={location.search ? { from: `${location.pathname}${location.search}` } : undefined} />
  return <Outlet />
}

export default function App() {
  return (
    <ThemeModeProvider>
      <AuthProvider>
        <PreferencesProvider>
        <InboxProvider>
        <CameraSelectionProvider>
          <WorkflowProvider>
          <TicketsProvider>
            <TicketReadsProvider>
            <IntegrationsProvider>
              <TicketQueryProvider>
                <BrowserRouter>
                  <Routes>
                    <Route element={<ThemeScope />}>
                      <Route path="/login" element={<LoginPage />} />
                    </Route>
                    <Route element={<RequireAuth />}>
                      <Route element={<ThemeScope />}>
                      <Route element={<AppShell />}>
                        <Route path="/earth" element={<EarthModule />} />
                        <Route path="/administration" element={<Administration />} />
                        <Route path="/time-machine" element={<TimeMachine />} />
                        <Route path="/time-machine-setup" element={<TimeMachineSetup />} />
                        {MODULES.filter((m) => m.id !== 'earth' && m.id !== 'administration' && m.id !== 'timemachine' && m.id !== 'timemachinesetup').map((m) => (
                          <Route key={m.id} path={m.path} element={<ModulePlaceholder moduleId={m.id} />} />
                        ))}
                      </Route>
                      </Route>
                    </Route>
                    <Route path="*" element={<Navigate to={HOME} replace />} />
                  </Routes>
                </BrowserRouter>
              </TicketQueryProvider>
            </IntegrationsProvider>
            </TicketReadsProvider>
          </TicketsProvider>
          </WorkflowProvider>
        </CameraSelectionProvider>
        </InboxProvider>
        </PreferencesProvider>
      </AuthProvider>
    </ThemeModeProvider>
  )
}
