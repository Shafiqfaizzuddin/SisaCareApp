import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ReportStatus } from '../components/reports/ReportStatus'
import { listMyTasks, type CollectionTask } from '../features/collection/collection-api'
import type { ReportStatus as Status } from '../types'
import { useLanguage } from '../features/language/LanguageProvider'
import { categoryLabel, formatDate } from '../features/language/language'

export function StaffDashboardPage() {
  const { language, tr } = useLanguage()
  const [tasks, setTasks] = useState<CollectionTask[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const refresh = useCallback(async () => {
    setLoading(true); setError('')
    try { setTasks(await listMyTasks()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : tr('Tugasan tidak tersedia.', 'Tasks unavailable.')) }
    finally { setLoading(false) }
  }, [tr])
  useEffect(() => { void refresh() }, [refresh])
  const assigned = tasks.filter(task => task.status === 'assigned').length
  const inProgress = tasks.filter(task => task.status === 'in_progress').length
  const awaitingVerification = tasks.filter(task => task.status === 'pending_verification').length
  return <><header className="admin-page-heading"><div><p className="eyebrow">{tr('Aliran kerja kutipan', 'Collection workflow')}</p><h1>{tr('Papan pemuka petugas', 'Staff dashboard')}</h1>
    <p>{tr('Aduan ini sedang ditugaskan kepada anda. Mulakan tindakan, muat naik bukti pembersihan dan hantar tugasan untuk pengesahan pentadbir.', 'These are the reports currently assigned to you. Start work, upload cleanup proof, and send finished tasks for administrator verification.')}</p></div>
    <button className="button button--secondary" type="button" disabled={loading} onClick={() => void refresh()}>{tr('Muat semula tugasan', 'Refresh tasks')}</button></header>
    {loading && <p>{tr('Sedang memuatkan tugasan…', 'Loading tasks…')}</p>}{error && <p role="alert">{error}</p>}
    {!loading && !error && <div className="staff-dashboard-summary" aria-label={tr('Ringkasan tugasan saya', 'My task summary')}>
      <div><strong>{tasks.length}</strong><span>{tr('Tugasan aktif', 'Active tasks')}</span></div>
      <div><strong>{assigned}</strong><span>{tr('Ditugaskan', 'Assigned')}</span></div>
      <div><strong>{inProgress}</strong><span>{tr('Dalam tindakan', 'In progress')}</span></div>
      <div><strong>{awaitingVerification}</strong><span>{tr('Menunggu pengesahan', 'Awaiting verification')}</span></div>
    </div>}
    {!loading && !error && tasks.length === 0 && <div className="empty-state">{tr('Belum ada tugasan aktif. Aduan baharu akan muncul di sini apabila pentadbir menugaskannya kepada anda.', 'No active assignments yet. New reports will appear here when an administrator assigns them to you.')}</div>}
    {!loading && !error && <div className="staff-task-grid">{tasks.map(task => <article key={task.id} className="admin-panel staff-task-card">
      <header><span>{task.reference}</span><ReportStatus status={task.status as Status} /></header>
      <h2>{task.title}</h2><p>{task.location}</p><small>{categoryLabel(task.category, language)}</small>
      <small>{tr('Ditugaskan', 'Assigned')} {formatDate(task.assigned_at ?? task.created_at, language)}</small>
      <Link className="button button--primary" to={`/staff/tasks/${task.id}`}>{tr('Lihat tugasan', 'View task')}</Link>
    </article>)}</div>}</>
}
