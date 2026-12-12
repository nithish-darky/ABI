import { lazy, Suspense } from 'react'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppProvider } from './context/AppContext.jsx'
import { useApp } from './context/useApp'
import { PageBackButton } from './components/Ui'
import DashboardLayout from './components/DashboardLayout'
import './App.css'

const LandingPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.LandingPage })))
const EntryPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.EntryPage })))
const LoginPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.LoginPage })))
const OnboardingPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.OnboardingPage })))
const RoleSelectionPage = lazy(() => import('./pages/PublicPages').then((module) => ({ default: module.RoleSelectionPage })))
const dashboardPage = (name) => lazy(() => import('./pages/DashboardPages').then((module) => ({ default: module[name] })))
const marketplacePage = (name) => lazy(() => import('./pages/MarketplacePages').then((module) => ({ default: module[name] })))
const workspacePage = (name) => lazy(() => import('./pages/WorkspacePages').then((module) => ({ default: module[name] })))
const BusinessDashboard = dashboardPage('BusinessDashboard')
const CustomerDashboard = dashboardPage('CustomerDashboard')
const ProjectsPage = dashboardPage('ProjectsPage')
const BusinessProfilePage = marketplacePage('BusinessProfilePage')
const CustomerProfilePage = marketplacePage('CustomerProfilePage')
const FindBusinessesPage = marketplacePage('FindBusinessesPage')
const PublicProfilePage = marketplacePage('PublicProfilePage')
const ServiceDetailPage = marketplacePage('ServiceDetailPage')
const ExploreServicesPage = marketplacePage('ExploreServicesPage')
const HelpPage = workspacePage('HelpPage')
const MessagesPage = workspacePage('MessagesPage')
const NotificationsPage = workspacePage('NotificationsPage')
const SettingsPage = workspacePage('SettingsPage')
const ServiceFormPage = workspacePage('ServiceFormPage')
const ServicesPage = workspacePage('ServicesPage')

function RequireUser() {
  const { currentUser, authLoading } = useApp()
  const location = useLocation()
  if (authLoading) return <div className="route-loading"><span className="route-spinner" /> Restoring your session...</div>
  return currentUser ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />
}

function RequireRole({ role, children }) {
  const { currentUser, authLoading } = useApp()
  if (authLoading) return <div className="route-loading"><span className="route-spinner" /> Restoring your session...</div>
  if (!currentUser) return <Navigate to="/login" replace />
  if (!currentUser.role) return <Navigate to="/select-role" replace />
  if (!currentUser.onboardingCompleted) return <Navigate to="/onboarding" replace />
  if (currentUser.role !== role) {
    return <Navigate to={currentUser.role === 'Business' ? '/business/dashboard' : '/customer/dashboard'} replace />
  }
  return children
}

function AppRoutes() {
  const { currentUser, authLoading } = useApp()
  const dashboardPath = currentUser?.role === 'Business' ? '/business/dashboard' : '/customer/dashboard'

  return (
    <>
      <Suspense fallback={<div className="route-loading"><span className="route-spinner" /> Loading your workspace...</div>}>
        <Routes>
          <Route path="/" element={authLoading ? <div className="route-loading"><span className="route-spinner" /> Restoring your session...</div> : <EntryPage />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/login" element={currentUser ? <Navigate to={!currentUser.role ? '/select-role' : currentUser.onboardingCompleted ? dashboardPath : '/onboarding'} replace /> : <LoginPage />} />
          <Route path="/profile/:id" element={<div className="standalone-profile"><PublicProfilePage /></div>} />
          <Route element={<RequireUser />}>
            <Route path="/select-role" element={<RoleSelectionPage />} />
            <Route
              path="/onboarding"
              element={!currentUser?.role
                ? <Navigate to="/select-role" replace />
                : currentUser.onboardingCompleted
                  ? <Navigate to={dashboardPath} replace />
                  : <OnboardingPage />}
            />
            <Route element={<DashboardLayout />}>
              <Route path="/business/dashboard" element={<RequireRole role="Business"><BusinessDashboard /></RequireRole>} />
              <Route path="/business/profile" element={<RequireRole role="Business"><BusinessProfilePage /></RequireRole>} />
              <Route path="/business/projects" element={<RequireRole role="Business"><ProjectsPage /></RequireRole>} />
              <Route path="/business/services" element={<RequireRole role="Business"><ServicesPage /></RequireRole>} />
              <Route path="/business/services/add" element={<RequireRole role="Business"><ServiceFormPage /></RequireRole>} />
              <Route path="/business/services/edit/:id" element={<RequireRole role="Business"><ServiceFormPage /></RequireRole>} />
              <Route path="/customer/dashboard" element={<RequireRole role="Customer"><CustomerDashboard /></RequireRole>} />
              <Route path="/customer/explore" element={<RequireRole role="Customer"><ExploreServicesPage /></RequireRole>} />
              <Route path="/customer/services/:id" element={<RequireRole role="Customer"><ServiceDetailPage /></RequireRole>} />
              <Route path="/customer/businesses" element={<RequireRole role="Customer"><FindBusinessesPage /></RequireRole>} />
              <Route path="/customer/profile" element={<RequireRole role="Customer"><CustomerProfilePage /></RequireRole>} />
              <Route path="/messages" element={<MessagesPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<div className="not-found"><h1>Page not found</h1><Link to="/">Back home</Link><PageBackButton /></div>} />
        </Routes>
      </Suspense>
      <Toaster position="top-right" richColors closeButton />
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  )
}
