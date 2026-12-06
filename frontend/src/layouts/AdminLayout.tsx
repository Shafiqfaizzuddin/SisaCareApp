import {
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Settings,
  Recycle,
  BookOpen,
  Users,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Brand } from '../components/common/Brand'
import { useRole } from '../features/authentication/useRole'
import { displayInitials } from '../lib/display-initials'
import { ThemeToggle } from '../components/common/ThemeToggle'
import { LanguageToggle } from '../components/common/LanguageToggle'
import { useLanguage } from '../features/language/LanguageProvider'

export function AdminLayout() {
  const { user, signOut } = useRole()
  const location = useLocation()
  const { tr } = useLanguage()

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Brand compact />
        <nav aria-label={tr('Navigasi pentadbir', 'Administrator navigation')}>
          <Link to="/admin" className={location.pathname === '/admin' && location.hash !== '#reports' ? 'active' : undefined}>
            <LayoutDashboard size={18} />
            {tr('Gambaran keseluruhan', 'Overview')}
          </Link>
          <Link to="/admin#reports" className={location.pathname === '/admin' && location.hash === '#reports' ? 'active' : undefined}
            onClick={() => { if (location.pathname === '/admin' && location.hash === '#reports')
              document.getElementById('reports')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }) }}>
            <ClipboardList size={18} />
            {tr('Aduan', 'Reports')}
          </Link>
          <NavLink to="/admin/recycling-points"><Recycle size={18} />{tr('Lokasi kitar semula', 'Recycling locations')}</NavLink>
          <NavLink to="/admin/learn"><BookOpen size={18} />{tr('Kandungan pembelajaran', 'Learn content')}</NavLink>
          <NavLink to="/admin/staff"><Users size={18} />{tr('Petugas dan pemandu', 'Staff and drivers')}</NavLink>
          <span className="admin-sidebar__disabled">
            <Settings size={18} />
            {tr('Tetapan', 'Settings')}
          </span>
        </nav>
        <div className="admin-sidebar__footer">
          <Link to="/" aria-label={tr('Laman awam', 'Public site')} title={tr('Laman awam', 'Public site')}>
            <ExternalLink size={17} />
            {tr('Laman awam', 'Public site')}
          </Link>
          <Link to="/" onClick={signOut} aria-label={tr('Log keluar', 'Sign out')} title={tr('Log keluar', 'Sign out')}>
            <LogOut size={17} />
            {tr('Log keluar', 'Sign out')}
          </Link>
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div>
            <span className="admin-topbar__label">{tr('Pentadbiran sisa komuniti', 'Municipal administration')}</span>
            <strong>{tr('Aduan sisa', 'Waste reports')}</strong>
          </div>
          <LanguageToggle />
          <ThemeToggle compact />
          <div className="admin-profile" aria-label={tr('Pentadbir yang log masuk', 'Signed in administrator')}>
            <span>{user ? displayInitials(user.name) : 'AD'}</span>
            <div>
              <strong>{user?.name ?? tr('Pentadbir', 'Administrator')}</strong>
              <small>{user?.title ?? tr('Pentadbir', 'Administrator')}</small>
            </div>
          </div>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
