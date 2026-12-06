import { useEffect, useState, type FormEvent } from 'react'
import { grantStaff, inviteStaff, listStaff, resendStaffVerification, revokeStaff, type StaffGrant } from '../features/collection/collection-api'
import { useLanguage } from '../features/language/LanguageProvider'

export function AdminStaffPage() {
  const { tr } = useLanguage()
  const [grants, setGrants] = useState<StaffGrant[]>([])
  const [userId, setUserId] = useState('')
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState<'staff' | 'driver'>('staff')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function refresh() { setGrants(await listStaff()) }
  useEffect(() => { void refresh().catch(cause => setError(cause instanceof Error ? cause.message : tr('Maklumat petugas tidak tersedia.', 'Staff unavailable.'))) }, [tr])
  async function invite(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      const result = await inviteStaff(email, displayName, role)
      await refresh(); setEmail(''); setDisplayName('')
      setMessage(tr(`Jemputan dihantar kepada ${result.email}. Mereka boleh menetapkan kata laluan melalui pautan e-mel dan log masuk sebagai ${role === 'driver' ? 'pemandu' : 'petugas'}.`, `Invitation sent to ${result.email}. They can set a password from the email link, then sign in as ${role}.`))
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('Jemputan gagal dihantar.', 'Invitation failed.')) }
    finally { setBusy(false) }
  }
  async function grantExisting(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try { await grantStaff(userId, role); await refresh(); setUserId(''); setMessage(tr('Akaun sedia ada diberi akses kutipan.', 'Existing account granted collection access.')) }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('Pemberian akses gagal.', 'Grant failed.')) }
    finally { setBusy(false) }
  }
  async function revoke(grant: StaffGrant) {
    setBusy(true); setError('')
    try { await revokeStaff(grant.user_id, grant.role); await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('Pembatalan akses gagal.', 'Revocation failed.')) }
    finally { setBusy(false) }
  }
  async function resend(grant: StaffGrant) {
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await resendStaffVerification(grant.user_id)
      setMessage(tr(`E-mel pengesahan diminta untuk ${result.email}. Minta mereka menyemak peti masuk.`, `Verification email requested for ${result.email}. Ask them to check their inbox.`))
      await refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : tr('E-mel pengesahan tidak dapat dihantar semula.', 'Could not resend the verification email.')) }
    finally { setBusy(false) }
  }
  return <div className="admin-staff-page"><header className="admin-page-heading"><div><p className="eyebrow">{tr('Kawalan akses', 'Access control')}</p><h1>{tr('Petugas dan pemandu', 'Staff and drivers')}</h1>
    <p>{tr('Jemput petugas atau pemandu baharu, kemudian tugaskan aduan yang disahkan kepada akaun mereka.', 'Invite a new staff member or driver, then assign verified reports to their account.')}</p></div></header>
    <section className="admin-panel"><h2>{tr('Jemput petugas atau pemandu', 'Invite a staff member or driver')}</h2><p>{tr('E-mel jemputan membolehkan mereka menetapkan kata laluan. Pelayan memberikan akses kepada akaun pengesahan yang tepat.', 'The invitation email lets them create their password. Access is granted by the server to that exact Auth account.')}</p>
      <form className="staff-grant-form" onSubmit={invite}>
      <div className="field"><label htmlFor="staff-name">{tr('Nama penuh', 'Full name')}</label><input id="staff-name" autoComplete="name" maxLength={120} value={displayName} onChange={event => setDisplayName(event.target.value)} required /></div>
      <div className="field"><label htmlFor="staff-email">{tr('Alamat e-mel', 'Email address')}</label><input id="staff-email" type="email" autoComplete="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} required /></div>
      <div className="field"><label htmlFor="staff-role">{tr('Peranan', 'Role')}</label><select id="staff-role" value={role} onChange={event => setRole(event.target.value as 'staff' | 'driver')}><option value="staff">{tr('Petugas', 'Staff')}</option><option value="driver">{tr('Pemandu', 'Driver')}</option></select></div>
      <button className="button button--primary" disabled={busy}>{busy ? tr('Sedang menghantar…', 'Sending…') : tr('Cipta akaun dan hantar jemputan', 'Create account and send invite')}</button></form>
      {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    </section>
    <section className="admin-panel"><h2>{tr('Beri akses kepada akaun sedia ada', 'Grant an existing account')}</h2><p>{tr('Gunakan pilihan ini jika individu tersebut sudah mempunyai akaun SisaCare yang disahkan. Cari UUID akaun dalam Supabase Authentication.', 'Use this when the person already has a confirmed SisaCare account. Find their Auth UUID in Supabase Authentication.')}</p><form className="staff-grant-form" onSubmit={grantExisting}>
      <div className="field"><label htmlFor="staff-id">UUID Auth</label><input id="staff-id" value={userId} onChange={event => setUserId(event.target.value)} required /></div>
      <button className="button button--secondary" disabled={busy}>{tr('Berikan peranan terpilih', 'Grant selected role')}</button></form></section>
    <section className="admin-panel"><h2>{tr('Akses peranan', 'Role grants')}</h2><div className="staff-grant-list">{grants.map(grant => <div key={`${grant.user_id}:${grant.role}`}>
      <div><strong>{grant.display_name || grant.email || (grant.role === 'driver' ? tr('Pemandu', 'Driver') : tr('Petugas', 'Staff'))}</strong>
        {grant.display_name && grant.email && <small>{grant.email}</small>}
        <small>{grant.role === 'driver' ? tr('Pemandu', 'Driver') : tr('Petugas', 'Staff')} · {grant.revoked_at ? tr('Akses dibatalkan', 'Revoked') : tr('Aktif', 'Active')}{grant.invited_at ? tr(' · Dijemput melalui e-mel', ' · Invited by email') : ''}</small>
        <small>{grant.verification_status === 'verified' ? tr('E-mel disahkan', 'Email verified') : grant.verification_status === 'unverified' ? tr('E-mel belum disahkan', 'Email not verified') : tr('Pengesahan e-mel tidak tersedia', 'Email verification unavailable')}</small>
        <small>{grant.user_id}</small></div>
      <div className="staff-grant-actions">
        <button className="button button--secondary" disabled={busy || !!grant.revoked_at || grant.verification_status !== 'unverified' || !grant.email} onClick={() => void resend(grant)}>{tr('Hantar semula e-mel pengesahan', 'Resend verification email')}</button>
        {!grant.revoked_at && <button className="button button--secondary" disabled={busy} onClick={() => void revoke(grant)}>{tr('Batalkan akses', 'Revoke')}</button>}
      </div>
    </div>)}</div></section></div>
}
