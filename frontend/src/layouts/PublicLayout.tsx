import {
  ArrowRight,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Brand } from '../components/common/Brand'
import { useRole } from '../features/authentication/useRole'
import { displayInitials } from '../lib/display-initials'
import { ThemeToggle } from '../components/common/ThemeToggle'
import { LanguageToggle } from '../components/common/LanguageToggle'
import { useLanguage } from '../features/language/LanguageProvider'

const navigation = [
  { label: 'Home', to: '/' },
  { label: 'Report waste', to: '/report' },
  { label: 'Learn', to: '/education' },
]

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const { role, user, signOut } = useRole()
  const { tr } = useLanguage()

  const logOut = () => {
    setLogoutError('')
    void signOut().then(() => setMenuOpen(false)).catch((error: unknown) =>
      setLogoutError(error instanceof Error ? error.message : 'Sign out failed. Please try again.'))
  }

  return (
    <div className="site-shell">
      <header className="public-header">
        <div className="container public-header__inner">
          <Brand />
          <nav
            className={`public-nav ${menuOpen ? 'public-nav--open' : ''}`}
            aria-label={tr('Navigasi utama', 'Primary navigation')}
          >
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMenuOpen(false)}
              >
                {item.to === '/' ? tr('Laman utama', 'Home') : item.to === '/report' ? tr('Lapor sisa', 'Report waste') : tr('Belajar', 'Learn')}
              </NavLink>
            ))}
            {role === 'user' && user ? (
              <>
                <Link
                  className="member-profile-link"
                  to="/account"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>{displayInitials(user.name)}</span>
                  <strong>{user.name}</strong>
                </Link>
                <button
                  className="icon-button public-nav__signout"
                  type="button"
                  aria-label={tr('Log keluar', 'Sign out')}
                  title={tr('Log keluar', 'Sign out')}
                  onClick={logOut}
                >
                  <LogOut size={17} />
                </button>
              </>
            ) : role === 'admin' ? (
              <>
                <Link
                  className="button button--quiet public-nav__admin"
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                >
                  <LayoutDashboard size={17} />
                  {tr('Ruang pentadbir', 'Admin workspace')}
                </Link>
                <button
                  className="icon-button public-nav__signout"
                  type="button"
                  aria-label={tr('Log keluar', 'Sign out')}
                  title={tr('Log keluar', 'Sign out')}
                  onClick={logOut}
                >
                  <LogOut size={17} />
                </button>
              </>
            ) : role === 'staff' ? (
              <>
                <Link
                  className="button button--quiet public-nav__staff"
                  to="/staff"
                  onClick={() => setMenuOpen(false)}
                >
                  <LayoutDashboard size={17} />
                  {tr('Papan pemuka petugas', 'Staff dashboard')}
                </Link>
                <button
                  className="icon-button public-nav__signout"
                  type="button"
                  aria-label={tr('Log keluar', 'Sign out')}
                  title={tr('Log keluar', 'Sign out')}
                  onClick={logOut}
                >
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <>
                <Link
                  className="button button--quiet public-nav__member-login"
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                >
                  <LogIn size={17} />
                  {tr('Log masuk', 'Sign in')}
                </Link>
                <Link
                  className="button button--quiet public-nav__admin-login"
                  to="/admin/login"
                  aria-label={tr('Log masuk pentadbir', 'Administrator sign in')}
                  onClick={() => setMenuOpen(false)}
                >
                  <ShieldCheck size={17} />
                  {tr('Log masuk pentadbir', 'Administrator sign in')}
                </Link>
              </>
            )}
          </nav>
          <LanguageToggle />
          <ThemeToggle compact />
          <button
            className="icon-button public-header__menu"
            type="button"
            aria-label={menuOpen ? tr('Tutup navigasi', 'Close navigation') : tr('Buka navigasi', 'Open navigation')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      {logoutError && <div className="container" role="alert">{logoutError}</div>}

      <main>
        <Outlet />
      </main>

      <footer className="public-footer">
        <div className="container public-footer__inner">
          <div>
            <Brand compact />
            <p>{tr('Membantu komuniti melaporkan sisa dengan jelas dan pantas.', 'Helping communities report waste clearly and quickly.')}</p>
          </div>
          <div className="public-footer__links">
            <Link to="/report">
              {tr('Buat aduan', 'Make a report')} <ArrowRight size={15} />
            </Link>
            <Link to="/education">{tr('Panduan sisa', 'Waste guide')}</Link>
            <Link to="/privacy">{tr('Privasi', 'Privacy')}</Link>
            <Link to="/admin/login">{tr('Akses pentadbir', 'Administrator access')}</Link>
          </div>
          <p className="public-footer__meta">
            {tr('Untuk kawasan kejiranan yang lebih bersih dan selamat.', 'Built for cleaner, safer neighbourhoods.')}
          </p>
        </div>
      </footer>
    </div>
  )
}
