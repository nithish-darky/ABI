import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell, CircleHelp, Compass, FolderKanban,
  LayoutDashboard, LogOut, Menu, MessageSquare, Moon, Plus, Search, Settings,
  Sun, UserRound, Users, X, Layers3,
} from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/useApp'
import { Brand, PageBackButton, ProfileAvatar } from './Ui'

const businessNavigation = [
  { label: 'Overview', path: '/business/dashboard', icon: LayoutDashboard },
  { label: 'My profile', path: '/business/profile', icon: UserRound },
  { label: 'My projects', path: '/business/projects', icon: FolderKanban },
  { label: 'My services', path: '/business/services', icon: Layers3 },
  { label: 'Add a service', path: '/business/services/add', icon: Plus },
  { label: 'Customer messages', path: '/messages', icon: MessageSquare },
  { label: 'Notifications', path: '/notifications', icon: Bell, badge: true },
]

const customerNavigation = [
  { label: 'Overview', path: '/customer/dashboard', icon: LayoutDashboard },
  { label: 'Explore services', path: '/customer/explore', icon: Compass },
  { label: 'Find businesses', path: '/customer/businesses', icon: Users },
  { label: 'My profile', path: '/customer/profile', icon: UserRound },
  { label: 'Messages', path: '/messages', icon: MessageSquare },
  { label: 'Notifications', path: '/notifications', icon: Bell, badge: true },
]

export default function DashboardLayout() {
  const { currentUser, store, logout, updateSettings } = useApp()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const navigation = currentUser?.role === 'Business' ? businessNavigation : customerNavigation
  const unreadCount = store.unreadNotificationCount ?? store.notifications.filter((notice) => !notice.read).length
  const isDark = store.settings.theme === 'dark'

  function switchTheme() {
    updateSettings({ theme: isDark ? 'light' : 'dark' })
  }

  function signOut() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`workspace ${isDark ? 'workspace-dark' : ''}`}>
      {sidebarOpen && <button className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" />}
      <aside className={`workspace-sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <Brand />
          <button className="icon-button mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={19} /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-navigation" aria-label="Workspace navigation">
          {navigation.map(({ label, path, icon: Icon, badge }) => (
            <NavLink key={path} to={path} onClick={() => setSidebarOpen(false)} className={({ isActive }) => `side-link ${isActive || location.pathname === path ? 'side-link-active' : ''}`}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {badge && unreadCount > 0 && <span className="nav-badge">{unreadCount}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink to="/help" onClick={() => setSidebarOpen(false)} className="side-link"><CircleHelp size={18} /><span>Help & support</span></NavLink>
          <NavLink to="/settings" onClick={() => setSidebarOpen(false)} className="side-link"><Settings size={18} /><span>Settings</span></NavLink>
          <div className="sidebar-profile">
            <ProfileAvatar src={currentUser?.avatar} name={currentUser?.name} className="sidebar-profile-avatar" />
            <div className="profile-summary">
              <strong>{currentUser?.name || 'Demo User'}</strong>
              <small>{currentUser?.role === 'Business' ? currentUser.businessName || 'Business account' : 'Customer account'}</small>
            </div>
            <button type="button" className="icon-button signout-icon" onClick={signOut} aria-label="Log out"><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="topbar-search">
            <Search size={16} />
            <input
              aria-label="Search services"
              placeholder="Search anything..."
              onKeyDown={(event) => {
                if (event.key === 'Enter' && currentUser?.role === 'Customer') {
                  navigate(`/customer/explore?search=${encodeURIComponent(event.currentTarget.value)}`)
                }
              }}
            />
            <kbd>⌘ K</kbd>
          </div>
          <div className="topbar-actions">
            <button className="icon-button" onClick={switchTheme} aria-label="Toggle theme">{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button className="icon-button topbar-notification" onClick={() => navigate('/notifications')} aria-label="Open notifications">
              <Bell size={18} />{unreadCount > 0 && <span />}
            </button>
            <button className="topbar-user" onClick={() => navigate(currentUser?.role === 'Business' ? '/business/profile' : '/customer/profile')}>
              <ProfileAvatar src={currentUser?.avatar} name={currentUser?.name} className="topbar-profile-avatar" />
              <span>{currentUser?.name?.split(' ')[0]}</span>
            </button>
          </div>
        </header>
        <main className="workspace-content">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
          <PageBackButton />
        </main>
      </div>
    </div>
  )
}
