import {
  ArrowLeft,
  BadgeCheck,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  CircleX,
  FileImage,
  MapPin,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ReportStatus } from '../components/reports/ReportStatus'
import { MunicipalIntakeSummary } from '../components/admin/MunicipalIntakeSummary'
import { ClassificationSummaryPanel } from '../components/reports/ClassificationSummaryPanel'
import { validSummary } from '../features/reporting/waste-analysis'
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
  AdminWasteDetection,
  ReportStatus as ReportStatusValue,
  ReportSummary,
  WasteAnalysisReport,
} from '../types'

interface DetectionGroup {
  className: string
  displayName: string
  wasteCategory: string
  material: string
  detections: AdminWasteDetection[]
}

function groupDetections(detections: AdminWasteDetection[]): DetectionGroup[] {
  const groups = new Map<string, DetectionGroup>()
  detections.forEach((detection) => {
    const existing = groups.get(detection.className)
    if (existing) {
      existing.detections.push(detection)
      return
    }
    groups.set(detection.className, {
      className: detection.className,
      displayName: detection.displayName,
      wasteCategory: detection.wasteCategory,
      material: detection.material,
      detections: [detection],
    })
  })
  return [...groups.values()]
}

const sourceLabels: Record<AdminWasteDetection['source'], string> = {
  yolo: 'YOLO',
  vlm: 'VLM',
  'yolo+vlm': 'YOLO + VLM',
  florence2: 'Florence-2',
}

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

function ReportContent({ report }: { report: WasteAnalysisReport }) {
  const { tr } = useLanguage()
  return (
    <dl className="ai-report-content">
      <div>
        <dt>{tr('Tajuk', 'Title')}</dt>
        <dd>{report.title}</dd>
      </div>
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
  const detectionGroups = groupDetections(persistedReport?.detections ?? [])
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
          <h1>{categoryLabel(category?.label ?? report.category, language)}</h1>
          <p>{report.location}</p>
        </div>
      </header>

      <div className="report-detail-grid">
        <div className="report-detail-main">
          {persistedReport && <MunicipalIntakeSummary report={persistedReport} />}
          <section className="admin-panel evidence-panel">
            <header className="admin-panel__heading">
              <div>
                <h2>{tr('Bukti yang dihantar', 'Submitted evidence')}</h2>
                <p>{tr('Imej yang diterima bersama aduan', 'Image received with the public report')}</p>
              </div>
              <span className="confidence">{tr('Pengesanan model memerlukan semakan manusia', 'Model detections require human review')}</span>
            </header>
            {persistedReport ? (
              <div className="evidence-comparison">
                <figure>
                  {persistedReport.originalImage ? (
                    <img
                      src={persistedReport.originalImage}
                      alt={tr('Foto asal yang dimuat naik', 'Original uploaded waste evidence')}
                    />
                  ) : (
                    <div className="evidence-placeholder evidence-placeholder--compact">
                      <FileImage size={28} />
                      <strong>{tr('Imej asal tidak tersedia', 'Original image unavailable')}</strong>
                    </div>
                  )}
                  <figcaption>{tr('Muat naik asal', 'Original upload')}</figcaption>
                </figure>
                <figure>
                  {persistedReport.annotatedImage ? (
                    <img
                      src={persistedReport.annotatedImage}
                      alt={tr('Pratonton bukti analisis', 'Analysis evidence preview')}
                    />
                  ) : (
                    <div className="evidence-placeholder evidence-placeholder--compact">
                      <FileImage size={28} />
                      <strong>{tr('Tiada imej beranotasi', 'No annotated image')}</strong>
                    </div>
                  )}
                  <figcaption>{tr('Pratonton analisis', 'Analysis preview')}</figcaption>
                </figure>
              </div>
            ) : null}
          </section>

          {(!persistedReport || !persistedReport.generatedReport) && (
            <section className="admin-panel report-description">
              <h2>{persistedReport?.title || tr('Keterangan aduan', 'Report description')}</h2>
              <p>{report.description}</p>
            </section>
          )}

          {persistedReport && persistedReport.confirmedItems.length > 0 && (
            <section className="admin-panel ai-detection-detail">
              <h2>{tr('Item dalam analisis aduan', 'Reported analysis items')}</h2>
              <p>{tr('Cadangan AI dan suntingan pelapor dipaparkan berasingan daripada pengesahan pentadbir.', 'AI suggestions and reporter edits are shown separately from administrator verification.')}</p>
              <p>{tr('Kategori utama', 'Primary category')}: {categoryLabel(persistedReport.category, language)}</p>
              {persistedReport.confirmedItems.some((item) => item.category === 'Hazardous Waste') &&
                <p className="review-hazard" role="status">{tr('Item yang memerlukan pengendalian khas dilaporkan. Semak panduan dan tugaskan petugas yang sesuai.', 'An item requiring special handling was reported. Review guidance and assign an appropriate staff member.')}</p>}
              {persistedReport.groupedReportItems.length > 0 && <ul>{persistedReport.groupedReportItems.map((group, index) => <li key={`${group.canonical_name}-${index}`}>
                {wasteName(group.display_name, language)} — {group.category ? categoryLabel(group.category, language) : tr('Memerlukan penilaian', 'Needs assessment')} ({group.material}) · {group.detection_count} {tr('pengesanan', 'detections')}
                {group.uncertainty_reason && <small> · {group.uncertainty_reason}</small>}
              </li>)}</ul>}
              <details><summary>{tr('Audit pengesanan dan pembetulan individu', 'Individual detection and correction audit')}</summary><ul>
                {persistedReport.confirmedItems.map((item, index) => <li key={`${item.name}-${index}`}>
                  {wasteName(item.name, language)} — {item.category ? categoryLabel(item.category, language) : tr('Memerlukan penilaian', 'Needs assessment')} ({item.material}) · {item.classification_source === 'user_confirmed' ? tr('Disunting pelapor', 'Reporter edited') : tr('Cadangan AI/peraturan', 'AI/rule suggestion')}
                </li>)}
              </ul></details>
            </section>
          )}

          {persistedReport && validSummary(persistedReport.aiAnalysis?.classification_summary) &&
            <section className="admin-panel"><ClassificationSummaryPanel summary={persistedReport.aiAnalysis.classification_summary} /></section>}

          {persistedReport && persistedReport.detections.length > 0 && (
            <section className="admin-panel ai-detection-detail">
              <header className="admin-panel__heading">
                <div>
                  <h2>{tr('Cadangan AI dan peraturan', 'AI and rule suggestions')}</h2>
                  {typeof persistedReport.aiAnalysis?.model_id === 'string' && (
                    <p>{tr('Inferens', 'Inference')}: {String(persistedReport.aiAnalysis.provider)} · {persistedReport.aiAnalysis.model_id}</p>
                  )}
                  <p>
                    {persistedReport.detections.length} {tr('objek dikesan', 'detected objects')}
                    {persistedReport.finalCategories.length > 0 &&
                      ` · ${persistedReport.finalCategories.map(value => categoryLabel(value, language)).join(', ')}`}
                  </p>
                </div>
                <BrainCircuit size={20} />
              </header>
              <div className="admin-detection-list">
                {detectionGroups.map((group) => (
                  <article key={group.className}>
                    <header>
                      <strong>{wasteName(group.displayName, language)}</strong>
                      <span>
                        {group.detections.every(
                          (detection) => detection.boundingBox === null,
                        )
                          ? tr('Bilangan item belum disahkan', 'Item quantity not established')
                          : `${group.detections.length} ${tr('pengesanan', 'detections')}`}
                      </span>
                    </header>
                    <dl>
                      <div>
                        <dt>{tr('Kelas', 'Class')}</dt>
                        <dd>{group.className}</dd>
                      </div>
                      <div>
                        <dt>{tr('Kategori', 'Category')}</dt>
                        <dd>{categoryLabel(group.wasteCategory, language)}</dd>
                      </div>
                      <div>
                        <dt>{tr('Bahan', 'Material')}</dt>
                        <dd>{group.material}</dd>
                      </div>
                      <div>
                        <dt>{tr('Sumber', 'Source')}</dt>
                        <dd>
                          {[...new Set(group.detections.map((item) => item.source))]
                            .map((source) => sourceLabels[source])
                            .join(', ')}
                        </dd>
                      </div>
                      <div>
                        <dt>{tr('Keyakinan model', 'Model confidence')}</dt>
                        <dd>
                          {group.detections
                            .map(
                              (detection) =>
                                detection.confidence === null
                                  ? tr('Tidak tersedia', 'Not available')
                                  : `${Math.round(detection.confidence * 100)}%`,
                            )
                            .join(', ')}
                        </dd>
                      </div>
                      <div className="detection-boxes">
                        <dt>{tr('Kotak sempadan', 'Bounding boxes')}</dt>
                        <dd>
                          {group.detections.map((detection, index) => (
                            <span key={detection.id}>
                              #{index + 1}:{' '}
                              {detection.boundingBox
                                ? `${detection.boundingBox.x1}, ${detection.boundingBox.y1} to ${detection.boundingBox.x2}, ${detection.boundingBox.y2}`
                                : tr('Tidak tersedia bagi pemerhatian VLM ini', 'Not available for this VLM observation')}
                            </span>
                          ))}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
              {Array.isArray(persistedReport.aiAnalysis?.model_detections) && <details>
                <summary>{tr('Label dan kotak asal Florence-2', 'Unchanged Florence-2 labels and boxes')}</summary><ol>
                  {persistedReport.aiAnalysis.model_detections.map((raw, index) =>
                    raw && typeof raw === 'object' && 'label' in raw && typeof raw.label === 'string'
                      ? <li key={index}>{raw.label} · {tr('Keyakinan pengesan tidak tersedia', 'Detector confidence unavailable')}</li> : null)}
                </ol></details>}
            </section>
          )}

          {submittedReport && (
            <section className="admin-panel report-description ai-report-detail ai-report-detail--final">
              <div className="report-content-heading">
                <div>
                  <h2>{tr('Aduan akhir yang dihantar', 'Final submitted report')}</h2>
                  <p>
                    {wasEdited
                      ? tr('Kandungan disunting oleh pelapor sebelum dihantar.', 'Content edited by the reporter before submission.')
                      : tr('Pelapor menghantar kandungan ini; butiran AI belum disahkan secara berasingan.', 'The reporter submitted this content; AI details were not independently verified.')}
                  </p>
                </div>
                <BadgeCheck size={20} />
              </div>
              <ReportContent report={submittedReport} />
            </section>
          )}

          {persistedReport?.generatedReport && (
            <section className="admin-panel report-description ai-report-detail">
              <div className="report-content-heading">
                <div>
                  <h2>{tr('Draf asal yang dijana AI', 'Original AI-generated draft')}</h2>
                  <p>{tr('Kandungan asal yang dijana daripada pengesanan tersimpan.', 'Original report content generated from the saved detections.')}</p>
                </div>
                <BrainCircuit size={20} />
              </div>
              <ReportContent report={persistedReport.generatedReport} />
            </section>
          )}

          <section className="admin-panel map-panel">
            {persistedReport?.reportLocation ? (
              <GoogleMap
                location={persistedReport.reportLocation}
                ariaLabel={tr('Lokasi aduan sisa yang dihantar', 'Submitted waste report location')}
              />
            ) : (
              <div className="map-unavailable">
                {tr('Maklumat lokasi tidak tersedia untuk aduan ini.', 'Location information is not available for this report.')}
              </div>
            )}
            <div>
              <h2>{tr('Lokasi dilaporkan', 'Reported location')}</h2>
              <p>{report.location}</p>
              {persistedReport?.reportLocation && (
                <dl className="report-location-details">
                  <div>
                    <dt>{tr('Alamat', 'Address')}</dt>
                    <dd>{persistedReport.reportLocation.address}</dd>
                  </div>
                  <div>
                    <dt>{tr('Koordinat', 'Coordinates')}</dt>
                    <dd>
                      {persistedReport.reportLocation.latitude.toFixed(6)},{' '}
                      {persistedReport.reportLocation.longitude.toFixed(6)}
                    </dd>
                  </div>
                  <div>
                    <dt>{tr('Dipilih melalui', 'Selected using')}</dt>
                    <dd>{persistedReport.reportLocation.source}</dd>
                  </div>
                </dl>
              )}
            </div>
          </section>
        </div>

        <aside className="report-detail-side">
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

          <section className="admin-panel detail-list">
            <h2>{tr('Butiran aduan', 'Report details')}</h2>
            <dl>
              <div>
                <dt><CalendarClock size={17} /> {tr('Dihantar', 'Submitted')}</dt>
                <dd>{report.submittedAt}</dd>
              </div>
              <div>
                <dt><UserRound size={17} /> {tr('Pelapor', 'Reporter')}</dt>
                <dd>
                  {report.reporter}
                  <span className="role-label">
                    {report.reporterRole === 'user' ? tr('Pengguna komuniti', 'Community User') : tr('Tetamu lama', 'Legacy guest')}
                  </span>
                </dd>
              </div>
              <div>
                <dt><MapPin size={17} /> {tr('Alamat', 'Address')}</dt>
                <dd>
                  {persistedReport?.reportLocation?.address ?? report.location}
                </dd>
              </div>
              <div>
                <dt><CheckCircle2 size={17} /> {tr('Status aduan', 'Report status')}</dt>
                <dd>{reportStatusLabel(status, language)}</dd>
              </div>
            </dl>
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
        </aside>
      </div>
    </>
  )
}
