import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabaseClient } from '../lib/supabase'
import { ThemeToggle } from '../components/common/ThemeToggle'
import { LanguageToggle } from '../components/common/LanguageToggle'
import { useLanguage } from '../features/language/LanguageProvider'

export function PasswordResetPage() {
  const { tr } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sent, setSent] = useState(false)
  const [message, setMessage] = useState('')
  const recovery = new URLSearchParams(window.location.search).get('mode') === 'recovery'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabaseClient) return setMessage(tr('Pengesahan identiti belum dikonfigurasi.', 'Authentication is not configured.'))
    setMessage('')
    if (recovery) {
      const { error } = await supabaseClient.auth.updateUser({ password })
      setMessage(error?.message ?? tr('Kata laluan telah dikemas kini. Anda boleh log masuk sekarang.', 'Password updated. You can sign in now.'))
    } else {
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/password-reset?mode=recovery`,
      })
      if (error) setMessage(error.message)
      else setSent(true)
    }
  }

  return <main className="login-page member-login-page"><section className="login-panel"><div className="login-form-wrap">
    <Link className="back-link" to="/login">{tr('Kembali ke log masuk', 'Back to sign in')}</Link>
    <div className="login-heading"><h1>{recovery ? tr('Tetapkan kata laluan baharu', 'Set a new password') : tr('Tetapkan semula kata laluan', 'Reset your password')}</h1></div>
    {sent ? <p>{tr('Semak e-mel anda untuk pautan tetapan semula kata laluan.', 'Check your email for a password reset link.')}</p> : <form onSubmit={handleSubmit}>
      {recovery ? <div className="field"><label htmlFor="new-password">{tr('Kata laluan baharu', 'New password')}</label><input id="new-password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={event => setPassword(event.target.value)} required /></div>
        : <div className="field"><label htmlFor="reset-email">{tr('Alamat e-mel', 'Email address')}</label><input id="reset-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></div>}
      <button className="button button--primary button--full" type="submit">{recovery ? tr('Kemas kini kata laluan', 'Update password') : tr('Hantar pautan tetapan semula', 'Send reset link')}</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </div></section><LanguageToggle /><ThemeToggle compact /></main>
}
