import {
  ArrowRight,
  Check,
  Clock3,
  FileCheck2,
  Home,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useLanguage } from '../features/language/LanguageProvider'
import { formatDate } from '../features/language/language'

export function ReportSuccessPage() {
  const { language, tr } = useLanguage()
  const location = useLocation()
  const state = location.state as {
    reference?: string
    submittedAt?: string
    isMember?: boolean
  } | null
  const reference = state?.reference ?? tr('Tidak tersedia', 'Unavailable')
  const submittedAt = state?.submittedAt
    ? formatDate(state.submittedAt, language)
    : tr('Masa penghantaran tidak tersedia', 'Submission time unavailable')

  return (
    <section className="section success-page">
      <div className="container success-page__container">
        <div className="success-mark">
          <Check size={31} />
        </div>
        <p className="eyebrow">{tr('Aduan diterima', 'Report received')}</p>
        <h1>{tr('Aduan sisa komuniti anda telah dihantar.', 'Your community waste report was submitted.')}</h1>
        <p className="success-page__lead">
          {tr('Aduan anda telah direkodkan untuk semakan. Simpan nombor rujukan di bawah untuk mengikut perkembangan aduan.',
            'Your report has been recorded for review. Keep the reference number below to identify it in future updates.')}
        </p>

        <div className="reference-panel">
          <span>{tr('Rujukan aduan', 'Report reference')}</span>
          <strong>{reference}</strong>
          <small>{tr('Dihantar', 'Submitted')} {submittedAt}</small>
        </div>

        <p>{tr('Log masuk untuk mengikuti proses pengesahan dan penyelesaian aduan.', 'Sign in to follow the report through verification and resolution.')}</p>

        <div className="next-steps">
          <div>
            <span><FileCheck2 size={19} /></span>
            <div>
              <strong>{tr('Semakan awal', 'Initial review')}</strong>
              <p>{tr('Lokasi dan bukti disemak untuk memastikan maklumat lengkap.', 'The location and evidence are checked for completeness.')}</p>
            </div>
          </div>
          <div>
            <span><Clock3 size={19} /></span>
            <div>
              <strong>{tr('Perancangan tindakan', 'Response planning')}</strong>
              <p>{tr('Pentadbir menilai aduan dan menugaskan seorang petugas.', 'Municipal administrators assess the report and assign a staff member.')}</p>
            </div>
          </div>
        </div>

        <div className="success-page__actions">
          <Link className="button button--primary" to="/">
            <Home size={17} />
            {tr('Kembali ke laman utama', 'Return home')}
          </Link>
          <Link className="button button--secondary" to="/report">
            {tr('Buat aduan lain', 'Make another report')}
            <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  )
}
