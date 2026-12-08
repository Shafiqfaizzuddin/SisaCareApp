import { AlertCircle, AlertTriangle, Camera, Check, FileImage, Info, LoaderCircle, ScanLine, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageIntro } from '../components/common/PageIntro'
import { LocationPicker } from '../components/location/LocationPicker'
import { useRole } from '../features/authentication/useRole'
import type { ConfirmedItem } from '../features/reporting/campus-workflow'
import { categoriesForItems, groupDisplayName, groupReviewedItems, initialItem, isCap, type ReviewedItem, type ReviewDisposition } from '../features/reporting/confirmation'
import { ReportSubmissionRequestError, submitWasteReport } from '../features/reporting/report-submission'
import { generateReportDraft, type ReportDraftResult } from '../features/reporting/report-draft'
import { classifyConfirmedItem } from '../features/reporting/waste-rules'
import { analyzeWasteImage, WasteAnalysisRequestError } from '../features/reporting/waste-analysis'
import { ClassificationSummaryPanel } from '../components/reports/ClassificationSummaryPanel'
import { useLanguage } from '../features/language/LanguageProvider'
import { categoryLabel, ruleQuestion, wasteGuidance, wasteName } from '../features/language/language'
import type { CampusWasteCategory, ClassificationSummary, FlorenceAnalysisSuccess, ReportLocation, ReportWasteCategory, WasteAnalysisReport } from '../types'

const MAX_IMAGE_SIZE = 10 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const EMPTY_REPORT: WasteAnalysisReport = { title: '', summary: '', waste_identified: '', recommended_action: '', environmental_concern: '' }
const CATEGORIES: CampusWasteCategory[] = ['Recyclable Waste', 'Non-Recyclable Waste', 'Bulky Waste', 'Hazardous Waste']

function draftLocationLines(location: ReportLocation | null): [string, string] {
  if (!location) return ['Lokasi: Belum dipilih', 'Location: Not selected']
  const value = `${location.address} (${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)})`
  return [`Lokasi: ${value}`, `Location: ${value}`]
}

function updateDraftLocation(summary: string, previous: ReportLocation | null,
                             next: ReportLocation | null): string {
  if (!summary.startsWith('ADUAN SISA PEPEJAL KOMUNITI\n')) return summary
  const before = draftLocationLines(previous)
  const after = draftLocationLines(next)
  return summary.split('\n').map(line => line === before[0] ? after[0] : line === before[1] ? after[1] : line).join('\n')
}

function primaryCategory(items: ReviewedItem[]): ReportWasteCategory {
  for (const category of ['Hazardous Waste', 'Bulky Waste', 'Non-Recyclable Waste', 'Recyclable Waste'] as const) {
    if (items.some((item) => item.category === category)) return category
  }
  return 'Needs Confirmation'
}

function reportableItems(items: ReviewedItem[]): ReviewedItem[] {
  return items.filter((item) => (item.status === 'waste' || item.status === 'needs_confirmation') &&
    (!isCap(item.name) || item.componentRelation === 'detached'))
}

function reviewPayloadFor(items: ReviewedItem[], analysisId?: string) {
  const reportItems = reportableItems(items)
  return {
    analysis_id: analysisId,
    split_recycling_review_ids: [],
    confirmed_items: reportItems.map((item) => ({ review_id: item.id, name: item.name.trim(),
      category: item.category || null, material: item.material, quantity: item.quantity,
      condition_answers: item.condition_answers ?? {} })),
    reviewed_detections: items.map((item) => ({ id: item.id, source_detection_id: item.sourceDetectionId,
      disposition: isCap(item.name) && item.componentRelation !== 'detached' && item.status === 'needs_confirmation' ? 'removed' : item.status,
      corrected_label: item.name.trim(), material: item.material,
      category: item.status === 'waste' || item.status === 'needs_confirmation' ? item.category || null : null,
      quantity: item.quantity, condition_answers: item.condition_answers ?? {}, component_relation: item.componentRelation })),
  }
}

export function SubmitReportPage() {
  const navigate = useNavigate()
  const { role, user, refreshMemberData } = useRole()
  const { language, tr } = useLanguage()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [analysis, setAnalysis] = useState<FlorenceAnalysisSuccess | null>(null)
  const [analyzedFile, setAnalyzedFile] = useState<File | null>(null)
  const [analysisError, setAnalysisError] = useState('')
  const [partialSummary, setPartialSummary] = useState<ClassificationSummary | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [displayImageError, setDisplayImageError] = useState(false)
  const [showBoxes, setShowBoxes] = useState(true)
  const [manualMode, setManualMode] = useState(false)
  const [reviewedItems, setReviewedItems] = useState<ReviewedItem[]>([])
  const [ruleBusyId, setRuleBusyId] = useState<string | null>(null)
  const [ruleError, setRuleError] = useState('')
  const [reportDraft, setReportDraft] = useState<WasteAnalysisReport>(EMPTY_REPORT)
  const [userDescription, setUserDescription] = useState('')
  const [generatedDraft, setGeneratedDraft] = useState<ReportDraftResult | null>(null)
  const [draftNeedsRefresh, setDraftNeedsRefresh] = useState(false)
  const [draftError, setDraftError] = useState('')
  const [isDrafting, setIsDrafting] = useState(false)
  const [siteNotes, setSiteNotes] = useState('')
  const [selectedLocation, setSelectedLocation] = useState<ReportLocation | null>(null)
  const [draftLocation, setDraftLocation] = useState<ReportLocation | null>(null)
  const [draftNote, setDraftNote] = useState('')
  const [locationPickerOpen, setLocationPickerOpen] = useState(false)
  const [locationError, setLocationError] = useState('')
  const locationTrigger = useRef<HTMLButtonElement>(null)
  const locationSearch = useRef<HTMLDivElement>(null)
  const [submissionError, setSubmissionError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const analysisRequest = useRef<AbortController | null>(null)
  const submissionRequest = useRef<AbortController | null>(null)
  const draftRequest = useRef<AbortController | null>(null)
  const manuallyEditedReportFields = useRef<Set<keyof WasteAnalysisReport>>(new Set())
  const renderedDraftLocation = useRef<ReportLocation | null>(null)
  const canUseAi = role === 'user'
  const hasCurrentAnalysis = selectedFile !== null && analysis !== null && analyzedFile === selectedFile
  const reportItems = reportableItems(reviewedItems)
  const category = primaryCategory(reportItems)
  const applicableCategories = categoriesForItems(reportItems)
  const groupedItems = groupReviewedItems(reviewedItems)
  const reportGroups = groupReviewedItems(reportItems)

  useEffect(() => {
    if (!generatedDraft || renderedDraftLocation.current === selectedLocation) return
    const previousLocation = renderedDraftLocation.current
    setReportDraft(current => ({ ...current,
      summary: updateDraftLocation(current.summary, previousLocation, selectedLocation) }))
    renderedDraftLocation.current = selectedLocation
  }, [selectedLocation, generatedDraft])

  function openLocationPicker(clearError = true) {
    setDraftLocation(selectedLocation)
    setDraftNote(siteNotes)
    if (clearError) setLocationError('')
    setLocationPickerOpen(true)
    window.setTimeout(() => locationSearch.current?.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus(), 0)
  }

  function closeLocationPicker() {
    setLocationPickerOpen(false)
    window.setTimeout(() => locationTrigger.current?.focus(), 0)
  }

  useEffect(() => {
    if (!selectedFile) { setPreviewUrl(''); return }
    const url = URL.createObjectURL(selectedFile)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [selectedFile])

  useEffect(() => () => {
    if (analysis?.display_image?.startsWith('blob:')) URL.revokeObjectURL(analysis.display_image)
  }, [analysis])

  useEffect(() => () => { analysisRequest.current?.abort(); submissionRequest.current?.abort(); draftRequest.current?.abort() }, [])

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    if (!selectedLocation) { setLocationError('Choose and confirm the waste location before adding a photo.'); event.target.value = ''; return }
    const file = event.target.files?.[0]
    if (!file) return
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) { event.target.value = ''; setAnalysisError('Choose a JPG, PNG, or WEBP image.'); return }
    if (file.size > MAX_IMAGE_SIZE) { event.target.value = ''; setAnalysisError('Choose an image smaller than 10 MB.'); return }
    analysisRequest.current?.abort()
    analysisRequest.current = null
    setIsAnalyzing(false)
    setSelectedFile(file)
    setAnalysis(null)
    setAnalyzedFile(null)
    setDisplayImageError(false)
    setManualMode(false)
    setReviewedItems([])
    setReportDraft(EMPTY_REPORT)
    manuallyEditedReportFields.current.clear()
    setUserDescription('')
    setGeneratedDraft(null)
    renderedDraftLocation.current = null
    setDraftNeedsRefresh(false)
    setDraftError('')
    draftRequest.current?.abort()
    draftRequest.current = null
    setIsDrafting(false)
    setAnalysisError('')
    setPartialSummary(null)
    setSubmissionError('')
    void handleAnalyze(file)
  }

  async function handleAnalyze(fileOverride?: File) {
    if (!canUseAi) { navigate('/login', { state: { returnTo: '/report' } }); return }
    const file = fileOverride ?? selectedFile
    if (!file || analysisRequest.current) return
    const controller = new AbortController()
    analysisRequest.current = controller
    setIsAnalyzing(true)
    setAnalysisError('')
    // Preserve the previous result and edits until a replacement succeeds.
    try {
      const result = await analyzeWasteImage(file, controller.signal)
      if (!controller.signal.aborted) {
        setPartialSummary(null)
        const detectedItems = result.detections.map(initialItem)
        setAnalysis(result)
        setAnalyzedFile(file)
        setReviewedItems(detectedItems)
        setGeneratedDraft(null)
        setDraftNeedsRefresh(false)
        setDraftError('')
        setReportDraft(EMPTY_REPORT)
        manuallyEditedReportFields.current.clear()
        setManualMode(false)
        setDisplayImageError(false)
        const draftController = new AbortController()
        draftRequest.current = draftController
        setIsDrafting(true)
        try {
          const draft = await generateReportDraft({ ...reviewPayloadFor(detectedItems, result.analysis_id), locale: 'both',
            user_description: '', confirmed_address: selectedLocation?.address ?? '',
            confirmed_latitude: selectedLocation?.latitude, confirmed_longitude: selectedLocation?.longitude }, draftController.signal)
          if (!draft || typeof draft.title !== 'string' || typeof draft.summary !== 'string') {
            throw new Error('Automatic drafting returned an invalid result. You can still write the report.')
          }
          if (!draftController.signal.aborted) {
            setGeneratedDraft(draft)
            setReportDraft(draft)
            renderedDraftLocation.current = selectedLocation
          }
        } catch (draftFailure) {
          if (!draftController.signal.aborted) setDraftError(draftFailure instanceof Error ? draftFailure.message : 'Automatic drafting is unavailable. You can still write the report.')
        } finally {
          if (draftRequest.current === draftController) { draftRequest.current = null; setIsDrafting(false) }
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setAnalysisError(error instanceof WasteAnalysisRequestError ? error.message : 'Photo analysis failed. You can identify items manually.')
      if (!hasCurrentAnalysis) setPartialSummary(error instanceof WasteAnalysisRequestError ? error.partialSummary ?? null : null)
    } finally {
      if (analysisRequest.current === controller) { analysisRequest.current = null; setIsAnalyzing(false) }
    }
  }

  function updateItem(id: string, patch: Partial<ReviewedItem>) {
    draftRequest.current?.abort()
    if (generatedDraft) setDraftNeedsRefresh(true)
    setReviewedItems((items) => items.map((item) => item.id === id ? { ...item, ...patch,
      classificationSource: ['name', 'material', 'category', 'condition_answers', 'status', 'quantity'].some(key => key in patch)
        ? 'user_confirmed' : item.classificationSource } : item))
  }

  function addItem() {
    draftRequest.current?.abort()
    if (generatedDraft) setDraftNeedsRefresh(true)
    setReviewedItems((items) => [...items, { id: `manual-${crypto.randomUUID()}`, sourceDetectionId: null, originalLabel: null,
      name: '', material: 'Unknown', category: '', status: 'waste', componentRelation: null, condition_answers: {} }])
  }

  async function applyRules(item: ReviewedItem) {
    if (!item.name.trim() || ruleBusyId) return
    setRuleBusyId(item.id)
    setRuleError('')
    try {
      const result = await classifyConfirmedItem(item.name.trim(), item.material, item.condition_answers ?? {})
      setReviewedItems((items) => items.map((current) => current.id === item.id &&
        current.name === item.name && current.material === item.material &&
        JSON.stringify(current.condition_answers ?? {}) === JSON.stringify(item.condition_answers ?? {})
        ? { ...current, category: result.waste_category ?? result.category ?? '',
          material: result.material ?? current.material, questions: result.questions,
          handlingGuidance: result.handling_guidance, confirmationReason: result.confirmation_question ?? result.confirmation_reason,
          ruleId: result.rule_id ?? undefined, stationMaterialKey: result.station_material_key,
          classificationSource: result.classification_source }
        : current))
    } catch (error) {
      setRuleError(error instanceof Error ? error.message : 'Waste rules are unavailable.')
    } finally {
      setRuleBusyId(null)
    }
  }

  function reviewPayload() {
    return reviewPayloadFor(reviewedItems, hasCurrentAnalysis ? analysis?.analysis_id : undefined)
  }

  async function handleGenerateDraft() {
    if (draftRequest.current || isDrafting) return
    const controller = new AbortController()
    draftRequest.current = controller
    setIsDrafting(true)
    setDraftError('')
    try {
      const result = await generateReportDraft({ ...reviewPayload(), locale: 'both', user_description: userDescription,
        confirmed_address: selectedLocation?.address ?? '',
        confirmed_latitude: selectedLocation?.latitude, confirmed_longitude: selectedLocation?.longitude }, controller.signal)
      if (controller.signal.aborted) return
      setGeneratedDraft(result)
      renderedDraftLocation.current = selectedLocation
      setDraftNeedsRefresh(false)
      setReportDraft((current) => ({
        title: manuallyEditedReportFields.current.has('title') ? current.title : result.title,
        summary: manuallyEditedReportFields.current.has('summary') ? current.summary : result.summary,
        waste_identified: manuallyEditedReportFields.current.has('waste_identified') ? current.waste_identified : result.waste_identified,
        recommended_action: manuallyEditedReportFields.current.has('recommended_action') ? current.recommended_action : result.recommended_action,
        environmental_concern: manuallyEditedReportFields.current.has('environmental_concern') ? current.environmental_concern : result.environmental_concern,
      }))
    } catch (error) {
      if (!controller.signal.aborted) setDraftError(error instanceof Error ? error.message : 'Report drafting failed. You can still write and submit the report.')
    } finally {
      if (draftRequest.current === controller) { draftRequest.current = null; setIsDrafting(false) }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isAnalyzing || submissionRequest.current || isSubmitting) return
    if (!selectedFile) { setSubmissionError('Choose a waste photo before submitting.'); return }
    if (!hasCurrentAnalysis && !manualMode) { setAnalysisError('Analyze the photo or identify items manually.'); return }
    if (!selectedLocation) { openLocationPicker(false); setLocationError('Choose and confirm the waste location before submitting.'); return }
    const controller = new AbortController()
    submissionRequest.current = controller
    setIsSubmitting(true)
    setSubmissionError('')
    try {
      const result = await submitWasteReport({
        rule_version: '2.0.0',
        reporter_role: 'user', user_id: user?.id,
        ...reportDraft, category,
        draft_source: generatedDraft?.source ?? 'user', draft_model_id: generatedDraft?.model_id ?? null,
        user_edited_fields: [...manuallyEditedReportFields.current],
        ...reviewPayload(),
        location: selectedLocation.address, latitude: selectedLocation.latitude, longitude: selectedLocation.longitude,
        location_address: selectedLocation.address, location_address_source: selectedLocation.addressSource,
        location_street: selectedLocation.street ?? undefined, location_city: selectedLocation.city ?? undefined,
        location_state: selectedLocation.state ?? undefined, location_postcode: selectedLocation.postcode ?? undefined,
        location_country: selectedLocation.country ?? undefined, location_source: selectedLocation.source, site_notes: siteNotes,
      }, controller.signal, hasCurrentAnalysis ? undefined : selectedFile)
      if (controller.signal.aborted) return
      if (role === 'user') refreshMemberData()
      navigate('/report/success', { state: { reference: result.reference, submittedAt: result.submitted_at, isMember: role === 'user' } })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setSubmissionError(error instanceof ReportSubmissionRequestError ? error.message : 'The report could not be submitted. Please try again.')
    } finally {
      if (submissionRequest.current === controller) { submissionRequest.current = null; setIsSubmitting(false) }
    }
  }

  return <section className="section report-page"><div className="container">
    <PageIntro eyebrow={tr('Aduan sisa', 'Waste reporting')} title={tr('Lapor sisa', 'Report waste')} description={tr('Pilih lokasi kejadian, tambah foto, semak draf, dan hantar aduan.', 'Choose the incident location, add a photo, review the draft, and submit.')} />
    <div className="report-layout"><form className="report-form" onSubmit={handleSubmit}>
      <section className="form-section" aria-label={tr('Lokasi sisa', 'Waste location')}><div className="form-section__heading"><span>1</span><div><h2>{tr('Lokasi sisa', 'Waste location')}</h2><p>{tr('Pilih tempat sisa ditemui sebelum menambah foto.', 'Choose where the waste was found before adding a photo.')}</p></div></div>
        {!locationPickerOpen && <div className="report-location-summary" role="status">{selectedLocation && <p><strong>{selectedLocation.address}</strong>{siteNotes && <><br />{tr('Tanda tempat', 'Landmark')}: {siteNotes}</>}</p>}
          <button ref={locationTrigger} type="button" className="button button--secondary" onClick={() => openLocationPicker()}>{selectedLocation ? tr('Edit lokasi', 'Edit location') : tr('Pilih lokasi', 'Choose location')}</button></div>}
        {locationError && <p role="alert" className="field__error">{locationError}</p>}
        {locationPickerOpen && <div ref={locationSearch} className="report-location-editor"><LocationPicker value={draftLocation} confirmed={false} incidentHint showCoordinates={false} note={draftNote} onNoteChange={setDraftNote} confirmLabel={tr('Sahkan lokasi', 'Confirm location')} onCancel={closeLocationPicker} onChange={setDraftLocation} onConfirm={() => {
          if (!draftLocation) return
          setSelectedLocation(draftLocation); setSiteNotes(draftNote); setLocationError(''); setSubmissionError(''); closeLocationPicker()
        }} /></div>}
      </section>
      <section className="form-section"><div className="form-section__heading"><span>2</span><div><h2>{tr('Tambah foto', 'Add a photo')}</h2><p>{tr('Gunakan foto jelas yang menunjukkan sisa dan kawasan sekitarnya.', 'Use a clear image that shows the waste and its surroundings.')}</p></div></div>
        <label className={`upload-field${!selectedLocation ? ' upload-field--disabled' : ''}`}><input type="file" accept="image/jpeg,image/png,image/webp" disabled={isSubmitting || !selectedLocation} onChange={handleImageChange} />
          <span className="upload-field__icon">{selectedFile ? <FileImage size={25} /> : <Camera size={25} />}</span>
          <strong>{selectedFile?.name || tr('Pilih foto sisa', 'Choose a waste photo')}</strong><span>{tr('JPG, PNG atau WEBP sehingga 10 MB', 'JPG, PNG, or WEBP up to 10 MB')}</span></label>
        <label className={`button button--secondary camera-capture${!selectedLocation ? ' camera-capture--disabled' : ''}`}><Camera size={17} /> {tr('Ambil foto', 'Take a photo')}
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" aria-label={tr('Ambil foto', 'Take a photo')} disabled={isSubmitting || !selectedLocation} onChange={handleImageChange} /></label>
        {!selectedLocation && <p className="field__hint">{tr('Sahkan lokasi di atas untuk membuka muat naik foto.', 'Confirm the location above to enable photo upload.')}</p>}
        {previewUrl && <figure className="upload-preview"><img src={previewUrl} alt={tr('Foto sisa yang dipilih', 'Selected waste')} /><figcaption><FileImage size={16} /> {selectedFile?.name}</figcaption></figure>}
      </section>
      <section className="form-section"><div className="form-section__heading"><span>3</span><div><h2>{tr('Analisis foto', 'Photo analysis')}</h2><p>{tr('Item dan kategori dicadangkan secara automatik.', 'Identified items and categories are suggested automatically.')}</p></div></div>
        <div className="analysis-controls">{analysisError && <button className="button button--primary" type="button" disabled={!selectedFile || isAnalyzing || isSubmitting} onClick={() => void handleAnalyze()}><ScanLine size={18} />{tr('Cuba analisis lagi', 'Retry analysis')}</button>}
          {hasCurrentAnalysis && <span className="analysis-complete"><Check size={17} /> {tr('Analisis selesai', 'Analysis complete')}</span>}
        </div>
        {isAnalyzing && <div className="analysis-processing" role="status"><LoaderCircle className="spin" size={20} /> {tr('Mengesan objek secara setempat. Sila tunggu sebentar.', 'Detecting objects locally. This may take a moment.')}</div>}
        {analysisError && <div className="analysis-error" role="alert"><AlertCircle size={19} /><div><strong>{tr('Analisis tidak dapat diselesaikan', 'Analysis could not be completed')}</strong><p>{analysisError}</p><p>{tr('Foto dan maklumat anda masih disimpan. Cuba lagi apabila perkhidmatan AI tersedia.', 'Your photo and entered details are still here. Retry analysis when local inference is ready.')}</p></div></div>}
        {partialSummary && !hasCurrentAnalysis && <ClassificationSummaryPanel summary={partialSummary} />}
        {selectedFile && !hasCurrentAnalysis && <button type="button" className="button button--secondary" onClick={() => canUseAi ? setManualMode(true) : navigate('/login', { state: { returnTo: '/report' } })}>{canUseAi ? tr('Tulis aduan secara manual', 'Write a manual report instead') : tr('Log masuk untuk membuat aduan', 'Sign in to report waste')}</button>}
        {hasCurrentAnalysis && analysis && <div className="analysis-results" aria-live="polite"><div className="analysis-results__grid">
          <figure className="florence-photo"><div className="florence-photo__frame">
            <img src={analysis.display_image && !displayImageError ? analysis.display_image : previewUrl} alt={tr('Foto sisa yang dimuat naik', 'Uploaded waste photo')} onError={() => setDisplayImageError(true)} />
            {analysis.display_image && !displayImageError && showBoxes && <svg viewBox={`0 0 ${analysis.image_width} ${analysis.image_height}`} preserveAspectRatio="none" aria-label={tr('Garis luar objek dikesan', 'Detected object outlines')}>
              {analysis.detections.map(({ id, bounding_box: box }) => <rect key={id} x={box.x1} y={box.y1} width={box.x2 - box.x1} height={box.y2 - box.y1} className={`florence-photo__box florence-photo__box--${reviewedItems.find((item) => item.sourceDetectionId === id)?.status ?? 'needs_confirmation'}`} />)}
            </svg>}
          </div><figcaption>{tr('Foto dan garis luar objek pilihan', 'Uploaded photo and optional object outlines')}</figcaption>
            {analysis.display_image && !displayImageError && <label><input type="checkbox" checked={showBoxes} onChange={(event) => setShowBoxes(event.target.checked)} /> {tr('Tunjuk garis luar objek', 'Show object outlines')}</label>}
            {(!analysis.display_image || displayImageError) && <p>{tr('Pratonton sejajar tidak tersedia; garis luar disembunyikan.', 'Aligned preview unavailable; outlines are hidden.')}</p>}
            <details className="analysis-technical"><summary>{tr('Butiran teknikal', 'Technical details')}</summary><p>{tr('Model', 'Model')}: {analysis.model_id}</p><p>{tr('Masa inferens', 'Inference')}: {analysis.processing_time_ms} ms</p><p>{tr('Pengesanan mentah', 'Raw detections')}: {analysis.detections.length}</p></details>
          </figure>
          <div className="detection-panel"><h3>{tr('Ringkasan analisis', 'Analysis summary')}</h3><p>{tr('Maklumat AI mungkin mengandungi kesilapan. Anda boleh mengeditnya sebelum menghantar.', 'AI-generated details may contain errors. You can edit them before submitting.')}</p>
            {analysis.classification_summary && <ClassificationSummaryPanel summary={analysis.classification_summary} />}
            <div className="waste-group-list">{reportGroups.map((group) => <div className="waste-group-card" key={group[0].id}>
              <div className="waste-group-card__heading"><strong>{wasteName(groupDisplayName(group), language)}</strong><span>{group.some((item) => item.sourceDetectionId) ? `${group.filter((item) => item.sourceDetectionId).length} ${tr('pengesanan', 'detections')}` : tr('Ditambah oleh anda', 'Added by you')}</span></div>
              <p>{group[0].material === 'Unknown' ? tr('Bahan tidak jelas', 'Material unclear') : group[0].material} · {group[0].category ? categoryLabel(group[0].category, language) : tr('Perlu penilaian', 'Needs assessment')}</p>
              <p className="field__hint">{group[0].sourceDetectionId ? `${tr('Label Florence', 'Florence label')} · ${group[0].classificationSource === 'vision' ? tr('cadangan visual setempat', 'local visual suggestion') : group[0].classificationSource === 'user_confirmed' ? tr('pembetulan pelapor', 'citizen correction') : tr('cadangan peraturan sisa', 'waste rule suggestion')}` : tr('Item ditambah pelapor', 'Citizen-added item')} · {tr('Menunggu pengesahan pentadbir', 'Administrator verification pending')}</p>
              {group[0].confirmationReason && <p className="field__hint">{group[0].category ? tr('Nota AI: ', 'AI note: ') : ''}{ruleQuestion(group[0].confirmationReason, language)}</p>}
            </div>)}</div>
            {analysis.detections.length === 0 && <p>{tr('Tiada objek dikesan. Cuba foto lain, tambah butiran, atau hantar untuk penilaian pentadbir.', 'No objects were detected. Try another photo, add details, or submit for admin assessment.')}</p>}
            {analysis.warnings.map((warning, index) => <p key={index}>{warning}</p>)}
          </div></div></div>}
        {(hasCurrentAnalysis || manualMode) && <details className="analysis-results"><summary>{tr('Edit analisis / Tambah butiran', 'Edit analysis / Add details')}</summary><div className="confirmed-items"><h3>{tr('Pembetulan pilihan', 'Optional corrections')}</h3>
          {groupedItems.map((group, groupIndex) => <section className="review-group" key={`${group[0].id}-${groupIndex}`}>
            <h4>{wasteName(group[0].name.trim(), language) || tr('Sisa belum dikenal pasti', 'Unidentified waste')} <small>({group.length} {tr('kemungkinan pengesanan', 'possible detections')})</small></h4>
            {group.length > 1 && <p>{tr('Beberapa kemungkinan objek ditunjukkan. Bilangan ini sementara kecuali anda mengisi kuantiti.', 'Multiple possible occurrences are shown. Counts are provisional unless you enter a quantity.')}</p>}
            {group.map((item) => {
              const index = reviewedItems.findIndex((candidate) => candidate.id === item.id)
              return <div className="confirmed-item" key={item.id}>
                <p><strong>{item.sourceDetectionId ? `${tr('Pengesanan', 'Detection')} ${index + 1}` : tr('Item tambahan', 'Added item')}</strong>{item.originalLabel && ` · ${tr('Label model', 'Model label')}: ${item.originalLabel}`}</p>
                <div className="field"><label htmlFor={`item-name-${index}`}>{tr('Betulkan label item', 'Correct item label')}</label><input id={`item-name-${index}`} value={item.name} maxLength={150} onChange={(event) => updateItem(item.id, { name: event.target.value, material: 'Unknown', category: '', questions: [], condition_answers: {}, handlingGuidance: '', confirmationReason: null, ruleId: undefined, stationMaterialKey: null, componentRelation: isCap(event.target.value) ? 'unclear' : null })} onBlur={() => { const latest = reviewedItems.find((current) => current.id === item.id); if (latest?.name.trim()) void applyRules(latest) }} /></div>
                <p><strong>{tr('Item dikenal pasti', 'Identified item')}:</strong> {wasteName(item.name, language) || tr('Perlu dikenal pasti', 'Needs identification')} · <strong>{tr('Bahan', 'Material')}:</strong> {item.material || tr('Tidak diketahui', 'Unknown')} · <strong>{tr('Kategori', 'Category')}:</strong> {item.category ? categoryLabel(item.category, language) : tr('Perlu penilaian', 'Needs Confirmation')}</p>
                {item.status === 'waste' && item.handlingGuidance && <p><strong>{tr('Panduan pengendalian', 'Reviewed handling')}:</strong> {wasteGuidance(item.handlingGuidance, language)}</p>}
                {item.confirmationReason && <p className="field__hint">{ruleQuestion(item.confirmationReason, language)}</p>}
                {item.status === 'waste' && <button type="button" className="button button--secondary" disabled={ruleBusyId !== null || !item.name.trim()} onClick={() => void applyRules(item)}>{ruleBusyId === item.id ? tr('Menyemak peraturan…', 'Checking rules…') : tr('Guna peraturan sisa', 'Apply waste rules')}</button>}
                <div className="field"><label htmlFor={`item-status-${index}`}>{tr('Sertakan dalam aduan', 'Include in report')}</label><select id={`item-status-${index}`} value={item.status} onChange={(event) => updateItem(item.id, { status: event.target.value as ReviewDisposition })}>
                  <option value="needs_confirmation">{tr('Perlu penilaian', 'Needs confirmation')}</option><option value="waste">{tr('Item sisa', 'Waste item')}</option>
                  {item.sourceDetectionId && <><option value="background">{tr('Latar belakang / bukan sisa', 'Background / not waste')}</option><option value="removed">{tr('Buang item yang salah', 'Remove incorrect item')}</option></>}
                  {isCap(item.name) && <option value="attached_component">{tr('Penutup terpasang pada botol', 'Attached cap (part of bottle)')}</option>}</select></div>
                {isCap(item.name) && item.status !== 'background' && item.status !== 'removed' && <div className="field"><label htmlFor={`item-relation-${index}`}>{tr('Kedudukan penutup botol', 'Bottle cap relationship')}</label><select id={`item-relation-${index}`} value={item.componentRelation ?? 'unclear'} onChange={(event) => {
                  const relation = event.target.value as 'attached' | 'detached' | 'unclear'
                  updateItem(item.id, { componentRelation: relation, status: relation === 'attached' ? 'attached_component' : relation === 'detached' ? 'waste' : 'needs_confirmation' })
                }}><option value="unclear">{tr('Tidak jelas — semak', 'Unclear — review')}</option><option value="attached">{tr('Terpasang pada botol (jangan kira berasingan)', 'Attached to bottle (do not count separately)')}</option><option value="detached">{tr('Terpisah (item berasingan)', 'Detached (separate item)')}</option></select></div>}
                {item.status === 'waste' && <><div className="field"><label htmlFor={`item-${index}-material`}>{tr('Bahan (pembetulan pilihan)', 'Material (optional correction)')}</label><input id={`item-${index}-material`} value={item.material === 'Unknown' ? '' : item.material} placeholder={tr('Tidak diketahui', 'Unknown')} maxLength={150} onChange={(event) => updateItem(item.id, { material: event.target.value || 'Unknown', category: '', handlingGuidance: '', confirmationReason: null, ruleId: undefined, stationMaterialKey: null })} onBlur={() => { const latest = reviewedItems.find((current) => current.id === item.id); if (latest?.name.trim()) void applyRules(latest) }} /></div>
                  <div className="field"><label htmlFor={`item-${index}-quantity`}>{tr('Kuantiti (pilihan, hanya jika dikira)', 'Quantity (optional, only if counted)')}</label><input id={`item-${index}-quantity`} type="number" min="1" max="1000" value={item.quantity ?? ''} onChange={(event) => updateItem(item.id, { quantity: event.target.value ? Number(event.target.value) : undefined })} /></div>
                  <div className="field"><label htmlFor={`item-category-${index}`}>{tr('Kategori (pembetulan pilihan)', 'Category (optional correction)')}</label><select id={`item-category-${index}`} value={item.category} onChange={(event) => updateItem(item.id, { category: event.target.value as ConfirmedItem['category'], handlingGuidance: '', ruleId: undefined, stationMaterialKey: null })}>
                    <option value="">{tr('Pilih kategori', 'Select category')}</option>{CATEGORIES.map((value) => <option key={value} value={value}>{categoryLabel(value, language)}</option>)}</select></div>
                  {item.questions?.filter((question) => question.key !== 'material' && question.key !== 'packaging_type').map((question) => <div className="field" key={question.key}><label htmlFor={`item-${index}-${question.key}`}>{ruleQuestion(question.prompt, language)}</label><select id={`item-${index}-${question.key}`} value={item.condition_answers?.[question.key] === undefined ? '' : String(item.condition_answers[question.key])} onChange={(event) => { const updated = { ...item, condition_answers: { ...item.condition_answers, [question.key]: event.target.value === 'true' } }; updateItem(item.id, { condition_answers: updated.condition_answers, category: '', handlingGuidance: '', confirmationReason: null, ruleId: undefined, stationMaterialKey: null }); void applyRules(updated) }}>
                    <option value="">{tr('Pilih jawapan', 'Select answer')}</option><option value="true">{tr('Ya', 'Yes')}</option><option value="false">{tr('Tidak', 'No')}</option></select></div>)}
                  {item.category === 'Hazardous Waste' && <p className="review-hazard" role="status">{tr('Sisa ini memerlukan pengendalian khas. Ikut panduan yang disemak; jangan gunakan stesen kitar semula biasa.', 'Hazardous waste — handle according to the reviewed guidance. Do not use an ordinary recycling station.')}</p>}</>}
                {!item.sourceDetectionId && <button type="button" className="button button--secondary" onClick={() => { setReviewedItems((items) => items.filter((candidate) => candidate.id !== item.id)); if (generatedDraft) setDraftNeedsRefresh(true) }}>{tr('Buang item tambahan', 'Remove added item')}</button>}
              </div>
            })}
          </section>)}
          {ruleError && <p role="alert">{ruleError}</p>}
          <button type="button" className="button button--secondary" onClick={addItem}>{tr('Tambah item sisa yang terlepas', 'Add missed waste item')}</button>
        </div>
      </details>}
      </section>
      {(hasCurrentAnalysis || manualMode) && <section className="form-section"><div className="form-section__heading"><span>4</span><div><h2>{tr('Draf aduan', 'Report draft')}</h2><p>{tr('Draf setempat disediakan selepas analisis. Semak dan edit sebelum menghantar.', 'A local draft is prepared after analysis. Review and edit it before submitting.')}</p></div></div>
        <section className="ai-report"><div className="ai-report__heading"><div><span>{tr('Butiran aduan', 'Report details')}</span><h3>{tr('Draf dan semak aduan anda', 'Draft and review your report')}</h3></div></div><div className="ai-report__editor">
          <div className="field"><label htmlFor="report-title">{tr('Tajuk ringkas aduan', 'Short report title')}</label><input id="report-title" value={reportDraft.title} maxLength={180} required onChange={(event) => { manuallyEditedReportFields.current.add('title'); setReportDraft((current) => ({ ...current, title: event.target.value })) }} /><p className="field__hint">{tr('Tajuk ini digunakan dalam senarai aduan. Teks penuh dwibahasa boleh diedit di bawah.', 'This title appears in report lists. You can edit the full bilingual text below.')}</p></div>
          <div className="field"><label htmlFor="report-summary">{tr('Aduan dwibahasa — BM diikuti EN', 'Bilingual report — BM followed by EN')}</label><textarea id="report-summary" value={reportDraft.summary} maxLength={12000} rows={16} required onChange={(event) => { manuallyEditedReportFields.current.add('summary'); setReportDraft((current) => ({ ...current, summary: event.target.value })) }} /></div>
          <div className="draft-actions"><button type="button" className="button button--secondary" disabled={isDrafting} onClick={handleGenerateDraft}>{isDrafting ? tr('Menyediakan draf…', 'Drafting report…') : generatedDraft ? tr('Jana semula draf', 'Regenerate report draft') : tr('Jana draf', 'Generate report draft')}</button>
            {generatedDraft && <small>{generatedDraft.source === 'ollama' ? tr('Cadangan AI setempat', 'Suggested by local AI') : tr('Templat berasaskan fakta', 'Factual template')} · {tr('Boleh diedit', 'Editable')}</small>}</div>
          {draftError && <p role="alert">{draftError} {tr('Edit anda masih disimpan.', 'Your edits remain available.')}</p>}
          {generatedDraft && draftNeedsRefresh && <p role="status">{tr('Analisis atau bahasa telah berubah. Jana semula untuk cadangan terkini; edit anda tidak akan ditimpa.', 'Analysis or language changed. Regenerate for updated suggestions; your edits will remain.')}</p>}
          {generatedDraft && (manuallyEditedReportFields.current.has('title') || manuallyEditedReportFields.current.has('summary')) &&
            <details className="draft-optional"><summary>{tr('Lihat cadangan yang dijana', 'View generated suggestion')}</summary><div className="generated-suggestion">
              <p><strong>{tr('Tajuk', 'Title')}:</strong> {generatedDraft.title}</p><p><strong>{tr('Keterangan', 'Description')}:</strong> {generatedDraft.summary}</p>
              {manuallyEditedReportFields.current.has('title') && <button type="button" className="button button--secondary" onClick={() => { manuallyEditedReportFields.current.delete('title'); setReportDraft((current) => ({ ...current, title: generatedDraft.title })) }}>{tr('Guna tajuk cadangan', 'Use suggested title')}</button>}
              {manuallyEditedReportFields.current.has('summary') && <button type="button" className="button button--secondary" onClick={() => { manuallyEditedReportFields.current.delete('summary'); setReportDraft((current) => ({ ...current, summary: generatedDraft.summary })) }}>{tr('Guna keterangan cadangan', 'Use suggested description')}</button>}
            </div></details>}
          <div className="draft-waste-summary"><strong>{tr('Ringkasan sisa', 'Waste summary')}</strong><p>{reportGroups.map(group => wasteName(groupDisplayName(group), language)).join(', ') || tr('Sisa belum dikenal pasti', 'Unidentified waste')} · {applicableCategories.map(value => categoryLabel(value, language)).join(', ') || tr('Pengelasan memerlukan penilaian', 'Classification needs assessment')}</p></div>
          <details className="draft-optional"><summary>{tr('Nota tambahan (pilihan)', 'Additional notes (optional)')}</summary><div className="field"><label htmlFor="report-user-description">{tr('Nota anda', 'Your notes')}</label><textarea id="report-user-description" value={userDescription} maxLength={1000} rows={3} onChange={(event) => { setUserDescription(event.target.value); if (generatedDraft) setDraftNeedsRefresh(true) }} /><p className="field__hint">{tr('Nota boleh dimasukkan apabila anda menjana semula draf.', 'Notes can be included if you regenerate the draft.')}</p></div></details>
          <details className="draft-optional"><summary>{tr('Butiran aduan tambahan', 'Additional report details')}</summary><div className="draft-optional__fields">
            {([['waste_identified', tr('Sisa dikenal pasti', 'Waste identified'), 2000], ['recommended_action', tr('Tindakan dicadangkan', 'Recommended action'), 2000], ['environmental_concern', tr('Kebimbangan alam sekitar', 'Environmental concern'), 2000]] as const).map(([key, label, maxLength]) => <div className="field" key={key}><label htmlFor={`report-${key}`}>{label}</label><textarea id={`report-${key}`} value={reportDraft[key]} maxLength={maxLength} rows={3} required onChange={(event) => { manuallyEditedReportFields.current.add(key); setReportDraft((current) => ({ ...current, [key]: event.target.value })) }} /></div>)}
          </div></details>
        </div></section></section>}
      {(hasCurrentAnalysis || manualMode) && selectedLocation && <section className="form-section"><div className="form-section__heading"><span>5</span><div><h2>{tr('Semakan akhir', 'Final review')}</h2><p>{tr('Semak aduan sebelum dihantar.', 'Review the incident before submission.')}</p></div></div>
        <p>{tr('Status semakan utama', 'Primary review status')}: <strong>{category === 'Needs Confirmation' ? tr('Kategori sisa belum ditetapkan', 'No waste category established') : categoryLabel(category, language)}</strong>. {tr('Kategori dikenal pasti', 'Identified categories')}: {applicableCategories.map(value => categoryLabel(value, language)).join(', ') || tr('Belum ada kategori', 'No category established yet')}.</p>
        {applicableCategories.includes('Hazardous Waste') && <p className="review-hazard" role="status">{tr('Item yang memerlukan pengendalian khas dikesan. Kekalkan jarak selamat dan rujuk panduan yang disemak.', 'Hazardous item present. Keep a safe distance and follow the reviewed handling guidance.')}</p>}
      </section>}
      <div className="form-actions">{submissionError && <div className="analysis-error form-actions__error" role="alert"><AlertCircle size={19} /><div><strong>{tr('Aduan belum dihantar', 'Report not submitted')}</strong><p>{submissionError}</p></div></div>}
        <p><ShieldCheck size={17} /> {tr('Aduan anda hanya dikongsi dengan petugas yang diberi kuasa.', 'Your report is shared only with authorised response staff.')}</p>
        <button className="button button--primary" type="submit" disabled={isAnalyzing || isSubmitting || !selectedFile || (!hasCurrentAnalysis && !manualMode) || !selectedLocation}>
          {isSubmitting ? tr('Menghantar aduan', 'Submitting report') : tr('Hantar aduan', 'Submit report')} {isSubmitting ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}</button></div>
    </form><aside className="report-guidance"><div className="guidance-block guidance-block--warning"><AlertTriangle size={21} /><div><h2>{tr('Kekalkan jarak selamat', 'Stay at a safe distance')}</h2><p>{tr('Jangan sentuh bahan kimia, objek tajam, asap atau bekas yang tidak diketahui. Hubungi perkhidmatan kecemasan jika terdapat bahaya segera.', 'Do not touch chemicals, sharp objects, smoke, or unknown containers. Contact emergency services for immediate danger.')}</p></div></div>
      <div className="guidance-block"><Info size={21} /><div><h2>{tr('Foto yang berguna menunjukkan', 'A useful photo includes')}</h2><ul><li>{tr('Keseluruhan timbunan sisa', 'The full waste pile')}</li><li>{tr('Tanda tempat atau jalan berdekatan', 'A nearby landmark or road')}</li><li>{tr('Halangan akses, jika ada', 'Any access obstruction')}</li></ul></div></div>
    </aside></div></div></section>
}
