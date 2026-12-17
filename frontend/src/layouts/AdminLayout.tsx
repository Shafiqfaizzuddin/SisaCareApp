import {
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  BookOpen,
  Menu,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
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
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => setMenuOpen(false), [location.pathname, location.hash])

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar" onKeyDown={(event) => {
        if (event.key === 'Escape') setMenuOpen(false)
      }}>
        <Brand compact />
        <div className="admin-sidebar__header-controls">
          <LanguageToggle />
          <ThemeToggle compact />
          <button
            className="admin-sidebar__toggle"
            type="button"
            aria-controls="admin-mobile-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? tr('Tutup menu pentadbir', 'Close administrator menu') : tr('Buka menu pentadbir', 'Open administrator menu')}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
        <div id="admin-mobile-navigation" className={`admin-sidebar__menu${menuOpen ? ' admin-sidebar__menu--open' : ''}`}>
          <nav aria-label={tr('Navigasi pentadbir', 'Administrator navigation')}>
            <Link to="/admin" className={location.pathname === '/admin' && location.hash !== '#reports' ? 'active' : undefined}
              onClick={() => setMenuOpen(false)}>
              <LayoutDashboard size={18} />
              {tr('Gambaran keseluruhan', 'Overview')}
            </Link>
            <Link to="/admin#reports" className={location.pathname === '/admin' && location.hash === '#reports' ? 'active' : undefined}
              onClick={() => { setMenuOpen(false); if (location.pathname === '/admin' && location.hash === '#reports')
                document.getElementById('reports')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }) }}>
              <ClipboardList size={18} />
              {tr('Aduan', 'Reports')}
            </Link>
            <NavLink to="/admin/learn" onClick={() => setMenuOpen(false)}><BookOpen size={18} />{tr('Kandungan pembelajaran', 'Learn content')}</NavLink>
            <NavLink to="/admin/staff" onClick={() => setMenuOpen(false)}><Users size={18} />{tr('Petugas dan pemandu', 'Staff and drivers')}</NavLink>
          </nav>
          <div className="admin-sidebar__identity" aria-label={tr('Pentadbir yang log masuk', 'Signed in administrator')}>
            <span aria-hidden="true">{user ? displayInitials(user.name) : 'AD'}</span>
            <strong>{user?.name ?? tr('Pentadbir', 'Administrator')}</strong>
          </div>
          <div className="admin-sidebar__footer">
            <Link to="/" onClick={() => setMenuOpen(false)} aria-label={tr('Laman awam', 'Public site')} title={tr('Laman awam', 'Public site')}>
              <ExternalLink size={17} />
              {tr('Laman awam', 'Public site')}
            </Link>
            <Link to="/" onClick={signOut} aria-label={tr('Log keluar', 'Sign out')} title={tr('Log keluar', 'Sign out')}>
              <LogOut size={17} />
              {tr('Log keluar', 'Sign out')}
            </Link>
          </div>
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
