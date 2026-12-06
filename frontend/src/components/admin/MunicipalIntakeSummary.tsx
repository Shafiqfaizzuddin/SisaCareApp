import type { AdminReportDetail } from '../../types'
import { municipalIntake } from '../../features/admin-reports/municipal-intake'
import { useLanguage } from '../../features/language/LanguageProvider'

export function MunicipalIntakeSummary({ report }: { report: AdminReportDetail }) {
  const { language, tr } = useLanguage()
  const intake = municipalIntake(report, language)
  return <section className="admin-panel municipal-intake" aria-labelledby="municipal-intake-title">
    <h2 id="municipal-intake-title">{tr('Ringkasan Aduan Sisa Komuniti', 'Community Waste Report Summary')}</h2>
    <p>{tr('Ringkasan ini menggunakan maklumat aduan yang disimpan. Kategori AI ialah cadangan; keputusan semakan pentadbir direkodkan secara berasingan.',
      'This summary uses saved report information. AI categories are suggestions; administrator review decisions are recorded separately.')}</p>
    <dl className="report-location-details">
      <div><dt>{tr('Tarikh dan masa aduan', 'Reported date and time')}</dt><dd>{intake.submittedAt}</dd></div>
      <div><dt>{tr('Lokasi dilaporkan', 'Reported location')}</dt><dd>{intake.location}</dd></div>
      {intake.state && <div><dt>{tr('Negeri daripada geokod', 'Geocoded state')}</dt><dd>{intake.state}</dd></div>}
      {intake.coordinates && <div><dt>{tr('Koordinat', 'Coordinates')}</dt><dd>{intake.coordinates}</dd></div>}
      <div><dt>{tr('Jenis sisa yang dilaporkan', 'Reported waste types')}</dt><dd>{intake.waste.length ? intake.waste.join(', ') : tr('Belum dikenal pasti', 'Not identified')}</dd></div>
      <div><dt>{tr('Kategori dicadangkan', 'Suggested categories')}</dt><dd>{intake.categories.length ? intake.categories.join(', ') : tr('Memerlukan penilaian', 'Needs assessment')}</dd></div>
      {intake.uncertainty && <div><dt>{tr('Ketidakpastian', 'Uncertainty')}</dt><dd>{tr('Satu atau lebih item memerlukan penilaian petugas.', 'One or more items need staff assessment.')}</dd></div>}
      <div><dt>{tr('Agensi sasaran', 'Target authority')}</dt><dd>{tr('Penghalaan agensi belum dikonfigurasi', 'Authority routing is not configured')}</dd></div>
    </dl>
  </section>
}
