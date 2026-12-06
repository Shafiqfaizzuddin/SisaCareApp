import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { authenticatedFetch } from '../features/authentication/authenticated-fetch'
import { ReportStatus } from '../components/reports/ReportStatus'
import { useLanguage } from '../features/language/LanguageProvider'
import { categoryLabel, formatDate, reportStatusLabel } from '../features/language/language'
import type { ReportStatus as ReportStatusValue } from '../types'

interface TrackingEvent {
  new_status: string
  reason: string | null
  resolution_details: string | null
  created_at: string
}
interface TrackingReport {
  reference: string
  title: string
  location: string
  category: string
  status: ReportStatusValue
  rejection_reason: string | null
  resolution_details: string | null
  resolution_seconds: number | null
  created_at: string
  status_events: TrackingEvent[]
}

export function MemberReportDetailPage() {
  const { language, tr } = useLanguage()
  const { reportId } = useParams()
  const [report, setReport] = useState<TrackingReport | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!reportId) return
    const controller = new AbortController()
    setLoading(true)
    void authenticatedFetch(`/api/members/me/reports/${encodeURIComponent(reportId)}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error(response.status === 401 ? tr('Sesi anda telah tamat. Log masuk semula.', 'Your session has expired. Sign in again.') : tr('Penjejakan aduan tidak tersedia.', 'Report tracking is unavailable.'))
        const body: unknown = await response.json()
        if (!body || typeof body !== 'object' || !('status_events' in body) || !Array.isArray(body.status_events)) throw new Error(tr('Data penjejakan aduan tidak sah.', 'Report tracking returned invalid data.'))
        setReport(body as TrackingReport)
        setError('')
      })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : tr('Penjejakan aduan tidak tersedia.', 'Report tracking is unavailable.')) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [reportId, retry, tr])
  return <section className="section"><div className="container"><Link to="/account">{tr('Kembali ke aduan anda', 'Back to your reports')}</Link>
    {loading ? <p>{tr('Sedang memuatkan aduan...', 'Loading report...')}</p> : error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)}>{tr('Cuba lagi', 'Try again')}</button></div>
      : report && <><h1>{report.title}</h1><p>{report.reference} · {categoryLabel(report.category, language)}</p>
        <p>{report.location}</p><ReportStatus status={report.status} />
        {report.rejection_reason && <p>{tr('Sebab penolakan', 'Rejection reason')}: {report.rejection_reason}</p>}
        {report.resolution_details && <p>{tr('Penyelesaian', 'Resolution')}: {report.resolution_details}</p>}
        {report.resolution_seconds != null && <p>{tr('Tempoh hingga penyelesaian disahkan', 'Time to verified resolution')}: {Math.floor(report.resolution_seconds / 3600)}h {Math.floor((report.resolution_seconds % 3600) / 60)}m</p>}
        <h2>{tr('Sejarah status', 'Status history')}</h2><ol><li><strong>{tr('Dilaporkan', 'Reported')}</strong> · {formatDate(report.created_at, language)}</li>{report.status_events.map((event, index) => <li key={`${event.created_at}-${index}`}>
          <strong>{reportStatusLabel(event.new_status, language)}</strong> · {formatDate(event.created_at, language)}
          {event.reason && <p>{event.reason}</p>}
        </li>)}</ol></>}
  </div></section>
}
