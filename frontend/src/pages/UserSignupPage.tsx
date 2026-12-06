import { ArrowLeft, MailCheck, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Brand } from '../components/common/Brand'
import { ThemeToggle } from '../components/common/ThemeToggle'
import { LanguageToggle } from '../components/common/LanguageToggle'
import { useLanguage } from '../features/language/LanguageProvider'
import { useRole } from '../features/authentication/useRole'
import { supabaseClient } from '../lib/supabase'

interface SignupFields {
  fullName: string
  email: string
  password: string
  confirmPassword: string
}

const EMPTY_FIELDS: SignupFields = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
}

export function UserSignupPage() {
  const navigate = useNavigate()
  const { signUp } = useRole()
  const { tr } = useLanguage()
  const [fields, setFields] = useState(EMPTY_FIELDS)
  const [signupError, setSignupError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const [resendStatus, setResendStatus] = useState('')
  const [isResending, setIsResending] = useState(false)

  async function resendConfirmation() {
    if (!supabaseClient || !confirmationEmail || isResending) return
    setIsResending(true)
    setResendStatus('')
    try {
      const { error } = await supabaseClient.auth.resend({ type: 'signup', email: confirmationEmail,
        options: { emailRedirectTo: `${window.location.origin}/login` } })
      setResendStatus(error?.message ?? 'If confirmation is still needed, a new email has been sent.')
    } catch {
      setResendStatus('The confirmation email could not be resent. Please try again.')
    } finally {
      setIsResending(false)
    }
  }

  function updateField(field: keyof SignupFields, value: string) {
    setSignupError('')
    setFields((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return
    if (fields.fullName.trim().length < 2) {
      setSignupError('Enter your full name.')
      return
    }
    if (fields.password.length < 8) {
      setSignupError('Use a password with at least 8 characters.')
      return
    }
    if (fields.password !== fields.confirmPassword) {
      setSignupError('The passwords do not match.')
      return
    }

    setIsSubmitting(true)
    setSignupError('')
    try {
      const result = await signUp(fields.fullName, fields.email, fields.password)
      if (result.requiresEmailConfirmation) {
        setConfirmationEmail(fields.email.trim())
      } else {
        navigate('/account')
      }
    } catch (error) {
      setSignupError(
        error instanceof Error
          ? error.message
          : 'The account could not be created. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="login-page signup-page">
      <section className="login-context">
        <Brand />
        <div>
          <span className="login-context__icon"><UserPlus size={25} /></span>
          <p className="eyebrow">{tr('Sertai SisaCare', 'Join SisaCare')}</p>
          <h1>{tr('Aduan anda membantu komuniti.', 'Make your community reports count.')}</h1>
          <p>
            {tr('Daftar akaun komuniti untuk menghantar aduan dan menjejaki perkembangannya.', 'Create a community account to submit reports and follow their progress.')}
          </p>
        </div>
        <p className="login-context__footer">
          {tr('Aduan akan disemak oleh pentadbir.', 'Reports are reviewed by an administrator.')}
        </p>
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <Link className="back-link" to="/">
            <ArrowLeft size={16} />
            {tr('Kembali ke laman awam', 'Back to public site')}
          </Link>

          {confirmationEmail ? (
            <div className="signup-confirmation" role="status">
              <span><MailCheck size={24} /></span>
              <h2>{tr('Semak e-mel anda', 'Check your email')}</h2>
              <p>
                {tr('Semak pautan pengesahan di', 'Check')} <strong>{confirmationEmail}</strong>.
                {tr(' Buka pautan itu untuk mengesahkan alamat e-mel, kemudian log masuk.', ' Open the link to confirm your address, then sign in.')}
              </p>
              <button className="member-login-card__resend" type="button" onClick={() => void resendConfirmation()}
                disabled={isResending}>{isResending ? tr('Menghantar...', 'Sending...') : tr('Hantar semula e-mel pengesahan', 'Resend verification email')}</button>
              {resendStatus && <p role="status">{resendStatus}</p>}
              <Link className="button button--primary button--full" to="/login">
                {tr('Teruskan ke log masuk', 'Continue to sign in')}
              </Link>
            </div>
          ) : (
            <>
              <div className="login-heading">
                <span><UserPlus size={21} /></span>
                <h2>{tr('Daftar akaun komuniti', 'Create community account')}</h2>
                <p>{tr('Daftar untuk menghantar dan menjejaki aduan sisa komuniti.', 'Register to submit and track community waste reports.')}</p>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="field">
                  <label htmlFor="signup-name">{tr('Nama penuh', 'Full name')}</label>
                  <input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    placeholder={tr('Masukkan nama penuh', 'Enter your full name')}
                    value={fields.fullName}
                    onChange={(event) => updateField('fullName', event.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="signup-email">{tr('Alamat e-mel', 'Email address')}</label>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={fields.email}
                    onChange={(event) => updateField('email', event.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="signup-password">{tr('Kata laluan', 'Password')}</label>
                  <input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder={tr('Sekurang-kurangnya 8 aksara', 'At least 8 characters')}
                    minLength={8}
                    value={fields.password}
                    onChange={(event) => updateField('password', event.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="signup-confirm-password">{tr('Sahkan kata laluan', 'Confirm password')}</label>
                  <input
                    id="signup-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder={tr('Ulang kata laluan', 'Repeat your password')}
                    minLength={8}
                    value={fields.confirmPassword}
                    onChange={(event) =>
                      updateField('confirmPassword', event.target.value)
                    }
                    disabled={isSubmitting}
                    required
                  />
                </div>
                {signupError && (
                  <p className="login-error" role="alert">{signupError}</p>
                )}
                <button
                  className="button button--primary button--full"
                  type="submit"
                  disabled={isSubmitting}
                >
                  <UserPlus size={17} />
                  {isSubmitting ? tr('Mendaftarkan akaun', 'Creating account') : tr('Daftar akaun', 'Create account')}
                </button>
              </form>
              <p className="login-note">
                {tr('Sudah ada akaun?', 'Already have an account?')} <Link to="/login">{tr('Log masuk', 'Sign in')}</Link>
              </p>
            </>
          )}
        </div>
      </section>
      <LanguageToggle /><ThemeToggle compact />
    </main>
  )
}
