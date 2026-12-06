import { ClipboardList, LogOut } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { Brand } from '../components/common/Brand'
import { ThemeToggle } from '../components/common/ThemeToggle'
import { LanguageToggle } from '../components/common/LanguageToggle'
import { useLanguage } from '../features/language/LanguageProvider'
import { useRole } from '../features/authentication/useRole'

export function StaffLayout() {
  const { user, signOut } = useRole()
  const { tr } = useLanguage()
  return <div className="admin-shell staff-shell"><aside className="admin-sidebar staff-sidebar"><Brand compact />
    <nav aria-label={tr('Navigasi petugas', 'Staff navigation')}><NavLink to="/staff"><ClipboardList size={18} />{tr('Tugasan saya', 'My assigned tasks')}</NavLink></nav>
    <div className="admin-sidebar__footer"><Link to="/" onClick={() => void signOut()} aria-label={tr('Log keluar', 'Sign out')}><LogOut size={17} />{tr('Log keluar', 'Sign out')}</Link></div>
  </aside><div className="admin-workspace"><header className="admin-topbar staff-topbar"><div>
    <span className="admin-topbar__label">{tr('Petugas kutipan', 'Collection staff')}</span><strong>{user?.name ?? tr('Petugas / Pemandu', 'Staff / Driver')}</strong>
  </div><LanguageToggle /><ThemeToggle compact /></header><main className="admin-content staff-content"><Outlet /></main></div></div>
}
