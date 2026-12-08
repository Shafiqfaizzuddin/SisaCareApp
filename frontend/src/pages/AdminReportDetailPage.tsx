import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  CircleX,
  FileImage,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ReportStatus } from '../components/reports/ReportStatus'
import { MunicipalIntakeSummary } from '../components/admin/MunicipalIntakeSummary'
import { GoogleMap } from '../components/location/GoogleMap'
import {
  assignPersistedReport,
  fetchPersistedReport,
  validatePersistedReport,
} from '../features/admin-reports/admin-reports-api'
import { listStaff, reviewTask, type StaffGrant } from '../features/collection/collection-api'
import { wasteCategoryOptions } from '../features/reporting/categories'
import { useLanguage } from '../features/language/LanguageProvider'
import { categoryLabel, formatDate, reportStatusLabel, wasteName, type Language } from '../features/language/language'
import type {
  AdminReportDetail,
  ReportStatus as ReportStatusValue,
  ReportSummary,
  WasteAnalysisReport,
} from '../types'

function finalReportContent(report: AdminReportDetail): WasteAnalysisReport {
  return {
    title: report.title,
    summary: report.summary,
    waste_identified: report.wasteIdentified,
    recommended_action: report.recommendedAction,
    environmental_concern: report.environmentalConcern,
  }
}

function reportsDiffer(
  generated: WasteAnalysisReport,
  final: WasteAnalysisReport,
): boolean {
  return (Object.keys(generated) as (keyof WasteAnalysisReport)[]).some(
    (key) => generated[key].trim() !== final[key].trim(),
  )
}

function ReportContent({ report, showTitle = true }: { report: WasteAnalysisReport; showTitle?: boolean }) {
  const { tr } = useLanguage()
  return (
    <dl className="ai-report-content">
      {showTitle && <div>
        <dt>{tr('Tajuk', 'Title')}</dt>
        <dd>{report.title}</dd>
      </div>}
      <div>
        <dt>{tr('Ringkasan', 'Summary')}</dt>
        <dd>{report.summary}</dd>
      </div>
      <div>
        <dt>{tr('Sisa dikenal pasti', 'Waste identified')}</dt>
        <dd>{report.waste_identified}</dd>
      </div>
      <div>
        <dt>{tr('Tindakan yang dicadangkan', 'Recommended action')}</dt>
        <dd>{report.recommended_action}</dd>
      </div>
      <div>
        <dt>{tr('Kesan kepada persekitaran', 'Environmental concern')}</dt>
        <dd>{report.environmental_concern}</dd>
      </div>
    </dl>
  )
}

function reportSummaryFromDetail(report: AdminReportDetail, language: Language): ReportSummary {
  return {
    id: report.id,
    reference: report.reference,
    category: report.category,
    location: report.location,
    submittedAt: formatDate(report.createdAt, language),
    status: report.status,
    confidence: null,
    description: report.summary,
    reporter: report.reporter,
    reporterRole: report.reporterRole,
    validationStatus: report.validationStatus,
  }
}

export function AdminReportDetailPage() {
  const { language, tr } = useLanguage()
  const { reportId } = useParams()
  const [persistedReport, setPersistedReport] = useState<AdminReportDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const report = persistedReport ? reportSummaryFromDetail(persistedReport, language) : undefined
  const [currentStatus, setStatus] = useState<ReportStatusValue>(
    report?.status ?? 'submitted',
  )
  const status = persistedReport?.status ?? currentStatus
  const [validationStatus, setValidationStatus] = useState(
    report?.validationStatus ?? 'pending',
  )
  const [isValidating, setIsValidating] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [staffGrants, setStaffGrants] = useState<StaffGrant[]>([])
  const [workflowReason, setWorkflowReason] = useState('')

  useEffect(() => { void listStaff().then(setStaffGrants).catch(() => undefined) }, [])

  useEffect(() => {
    if (!reportId) return
    const controller = new AbortController()
    setIsLoading(true)
    fetchPersistedReport(reportId, controller.signal)
      .then(setPersistedReport)
      .catch(() => setPersistedReport(null))
      .finally(() => setIsLoading(false))
    return () => controller.abort()
  }, [reportId])

  useEffect(() => {
    if (!persistedReport) return
    setStatus(persistedReport.status)
    setValidationStatus(persistedReport.validationStatus)
    setAssigneeId(persistedReport.activeAssigneeId ?? '')
  }, [persistedReport])

  useEffect(
    () => () => {
      if (persistedReport?.originalImage.startsWith('blob:')) {
        URL.revokeObjectURL(persistedReport.originalImage)
      }
      if (persistedReport?.annotatedImage.startsWith('blob:')) {
        URL.revokeObjectURL(persistedReport.annotatedImage)
      }
    },
    [persistedReport],
  )

  async function handleValidation(result: 'valid' | 'invalid') {
    if (!report || isValidating || validationStatus !== 'pending') return
    setValidationError('')

    setIsValidating(true)
    try {
      const saved = await validatePersistedReport(report.id, result, rejectionReason)
      setValidationStatus(saved.validationStatus)
      setStatus(saved.status)
      setPersistedReport(await fetchPersistedReport(report.id))
    } catch (error) {
      setValidationError(
        error instanceof Error
          ? error.message
          : tr('Keputusan pengesahan tidak dapat disimpan.', 'The validation decision could not be saved.'),
      )
    } finally {
      setIsValidating(false)
    }
  }

  async function handleWorkflow(action: 'assign' | 'verify' | 'rework' | 'reject') {
    if (!report || isValidating) return
    setIsValidating(true)
    setValidationError('')
    try {
      if (action === 'assign') await assignPersistedReport(report.id, assigneeId, workflowReason)
      else await reviewTask(report.id, action, workflowReason)
      setPersistedReport(await fetchPersistedReport(report.id))
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : tr('Status tidak dapat dikemas kini.', 'The status update failed.'))
    } finally {
      setIsValidating(false)
    }
  }

  if (isLoading) {
    return <p className="empty-state empty-state--page">{tr('Sedang memuatkan butiran aduan...', 'Loading report details...')}</p>
  }

  if (!report) {
    return (
      <div className="empty-state empty-state--page">
        <h1>{tr('Aduan tidak ditemui', 'Report not found')}</h1>
        <p>{tr('Aduan yang diminta tidak tersedia.', 'The requested report is not available in this workspace.')}</p>
        <Link className="button button--secondary" to="/admin">
          <ArrowLeft size={17} />
          {tr('Kembali ke papan pemuka', 'Back to dashboard')}
        </Link>
      </div>
    )
  }

  const category = wasteCategoryOptions.find(
    (option) => option.value === report.category,
  )
  const submittedReport = persistedReport
    ? finalReportContent(persistedReport)
    : null
  const wasEdited = Boolean(
    persistedReport?.generatedReport &&
      submittedReport &&
      reportsDiffer(persistedReport.generatedReport, submittedReport),
  )

  return (
    <>
      <Link className="back-link" to="/admin">
        <ArrowLeft size={16} />
        {tr('Semua aduan', 'All reports')}
      </Link>
      <header className="admin-page-heading admin-page-heading--detail">
        <div>
          <div className="admin-page-heading__meta">
            <span>{report.reference}</span>
            <ReportStatus status={status} />
          </div>
          <h1>{persistedReport?.title || tr('Aduan sisa komuniti', 'Community waste report')}</h1>
        </div>
      </header>

      <div className="report-detail-flow">
        <section className="admin-panel report-type-panel">
          <h2>{tr('Jenis sisa', 'Waste type')}</h2>
          <p>{(persistedReport?.finalCategories.length ? persistedReport.finalCategories : [category?.label ?? report.category])
            .map(value => categoryLabel(value, language)).join(', ')}</p>
        </section>

        <section className="admin-panel map-panel report-location-panel">
          <h2>{tr('Lokasi sisa', 'Waste location')}</h2>
          {persistedReport?.reportLocation ? (
            <GoogleMap location={persistedReport.reportLocation}
              ariaLabel={tr('Lokasi aduan sisa yang dihantar', 'Submitted waste report location')} />
          ) : <div className="map-unavailable">{tr('Peta lokasi tidak tersedia untuk aduan ini.', 'Location map is unavailable for this report.')}</div>}
          <div className="report-location-panel__details">
            <h3>{tr('Lokasi dilaporkan', 'Reported location')}</h3>
            <p>{report.location}</p>
            {persistedReport?.reportLocation && <dl className="report-location-details">
              <div><dt>{tr('Alamat', 'Address')}</dt><dd>{persistedReport.reportLocation.address}</dd></div>
              <div><dt>{tr('Koordinat', 'Coordinates')}</dt><dd>{persistedReport.reportLocation.latitude.toFixed(6)}, {persistedReport.reportLocation.longitude.toFixed(6)}</dd></div>
              <div><dt>{tr('Dipilih melalui', 'Selected using')}</dt><dd>{persistedReport.reportLocation.source}</dd></div>
            </dl>}
          </div>
        </section>

        {persistedReport && <MunicipalIntakeSummary report={persistedReport} />}

        <section className="admin-panel report-evidence-analysis-panel">
          <h2>{tr('Bukti yang dihantar', 'Submitted evidence')}</h2>
          <div className="report-evidence-analysis-panel__grid">
            <div className="report-evidence-analysis-panel__evidence">
              {persistedReport?.originalImage ? <figure>
                <img src={persistedReport.originalImage} alt={tr('Foto asal yang dimuat naik', 'Original uploaded waste evidence')} />
                <figcaption>{tr('Foto yang dihantar bersama aduan', 'Photo submitted with the report')}</figcaption>
              </figure> : <div className="evidence-placeholder evidence-placeholder--compact">
                <FileImage size={28} /><strong>{tr('Imej asal tidak tersedia', 'Original image unavailable')}</strong>
              </div>}
            </div>
            <div className="report-evidence-analysis-panel__analysis">
              {persistedReport?.annotatedImage && <figure className="report-analysis-panel__photo">
                <img src={persistedReport.annotatedImage} alt={tr('Pratonton bukti analisis', 'Analysis evidence preview')} />
                <figcaption>{tr('Pratonton analisis foto asal', 'Original photo analysis preview')}</figcaption>
              </figure>}
              {persistedReport?.confirmedItems.some(item => item.category === 'Hazardous Waste') &&
                <p className="review-hazard" role="status">{tr('Item yang memerlukan pengendalian khas dilaporkan. Semak panduan dan tugaskan petugas yang sesuai.',
                  'An item requiring special handling was reported. Review guidance and assign an appropriate staff member.')}</p>}
              {persistedReport?.groupedReportItems.length ? <ul className="report-analysis-panel__items">
                {persistedReport.groupedReportItems.map((group, index) => <li key={`${group.canonical_name}-${index}`}>
                  <strong>{wasteName(group.display_name, language)}</strong>
                  <span>{group.category ? categoryLabel(group.category, language) : tr('Memerlukan penilaian', 'Needs assessment')} · {group.material} · {group.detection_count} {group.detection_count === 1 ? tr('pengesanan', 'detection') : tr('pengesanan', 'detections')}</span>
                  {group.uncertainty_reason && <small>{group.uncertainty_reason}</small>}
                </li>)}
              </ul> : persistedReport?.confirmedItems.length ? <ul className="report-analysis-panel__items">
                {persistedReport.confirmedItems.map((item, index) => <li key={`${item.name}-${index}`}>
                  <strong>{wasteName(item.name, language)}</strong>
                  <span>{item.category ? categoryLabel(item.category, language) : tr('Memerlukan penilaian', 'Needs assessment')} · {item.material}</span>
                </li>)}
              </ul> : <p>{tr('Tiada item analisis tersimpan untuk aduan ini.', 'No saved analysis items are available for this report.')}</p>}
              {persistedReport?.confirmedItems.length ? <details className="report-analysis-panel__audit">
                <summary>{tr('Butiran pembetulan pelapor', 'Reporter correction details')}</summary>
                <ul>{persistedReport.confirmedItems.map((item, index) => <li key={`${item.name}-${index}`}>
                  {wasteName(item.name, language)} · {item.classification_source === 'user_confirmed'
                    ? tr('Disunting pelapor', 'Reporter edited') : tr('Dikenal pasti secara automatik', 'Automatically identified')}
                </li>)}</ul>
              </details> : null}
            </div>
          </div>
        </section>

          <section className="admin-panel validation-panel">
            <div className="validation-panel__heading">
              <span><BadgeCheck size={20} /></span>
              <div>
                <h2>{tr('Pengesahan aduan', 'Report validation')}</h2>
                <p>{tr('Sahkan bukti atau tolak aduan dengan sebab.', 'Verify the evidence, or reject the report with a reason.')}</p>
              </div>
            </div>
            {validationStatus === 'pending' ? (
              <>
                <label className="field">{tr('Sebab penolakan', 'Reason for rejection')}
                  <textarea value={rejectionReason} maxLength={2000} onChange={event => setRejectionReason(event.target.value)} placeholder={tr('Diperlukan apabila menolak aduan', 'Required when rejecting a report')} />
                </label>
                <div className="validation-actions">
                  <button
                    className="button button--primary"
                    type="button"
                    disabled={isValidating}
                    onClick={() => handleValidation('valid')}
                  >
                    <BadgeCheck size={17} />
                    {isValidating ? tr('Sedang menyimpan keputusan', 'Saving decision') : tr('Tandakan sebagai sah', 'Mark as valid')}
                  </button>
                  <button
                    className="button button--secondary"
                    type="button"
                    disabled={isValidating}
                    onClick={() => handleValidation('invalid')}
                  >
                    <CircleX size={17} />
                    {tr('Tolak', 'Reject')}
                  </button>
                </div>
                {validationError && (
                  <p className="validation-error" role="alert">
                    {validationError}
                  </p>
                )}
              </>
            ) : (
              <div
                className={`validation-result validation-result--${validationStatus}`}
              >
                {validationStatus === 'valid' ? (
                  <BadgeCheck size={20} />
                ) : (
                  <CircleX size={20} />
                )}
                <span>
                  <strong>
                    {validationStatus === 'valid'
                      ? tr('Aduan telah disahkan', 'Validated report')
                      : tr('Aduan tidak sah', 'Invalid report')}
                  </strong>
                  {validationStatus === 'valid' ? tr('Sedia untuk ditugaskan.', 'Ready for assignment.') : tr('Ditolak dengan sebab yang direkodkan.', 'Rejected with a recorded reason.')}
                </span>
              </div>
            )}
          </section>

          {validationStatus === 'valid' && status !== 'resolved' && status !== 'rejected' && <section className="admin-panel validation-panel">
            <h2>{tr('Tindakan perbandaran', 'Municipal response')}</h2>
            {(status === 'verified' || status === 'assigned' || status === 'in_progress') && <div className="field">
              <label htmlFor="assignee">{tr('Tugaskan kepada petugas atau pemandu', 'Assign to staff member or driver')}</label><select id="assignee" value={assigneeId} onChange={event => setAssigneeId(event.target.value)}>
                <option value="">{tr('Pilih akaun petugas', 'Select staff account')}</option>{staffGrants.filter(grant => !grant.revoked_at).map(grant =>
                  <option key={`${grant.user_id}:${grant.role}`} value={grant.user_id}>{grant.display_name || grant.email || grant.user_id} · {grant.role}</option>)}</select>
              <label htmlFor="assignment-reason">{tr('Sebab', 'Reason')} {status !== 'verified' ? tr('(diperlukan untuk penugasan semula)', '(required for reassignment)') : tr('(pilihan)', '(optional)')}</label>
              <textarea id="assignment-reason" value={workflowReason} maxLength={2000} onChange={event => setWorkflowReason(event.target.value)} />
              <button className="button button--primary" type="button" disabled={isValidating || !assigneeId || assigneeId === persistedReport?.activeAssigneeId || (status !== 'verified' && !workflowReason.trim())} onClick={() => void handleWorkflow('assign')}>{status === 'verified' ? tr('Tugaskan aduan', 'Assign report') : tr('Tugaskan semula', 'Reassign report')}</button></div>}
            {(status === 'assigned' || status === 'in_progress' || status === 'pending_verification') && persistedReport?.activeAssigneeId && <p>{tr('Ditugaskan kepada', 'Assigned to')} {staffGrants.find(grant => grant.user_id === persistedReport.activeAssigneeId)?.display_name || staffGrants.find(grant => grant.user_id === persistedReport.activeAssigneeId)?.email || tr('petugas', 'staff member')}.</p>}
            {status === 'pending_verification' && <div className="field"><p>{tr('Semak bukti pembersihan dan catatan pengumpulan dalam sejarah di bawah.', 'Review the cleanup proof and collection note in the history below.')}</p>
              {persistedReport?.afterPhoto && <img className="staff-proof" src={persistedReport.afterPhoto} alt={tr('Bukti pembersihan menunggu pengesahan', 'Cleanup proof awaiting verification')} />}
              <label htmlFor="review-reason">{tr('Nota pengesahan atau sebab tindakan semula', 'Verification note or rework reason')}</label>
              <textarea id="review-reason" value={workflowReason} maxLength={2000} onChange={event => setWorkflowReason(event.target.value)} />
              <div className="staff-review-actions"><button className="button button--primary" type="button" disabled={isValidating} onClick={() => void handleWorkflow('verify')}>{tr('Sahkan penyelesaian', 'Verify resolution')}</button>
                <button className="button button--secondary" type="button" disabled={isValidating || !workflowReason.trim()} onClick={() => void handleWorkflow('rework')}>{tr('Minta tindakan semula', 'Request rework')}</button>
                <button className="button button--secondary" type="button" disabled={isValidating || !workflowReason.trim()} onClick={() => void handleWorkflow('reject')}>{tr('Tolak tugasan', 'Reject task')}</button></div></div>}
            {validationError && <p role="alert">{validationError}</p>}
          </section>}
          {status === 'resolved' && <section className="admin-panel"><h2>{tr('Penyelesaian', 'Resolution')}</h2><p>{persistedReport?.resolutionDetails}</p>
            {persistedReport?.resolutionSeconds != null && <p>{tr('Tempoh dari aduan hingga penyelesaian disahkan', 'Time from report to verified resolution')}: {Math.floor(persistedReport.resolutionSeconds / 3600)}h {Math.floor((persistedReport.resolutionSeconds % 3600) / 60)}m</p>}
            {persistedReport?.afterPhoto && <img src={persistedReport.afterPhoto} alt={tr('Foto pembersihan yang disahkan', 'Verified cleanup photo')} />}
          </section>}


        <section className="admin-panel report-details-panel">
          <h2>{tr('Butiran aduan', 'Report details')}</h2>
          <dl className="report-details-meta">
            <div><dt><CalendarClock size={17} /> {tr('Dihantar', 'Submitted')}</dt><dd>{report.submittedAt}</dd></div>
            <div><dt><UserRound size={17} /> {tr('Pelapor', 'Reporter')}</dt><dd>{report.reporter} <span className="role-label">{report.reporterRole === 'user' ? tr('Pengguna komuniti', 'Community User') : tr('Tetamu lama', 'Legacy guest')}</span></dd></div>
            <div><dt><CheckCircle2 size={17} /> {tr('Status aduan', 'Report status')}</dt><dd>{reportStatusLabel(status, language)}</dd></div>
          </dl>
          <h3>{tr('Aduan akhir yang dihantar', 'Final submitted report')}</h3>
          {submittedReport ? <>
            <p className="report-details-panel__note">{wasEdited
              ? tr('Kandungan disunting oleh pelapor sebelum dihantar.', 'Content edited by the reporter before submission.')
              : tr('Pelapor menghantar kandungan ini; butiran automatik belum disahkan secara berasingan.', 'The reporter submitted this content; automatic details were not independently verified.')}</p>
            <ReportContent report={submittedReport} showTitle={false} />
          </> : <p className="report-details-panel__fallback">{report.description}</p>}
          {persistedReport?.generatedReport && <details className="report-details-panel__audit">
            <summary>{tr('Lihat draf asal yang dijana', 'View original generated draft')}</summary>
            <ReportContent report={persistedReport.generatedReport} />
          </details>}
        </section>

          <section className="admin-panel activity-panel">
            <h2>{tr('Aktiviti', 'Activity')}</h2>
            <ol>
              <li>
                <span><CheckCircle2 size={15} /></span>
                <div>
                  <strong>{tr('Aduan diterima', 'Report received')}</strong>
                  <small>{report.submittedAt}</small>
                </div>
              </li>
              {persistedReport?.statusEvents?.map((event, index) => <li key={`${event.createdAt}-${index}`}>
                <span><CheckCircle2 size={15} /></span><div><strong>{reportStatusLabel(event.newStatus, language)}</strong>
                <small>{event.createdAt}{event.actorId ? ` · Actor ${event.actorId}` : ''}{event.reason ? ` · ${event.reason}` : ''}</small></div>
              </li>)}
            </ol>
          </section>

      </div>
    </>
  )
}
