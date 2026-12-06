import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ReportStatus } from '../components/reports/ReportStatus'
import { getMyTask, startTask, submitTask, type CollectionTask } from '../features/collection/collection-api'
import type { ReportStatus as Status } from '../types'
import { useLanguage } from '../features/language/LanguageProvider'
import { formatDate, reportStatusLabel } from '../features/language/language'

export function StaffTaskDetailPage() {
  const { language, tr } = useLanguage()
  const { reportId } = useParams()
  const [task, setTask] = useState<CollectionTask | null>(null)
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (reportId) void getMyTask(reportId).then(setTask).catch(cause => setError(cause instanceof Error ? cause.message : tr('Tugasan tidak tersedia.', 'Task unavailable.'))) }, [reportId, tr])
  async function act(kind: 'start' | 'submit') {
    if (!reportId) return
    setBusy(true); setError('')
    try {
      if (kind === 'start') await startTask(reportId)
      else { if (!photo) throw new Error(tr('Pilih foto pembersihan.', 'Choose a cleanup photo.')); await submitTask(reportId, note, photo) }
      setTask(await getMyTask(reportId))
    } catch (cause) { setError(cause instanceof Error ? cause.message : tr('Tugasan tidak dapat dikemas kini.', 'Task update failed.')) }
    finally { setBusy(false) }
  }
  return <><Link className="back-link" to="/staff">{tr('Kembali ke tugasan saya', 'Back to my tasks')}</Link>
    {error && <p role="alert">{error}</p>}
    {task && <><header className="admin-page-heading"><div><p>{task.reference}</p><h1>{task.title}</h1>
      <ReportStatus status={task.status as Status} /></div></header>
      <div className="report-detail-grid"><div className="report-detail-main"><section className="admin-panel">
        <h2>{tr('Butiran kutipan', 'Collection details')}</h2><p>{task.summary}</p><p><strong>{tr('Lokasi', 'Location')}:</strong> {task.location}</p>
        {task.original_image && <img className="staff-proof" src={task.original_image} alt={tr('Sisa dilaporkan sebelum kutipan', 'Reported waste before collection')} />}
      </section><section className="admin-panel"><h2>{tr('Kemajuan', 'Progress')}</h2>
        {task.status === 'assigned' && <button className="button button--primary" disabled={busy} onClick={() => void act('start')}>{tr('Mulakan kutipan', 'Start collection')}</button>}
        {task.status === 'in_progress' && <div className="field"><label htmlFor="cleanup-note">{tr('Nota pembersihan', 'Cleanup note')}</label>
          <textarea id="cleanup-note" maxLength={2000} value={note} onChange={event => setNote(event.target.value)} required />
          <label htmlFor="cleanup-photo">{tr('Foto pembersihan', 'Cleanup photo')}</label><input id="cleanup-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setPhoto(event.target.files?.[0] ?? null)} />
          <button className="button button--primary" disabled={busy || !note.trim() || !photo} onClick={() => void act('submit')}>{tr('Hantar untuk pengesahan', 'Submit for verification')}</button></div>}
        {task.status === 'pending_verification' && <p>{tr('Bukti pembersihan telah dihantar. Pentadbir akan menyemaknya.', 'Cleanup proof submitted. An administrator will verify it.')}</p>}
        {task.after_photo && <img className="staff-proof" src={task.after_photo} alt={tr('Bukti pembersihan', 'Cleanup proof')} />}
      </section></div><aside className="report-detail-aside"><section className="admin-panel activity-panel"><h2>{tr('Sejarah status', 'Status history')}</h2><ol>
        {task.status_events?.map((event, index) => <li key={index}><div><strong>{reportStatusLabel(event.new_status, language)}</strong>
          <small>{formatDate(event.created_at, language)} · {event.reason || tr('Tiada nota', 'No note')}</small></div></li>)}
      </ol></section></aside></div></>}
  </>
}
