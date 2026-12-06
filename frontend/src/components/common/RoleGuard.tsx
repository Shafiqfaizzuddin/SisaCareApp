import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useRole } from '../../features/authentication/useRole'
import { useLanguage } from '../../features/language/LanguageProvider'
import type { UserRole } from '../../types'

interface RoleGuardProps {
  allow: UserRole[]
  redirectTo: string
  children: ReactNode
}

export function RoleGuard({ allow, redirectTo, children }: RoleGuardProps) {
  const { tr } = useLanguage()
  const { isAuthLoading, role } = useRole()
  const location = useLocation()

  if (isAuthLoading) {
    return <p className="empty-state empty-state--page">{tr('Memulihkan sesi...', 'Restoring session...')}</p>
  }

  if (!allow.includes(role)) {
    return <Navigate to={redirectTo} replace state={{ returnTo: location.pathname }} />
  }

  return children
}
