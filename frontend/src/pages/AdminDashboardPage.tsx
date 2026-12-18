import { ArrowUpRight, CheckCircle2, Clock3, Download, Search, TriangleAlert } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { MetricCard } from '../components/admin/MetricCard'
import { EmailDeliveryPanel } from '../components/admin/EmailDeliveryPanel'
import { AdminNotificationPanel } from '../components/admin/AdminNotificationPanel'
import { AppDataTable, Column } from '../components/common/AppDataTable'
import { GoogleMap } from '../components/location/GoogleMap'
import { ReportStatus } from '../components/reports/ReportStatus'
import { downloadAnalytics, fetchAnalytics, fetchForecast, fetchObservedMap } from '../features/admin-analytics/admin-analytics-api'
import type { Analytics, AnalyticsFilters, Forecast, ObservedMap, ObservedReportPoint, ObservedSpot } from '../features/admin-analytics/admin-analytics-api'
import { fetchPersistedReports } from '../features/admin-reports/admin-reports-api'
import { wasteCategoryOptions } from '../features/reporting/categories'
import { useLanguage } from '../features/language/LanguageProvider'
import { categoryLabel, formatDate, reportStatusLabel } from '../features/language/language'
import type { ReportStatus as ReportStatusValue, ReportSummary, WasteCategory } from '../types'

const categoryLabels = Object.fromEntries(
  wasteCategoryOptions.map((category) => [category.value, category.label]),
) as Record<WasteCategory, string>
const AdminDensityMap = lazy(() => import('../components/admin/AdminDensityMap').then(module => ({ default: module.AdminDensityMap })))

type StatusFilter = 'all' | ReportStatusValue
type CategoryFilter = 'all' | WasteCategory
const EMPTY_SPOTS: ObservedSpot[] = []
const EMPTY_REPORT_POINTS: ObservedReportPoint[] = []

export function AdminDashboardPage() {
  const { language, tr } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [persistedReports, setPersistedReports] = useState<ReportSummary[]>([])
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [area, setArea] = useState('')
  const [provenance, setProvenance] = useState<AnalyticsFilters['provenance']>('production')
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [analyticsError, setAnalyticsError] = useState('')
  const [observedMap, setObservedMap] = useState<ObservedMap | null>(null)
  const [observedMapError, setObservedMapError] = useState('')
  const [observedMapLoading, setObservedMapLoading] = useState(true)
  const [mapRetry, setMapRetry] = useState(0)
  const [areaOptions, setAreaOptions] = useState<string[]>([])
  const [forecast, setForecast] = useState<Forecast | null>(null)
  const [layer, setLayer] = useState<'observed' | 'forecast'>('observed')
  const [selectedSpotKey, setSelectedSpotKey] = useState('')
  const [spotFocusRequest, setSpotFocusRequest] = useState(0)
  const [periodIndex, setPeriodIndex] = useState(0)
  const [exportError, setExportError] = useState('')

  useEffect(() => {
    if (location.hash === '#reports') {
      document.getElementById('reports')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    }
  }, [location.hash])

  const filters = useMemo<AnalyticsFilters>(() => ({ start, end,
    category: category === 'all' ? '' : category, status: status === 'all' ? '' : status,
    area, provenance }), [start, end, category, status, area, provenance])

  useEffect(() => {
    const controller = new AbortController()
    setAnalytics(null)
    fetchAnalytics(filters, controller.signal)
      .then(result => { setAnalytics(result); setAnalyticsError('')
        if (!area) setAreaOptions(result.observed_heatmap.map(cell => cell.cell_key)) })
      .catch(error => { if (!controller.signal.aborted) setAnalyticsError(error instanceof Error ? error.message : 'Analytics unavailable.') })
    return () => controller.abort()
  }, [filters, area])

  useEffect(() => {
    const controller = new AbortController()
    setObservedMap(null)
    setObservedMapError('')
    setObservedMapLoading(true)
    setSelectedSpotKey('')
    fetchObservedMap(filters, controller.signal)
      .then(result => { setObservedMap(result); setObservedMapError('') })
      .catch(error => { if (!controller.signal.aborted) setObservedMapError(error instanceof Error ? error.message : 'Observed map unavailable.') })
      .finally(() => { if (!controller.signal.aborted) setObservedMapLoading(false) })
    return () => controller.abort()
  }, [filters, mapRetry])

  useEffect(() => {
    const controller = new AbortController()
    setForecast(null)
    if (provenance === 'legacy_unknown') { setForecast(null); return () => controller.abort() }
    fetchForecast(provenance === 'demo' ? 'synthetic_demo' : 'production', controller.signal)
      .then(setForecast).catch(() => { if (!controller.signal.aborted) setForecast(null) })
    return () => controller.abort()
  }, [provenance])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    fetchPersistedReports(controller.signal)
      .then(reports => { setPersistedReports(reports); setLoadError('') })
      .catch(error => { if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Reports could not be loaded.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [refreshVersion])

  const availableReports = useMemo(() => {
    return persistedReports
  }, [persistedReports])

  const filteredReports = useMemo(() => {
    const query = search.trim().toLowerCase()

    return availableReports.filter((report) => {
      const matchesSearch =
        !query ||
        report.reference.toLowerCase().includes(query) ||
        report.location.toLowerCase().includes(query)
      const matchesStatus = status === 'all' || report.status === status
      const matchesCategory = category === 'all' || report.category === category

      return matchesSearch && matchesStatus && matchesCategory
    })
  }, [availableReports, search, status, category])

  async function exportFile(format: 'csv' | 'pdf') {
    try { await downloadAnalytics(format, filters); setExportError('') }
    catch (error) { setExportError(error instanceof Error ? error.message : 'Export unavailable.') }
  }

  const metrics = analytics?.metrics
  const forecastPeriod = forecast?.periods[periodIndex]
  const forecastPoints = useMemo(() => (forecastPeriod?.cells ?? []).map(cell => ({ latitude: cell.center_latitude,
    longitude: cell.center_longitude, weight: cell.predicted_count })), [forecastPeriod?.cells])
  const selectedSpot = observedMap?.spots.find(spot => spot.key === selectedSpotKey)
  const selectedSpotReports = observedMap?.reports.filter(report => report.spot_key === selectedSpotKey) ?? []
  const mappedReportCount = (observedMap?.spots ?? []).reduce((sum, spot) => sum + spot.report_count, 0)
  const displayCount = (value: number | null | undefined, suffix = '') => value == null ? tr('Tidak tersedia', 'Unavailable') : `${value}${suffix}`
  const trendPeak = Math.max(1, ...(analytics?.trends ?? []).slice(-30).flatMap(day => [day.reported, day.resolved]))
  const mapRows = (layer === 'observed' ? (observedMap?.spots ?? []).map(spot => ({ key: spot.key, count: spot.report_count }))
    : (forecastPeriod?.cells ?? []).map(cell => ({ key: cell.cell_key, count: cell.predicted_count })))
    .sort((a, b) => b.count - a.count)

  return (
    <>
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow">{tr('Giliran semakan perbandaran', 'Municipal review queue')}</p>
          <h1>{tr('Gambaran operasi', 'Operations overview')}</h1>
          <p>{tr('Semak aduan baharu dan pantau tindakan yang sedang berjalan.', 'Review new reports and monitor active response work.')}</p>
        </div>
        <div className="analytics-actions">
          <button className="button button--secondary" type="button" onClick={() => void exportFile('csv')}><Download size={17} /> {tr('Eksport CSV', 'Export CSV')}</button>
          <button className="button button--secondary" type="button" onClick={() => void exportFile('pdf')}><Download size={17} /> {tr('Eksport PDF', 'Export PDF')}</button>
        </div>
      </header>

      <section className="admin-panel analytics-panel" aria-label={tr('Penapis analitik', 'Analytics filters')}>
        <div className="analytics-filters">
          <label>{tr('Dari (UTC)', 'From (UTC)')}<input type="date" value={start} onChange={event => setStart(event.target.value)} /></label>
          <label>{tr('Hingga (UTC)', 'To (UTC)')}<input type="date" value={end} onChange={event => setEnd(event.target.value)} /></label>
          <label>{tr('Tapis mengikut kategori', 'Filter by category')}<select aria-label={tr('Tapis mengikut kategori', 'Filter by category')} value={category} onChange={event => setCategory(event.target.value as CategoryFilter)}>
            <option value="all">{tr('Semua kategori', 'All categories')}</option>{wasteCategoryOptions.map(option => <option key={option.value} value={option.value}>{categoryLabel(option.label, language)}</option>)}</select></label>
          <label>{tr('Tapis mengikut status', 'Filter by status')}<select aria-label={tr('Tapis mengikut status', 'Filter by status')} value={status} onChange={event => setStatus(event.target.value as StatusFilter)}>
            <option value="all">{tr('Semua status', 'All statuses')}</option>{['submitted', 'verified', 'assigned', 'processing', 'in_progress', 'pending_verification', 'resolved', 'rejected', 'completed'].map(option =>
              <option key={option} value={option}>{reportStatusLabel(option, language)}</option>)}</select></label>
          <label>{tr('Sumber data', 'Data source')}<select value={provenance} onChange={event => { setProvenance(event.target.value as AnalyticsFilters['provenance']); setArea(''); setLayer('observed') }}>
            <option value="production">{tr('Aduan sebenar yang diperhatikan', 'Observed production reports')}</option><option value="legacy_unknown">{tr('Rekod lama, sumber tidak diketahui', 'Legacy, provenance unknown')}</option><option value="demo">{tr('Aduan demonstrasi', 'Demonstration reports')}</option>
          </select></label>
          <label>{tr('Kawasan pemerhatian 1 km', 'Observed 1 km area')}<select value={area} onChange={event => { setArea(event.target.value); setSelectedSpotKey('') }}><option value="">{tr('Semua kawasan', 'All areas')}</option>
            {areaOptions.map(key => <option key={key} value={key}>{key}</option>)}</select></label>
        </div>
        <p>{tr('Penapis ini digunakan untuk analitik, peta pemerhatian dan eksport. Kategori dan status turut menapis senarai semakan di bawah.', 'These filters apply to analytics, the observed map, and exports. Category and status also filter the review list below.')}</p>
        {analytics?.generated_at && <p>{tr('Dikira', 'Calculated')} {formatDate(analytics.generated_at, language)} {tr('daripada aduan', 'from')} {analytics.filters.provenance}.</p>}
        {analyticsError && <p role="alert">{analyticsError}</p>}
        {exportError && <p role="alert">{exportError}</p>}
      </section>

      <section className="metric-grid" aria-label={tr('Metrik aduan', 'Report metrics')}>
        <MetricCard
          label={tr('Aduan dihantar', 'Submitted reports')}
          value={displayCount(metrics?.total_submitted)}
          detail={tr('Kumpulan aduan yang dipilih', 'Selected submission cohort')}
          icon={TriangleAlert}
          tone="coral"
        />
        <MetricCard
          label={tr('Kadar penyelesaian', 'Resolution rate')}
          value={displayCount(metrics?.resolution_rate_percent, '%')}
          detail={tr('Diselesaikan / dihantar', 'Currently resolved / submitted')}
          icon={Clock3}
          tone="amber"
        />
        <MetricCard
          label={tr('Aduan diselesaikan', 'Resolved reports')}
          value={displayCount(metrics?.resolved_current)}
          detail={tr('Status semasa: selesai', 'Current status is resolved')}
          icon={CheckCircle2}
          tone="green"
        />
        <MetricCard
          label={tr('Median tempoh penyelesaian', 'Median resolution')}
          value={displayCount(metrics?.median_resolution_hours, ' h')}
          detail={`${tr('Purata', 'Average')} ${displayCount(metrics?.average_resolution_hours, ' h')} · ${metrics?.verified_resolution_count ?? 0} ${tr('disahkan', 'verified')}`}
          icon={ArrowUpRight}
          tone="blue"
        />
      </section>

      <section className="analytics-grid">
        <div className="admin-panel"><h2>{tr('Pecahan aduan', 'Report breakdown')}</h2>
          <h3>{tr('Mengikut status', 'By status')}</h3><ul>{Object.entries(metrics?.by_status ?? {}).map(([name, count]) => <li key={name}>{reportStatusLabel(name, language)}: <strong>{count}</strong></li>)}</ul>
          <h3>{tr('Mengikut kategori sisa', 'By waste category')}</h3><ul>{Object.entries(metrics?.by_category ?? {}).map(([name, count]) => <li key={name}>{categoryLabel(name, language)}: <strong>{count}</strong></li>)}</ul>
          {!metrics?.total_submitted && <p>{tr('Tiada aduan yang sepadan dengan penapis ini.', 'No reports match these filters.')}</p>}
        </div>
        <div className="admin-panel"><h2>{tr('Kutipan petugas', 'Staff collection')}</h2>
          <p>{tr('Tugasan', 'Assignments')}: <strong>{metrics?.staff.task_assignments ?? 0}</strong></p>
          <p>{tr('Aktif', 'Active')}: <strong>{metrics?.staff.active_assignments ?? 0}</strong></p>
          <p>{tr('Penyelesaian disahkan dengan bukti pembersihan', 'Verified completions with cleanup proof')}: <strong>{metrics?.staff.verified_completions_with_proof ?? 0}</strong></p>
          <div className="report-table-wrap"><AppDataTable data={metrics?.staff.by_staff ?? []} className="report-table" options={{ pageLength: 5 }}>
            <Column title={tr('ID petugas', 'Staff ID')} data="staff_id">{(id: string) => <span>{id.slice(0, 8)}…</span>}</Column>
            <Column title={tr('Ditugaskan', 'Assigned')} data="assigned" />
            <Column title={tr('Aktif', 'Active')} data="active" />
            <Column title={tr('Selesai', 'Completed')} data="verified_completions" />
          </AppDataTable></div>
        </div>
      </section>

      <section className="admin-panel analytics-panel"><h2>{tr('Aduan diterima berbanding penyelesaian disahkan', 'Reported vs. verified resolved')}</h2>
        <p>{tr('Tarikh menggunakan UTC. Penyelesaian mungkin berlaku selepas tarikh akhir yang dipilih.', 'Dates use UTC. Resolutions for the selected submission cohort may occur after the selected end date.')}</p>
        <p>{tr('Hijau: dilaporkan · Jingga: diselesaikan dan disahkan · Maksimum carta', 'Green: reported · Orange: verified resolved · Chart maximum')}: {trendPeak} {tr('aduan', 'reports')}</p>
        <div className="analytics-trend" role="img" aria-label={tr('Bilangan aduan dan penyelesaian harian', 'Daily reported and verified resolved counts')}>
          {(analytics?.trends ?? []).slice(-30).map(day => <div key={day.date} className="analytics-trend__day" title={`${day.date}: ${day.reported} ${tr('dilaporkan', 'reported')}, ${day.resolved} ${tr('diselesaikan', 'resolved')}`}>
            <span style={{ height: `${day.reported ? Math.max(3, 80 * day.reported / trendPeak) : 0}px` }} /><span style={{ height: `${day.resolved ? Math.max(3, 80 * day.resolved / trendPeak) : 0}px` }} /><small>{day.date.slice(5)}</small>
          </div>)}
        </div>
        {!analytics?.trends.length && <p>{tr('Tiada data aliran untuk penapis ini.', 'No trend data for these filters.')}</p>}
      </section>

      <section className="admin-panel analytics-panel"><header className="admin-panel__heading"><div><h2>{tr('Peta kepadatan aduan sisa', 'Waste density map')}</h2>
        <p>{layer === 'observed' ? tr('Bilangan aduan yang diperhatikan', 'Observed report counts') : tr('Bilangan aduan yang diramal oleh model', 'Modeled report counts')} · {provenance === 'production' ? tr('sebenar', 'production') : provenance === 'demo' ? tr('demonstrasi', 'demonstration') : tr('rekod lama', 'legacy')}</p></div>
        <div className="analytics-actions"><button type="button" className="button button--secondary" onClick={() => { setLayer('observed'); setSelectedSpotKey('') }}>{tr('Pemerhatian', 'Observed')}</button>
          <button type="button" className="button button--secondary" disabled={provenance === 'legacy_unknown'} onClick={() => { setLayer('forecast'); setSelectedSpotKey('') }}>{tr('Ramalan', 'Forecast')}</button></div></header>
        {layer === 'forecast' && <><p>{tr('Ramalan menggunakan petak 0.05° yang lebih besar dan dilatih menggunakan semua kategori aduan. Penapis kategori, status, tarikh penghantaran dan kawasan pemerhatian 1 km tidak digunakan pada lapisan ini.', 'Forecasts use coarser 0.05° cells and are trained on all report categories; category, status, submission date and observed 1 km area filters do not apply to this layer.')}</p>
          {provenance === 'demo' && <p>{tr('Ramalan sintetik menggunakan set data demonstrasi tersendiri yang boleh dihasilkan semula; ia tidak berasal daripada aduan demonstrasi yang diperhatikan pada halaman ini.', 'The synthetic forecast uses its own reproducible demonstration dataset; it is not derived from the observed demonstration reports on this page.')}</p>}
          {forecast?.status === 'available' ? <label>{tr('Minggu ramalan', 'Forecast week')} <select value={periodIndex} onChange={event => setPeriodIndex(Number(event.target.value))}>
            {forecast.periods.map((period, index) => <option key={period.start} value={index}>{period.start.slice(0, 10)} {tr('hingga', 'to')} {period.end.slice(0, 10)}</option>)}</select></label>
            : <p role="status">{forecast?.status === 'insufficient_data' ? tr('Ramalan tidak tersedia: sejarah latihan tidak mencukupi.', 'Forecast unavailable: insufficient training history.') : forecast?.reason ?? tr('Tiada ramalan tersedia.', 'No forecast is available.')}</p>}</>}
        {layer === 'observed'
          ? <Suspense fallback={<p role="status">{tr('Memuatkan peta kepadatan...', 'Loading density map...')}</p>}>
              <AdminDensityMap spots={observedMap?.spots ?? EMPTY_SPOTS} reports={observedMap?.reports ?? EMPTY_REPORT_POINTS}
                focusKey={selectedSpotKey} focusRequest={spotFocusRequest} onReportSelect={id => navigate(`/admin/reports/${id}`)}
                ariaLabel={tr('Peta kepadatan aduan yang diperhatikan', 'Observed report density map')} />
            </Suspense>
          : <GoogleMap location={null} heatPoints={forecastPoints} heatTone={provenance === 'demo' ? 'forecastDemo' : 'forecast'}
              showHeatControls ariaLabel={tr('Peta bilangan aduan yang diramal', 'Forecast report counts map')} />}
        {layer === 'observed' ? <>
          {observedMapLoading && <p role="status">{tr('Memuatkan lokasi aduan...', 'Loading report locations...')}</p>}
          {observedMap && <p>{tr(`${mappedReportCount} aduan dalam ${observedMap.spots.length} lokasi berhampiran. Laporan berulang pada koordinat yang sama selepas pembundaran 4 tempat perpuluhan menambah keamatan peta. Warna lebih panas menunjukkan lebih banyak aduan, bukan ukuran risiko. Zum dekat untuk membuka aduan individu. ${observedMap.missing_coordinates} aduan terpilih tiada koordinat yang boleh digunakan.`, `${mappedReportCount} reports across ${observedMap.spots.length} nearby locations. Reports at the same coordinates after rounding to 4 decimal places add to map intensity. Hotter colors indicate more reports, not measured risk. Zoom in to open individual reports. ${observedMap.missing_coordinates} selected reports have no usable coordinates.`)}</p>}
          {observedMapError && <div role="alert">{observedMapError} <button type="button" onClick={() => setMapRetry(value => value + 1)}>{tr('Cuba lagi', 'Try again')}</button></div>}
          {selectedSpot && <div className="density-spot-details"><strong>{tr('Lokasi dipilih', 'Selected location')}: {selectedSpot.report_count} {tr('aduan', 'reports')}</strong>
            <ul>{selectedSpotReports.map(report => <li key={report.id}><Link to={`/admin/reports/${report.id}`}>{report.reference}</Link> · {reportStatusLabel(report.status, language)}</li>)}</ul></div>}
          {!observedMapError && observedMap && !observedMap.spots.length && <p>{tr('Tiada aduan dengan koordinat yang boleh digunakan sepadan dengan penapis ini.', 'No reports with usable coordinates match the selected filters.')}</p>}
        </> : <p>{tr('Petak ramalan berlorek 0.05° menunjukkan bilangan aduan yang diramal, bukan aduan yang diperhatikan atau isipadu fizikal sisa. Warna lebih gelap menunjukkan bilangan ramalan lebih tinggi.', 'Shaded 0.05° forecast cells show predicted report counts, not observed reports or physical waste volume. Darker cells have higher predicted counts.')}</p>}
        <div className="report-table-wrap"><AppDataTable key={layer} data={mapRows} className="report-table" options={{ pageLength: 10 }}>
          <Column title={layer === 'observed' ? tr('Lokasi berhampiran', 'Nearby location') : tr('Kawasan grid', 'Grid area')} data="key">{(key: string) => layer === 'observed'
            ? <button type="button" className="density-area-button" onClick={() => { setSelectedSpotKey(key); setSpotFocusRequest(value => value + 1) }}>{key}</button>
            : <span>{key}</span>}</Column>
          <Column title={layer === 'observed' ? tr('Aduan diperhatikan', 'Observed reports') : tr('Aduan diramal', 'Predicted reports')} data="count" />
        </AppDataTable></div>
      </section>

      <EmailDeliveryPanel />
      <AdminNotificationPanel />

      <section className="admin-panel report-list" id="reports">
        <header className="admin-panel__heading">
          <div>
            <h2>{tr('Giliran semakan', 'Review queue')}</h2>
            <p>{filteredReports.length} {tr('aduan sebenar atau lama dipaparkan. Penapis tarikh, kawasan dan sumber analitik tidak digunakan pada senarai ini.', 'production or legacy reports shown. Date, area and source analytics filters do not apply to this queue.')}</p>
          </div>
          <div className="report-filters">
            <label className="search-field">
              <Search size={17} />
              <input
                aria-label={tr('Cari aduan', 'Search reports')}
                placeholder={tr('Cari rujukan atau lokasi', 'Search reference or location')}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>
        </header>

        <p className="report-table-hint">{tr('Leret secara mendatar untuk melihat semua lajur aduan.', 'Swipe horizontally to view all report columns.')}</p>
        <div className="report-table-wrap" role="region" aria-label={tr('Jadual aduan terkini', 'Recent reports table')} tabIndex={0}>
          <AppDataTable data={filteredReports} className="report-table" options={{ searching: false, pageLength: 10 }}>
            <Column title={tr('Aduan', 'Report')} data="reference" options={{ className: 'all' }}>
              {(reference: string, _type: string, report: ReportSummary) => <span className="report-identity"><strong>{reference}</strong>
                <small>{report.reporterRole === 'user' ? tr('Pengguna komuniti', 'Community User') : tr('Tetamu lama', 'Legacy guest')}</small></span>}
            </Column>
            <Column title={tr('Kategori', 'Category')} data="category">{(value: WasteCategory) => <span>{categoryLabel(categoryLabels[value] ?? value, language)}</span>}</Column>
            <Column title={tr('Lokasi', 'Location')} data="location" options={{ className: 'report-table__location' }}>{(value: string) => <span>{value}</span>}</Column>
            <Column title={tr('Dihantar', 'Submitted')} data="submittedAt">{(value: string, _type: string, report: ReportSummary) => <span>{report.submittedAtRaw ? formatDate(report.submittedAtRaw, language) : value}</span>}</Column>
            <Column title={tr('Status', 'Status')} data="status">{(value: ReportStatusValue) => <ReportStatus status={value} />}</Column>
            <Column title={tr('Tindakan', 'Actions')} data="id" options={{ orderable: false, searchable: false, className: 'all' }}>
              {(id: string, _type: string, report: ReportSummary) => <Link className="icon-button" to={`/admin/reports/${id}`}
                aria-label={`${tr('Buka aduan', 'Open report')} ${report.reference}`} title={tr('Buka aduan', 'Open report')}><ArrowUpRight size={17} /></Link>}
            </Column>
          </AppDataTable>
          {loading && <p className="empty-state">{tr('Sedang memuatkan aduan...', 'Loading reports...')}</p>}
          {loadError && <div className="empty-state" role="alert">{loadError} <button type="button" onClick={() => setRefreshVersion(value => value + 1)}>{tr('Cuba lagi', 'Try again')}</button></div>}
          {!loading && !loadError && filteredReports.length === 0 && (
            <p className="empty-state">{tr('Tiada aduan sepadan dengan penapis semasa.', 'No reports match the current filters.')}</p>
          )}
        </div>
      </section>
    </>
  )
}
