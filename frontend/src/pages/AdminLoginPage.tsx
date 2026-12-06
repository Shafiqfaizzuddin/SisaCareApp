import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Brand } from '../components/common/Brand'
import { ThemeToggle } from '../components/common/ThemeToggle'
import { LanguageToggle } from '../components/common/LanguageToggle'
import { useLanguage } from '../features/language/LanguageProvider'
import { useRole } from '../features/authentication/useRole'
import {
  emptyAdminCredentials,
  type AdminCredentials,
} from '../features/authentication/session'

export function AdminLoginPage() {
  const { tr } = useLanguage()
  const navigate = useNavigate()
  const { signIn } = useRole()
  const [credentials, setCredentials] =
    useState<AdminCredentials>(emptyAdminCredentials)
  const [loginError, setLoginError] = useState('')
  const [isSigningIn, setIsSigningIn] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSigningIn) return
    setIsSigningIn(true)
    setLoginError('')
    try {
      await signIn(credentials.email, credentials.password, 'admin')
      navigate('/admin')
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : tr('Log masuk gagal. Sila cuba lagi.', 'Sign in failed. Please try again.'),
      )
    } finally {
      setIsSigningIn(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-context">
        <Brand />
        <div>
          <span className="login-context__icon">
            <ShieldCheck size={25} />
          </span>
          <p className="eyebrow">{tr('Pentadbiran perbandaran', 'Municipal administration')}</p>
          <h1>{tr('Urus aduan komuniti dalam satu paparan yang jelas.', 'Coordinate cleaner communities from one clear view.')}</h1>
          <p>{tr('Semak bukti aduan, tugaskan petugas dan pantau kemajuan tindakan.', 'Review incoming evidence, assign staff and track response progress.')}</p>
        </div>
        <p className="login-context__footer">
          {tr('Untuk pentadbir yang diberi kuasa sahaja', 'Authorised administrators only')}
        </p>
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <Link className="back-link" to="/">
            <ArrowLeft size={16} />
            {tr('Kembali ke laman awam', 'Back to public site')}
          </Link>
          <div className="login-heading">
            <span><LockKeyhole size={21} /></span>
            <h2>{tr('Log masuk pentadbir', 'Administrator sign in')}</h2>
            <p>{tr('Gunakan akaun pentadbir anda untuk meneruskan.', 'Use your administrator account to continue.')}</p>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="admin-email">{tr('E-mel kerja', 'Work email')}</label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="name@council.gov.my"
                value={credentials.email}
                onChange={(event) => {
                  setLoginError('')
                  setCredentials((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }}
                disabled={isSigningIn}
                required
              />
            </div>
            <div className="field">
              <div className="field__label-row">
                <label htmlFor="admin-password">{tr('Kata laluan', 'Password')}</label>
                <Link to="/password-reset">{tr('Lupa kata laluan?', 'Forgot password?')}</Link>
              </div>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                placeholder={tr('Masukkan kata laluan', 'Enter your password')}
                value={credentials.password}
                onChange={(event) => {
                  setLoginError('')
                  setCredentials((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }}
                disabled={isSigningIn}
                required
              />
            </div>
            {loginError && (
              <p className="login-error" role="alert">{loginError}</p>
            )}
            <button
              className="button button--primary button--full"
              type="submit"
              disabled={isSigningIn}
            >
              {isSigningIn ? tr('Sedang log masuk', 'Signing in') : tr('Log masuk', 'Sign in')}
            </button>
          </form>
          <p className="login-note">
            {tr('Akses terhad kepada pentadbir yang diberi kuasa. Aktiviti akaun boleh dipantau.', 'Access is restricted to authorised administrators. Account activity may be monitored.')}
          </p>
        </div>
      </section>
      <LanguageToggle />
      <ThemeToggle compact />
    </main>
  )
}
