import type { ClassificationSummary } from '../../types'
import { useLanguage } from '../../features/language/LanguageProvider'

const materialMs: Record<string, string> = {
  Organic: 'Organik', Plastic: 'Plastik', Paper: 'Kertas', Glass: 'Kaca', Metal: 'Logam',
  Electronic: 'Elektronik', Hazardous: 'Perlu pengendalian khas', Other: 'Lain-lain', Unknown: 'Tidak diketahui',
}
const severityMs: Record<string, string> = {
  Low: 'Rendah', Medium: 'Sederhana', High: 'Tinggi', Unknown: 'Tidak diketahui',
}

export function ClassificationSummaryPanel({ summary, original = true }: { summary: ClassificationSummary; original?: boolean }) {
  const { language, tr } = useLanguage()
  const material = (value: string) => language === 'ms' ? materialMs[value] ?? value : value
  return <section className="classification-summary" aria-label={tr('Analisis bahan sisa', 'Waste material analysis')}>
    <h3>{original ? tr('Analisis foto asal', 'Original photo analysis') : tr('Analisis foto', 'Photo analysis')}</h3>
    <p className="field__hint">{tr('Florence-2 mencadangkan objek dan kotak sempadan. Bahagian bahan dan tahap pengendalian ialah anggaran berasaskan peraturan; pengesahan pentadbir berlaku selepas penghantaran.', 'Florence-2 supplied candidate objects and boxes. Material categories and severity are rule-based estimates from those observations. Citizen corrections are recorded separately; administrator verification occurs after submission.')}</p>
    <div className="classification-summary__highlights">
      <div><small>{tr('Kategori bahan paling kerap dikesan', 'Dominant material category')}</small><strong>{material(summary.dominant_category)}</strong>{language === 'en' && <span>{summary.dominant_reason}</span>}</div>
      <div><small>{tr('Tahap pengendalian anggaran', 'Estimated handling severity')}</small><strong>{language === 'ms' ? severityMs[summary.severity.level] : summary.severity.level}</strong>{language === 'en' && <span>{summary.severity.reason}</span>}</div>
    </div>
    <h4>{tr('Taburan kategori bahan', 'Category distribution')}</h4>
    <p className="field__hint">{tr(`${summary.denominator} pemerhatian; ${summary.background_excluded} pengesanan latar dikecualikan. Peratus ini menunjukkan bahagian pengesanan, bukan keyakinan model, jisim, isipadu atau luas imej.`, `${summary.denominator_definition} Denominator: ${summary.denominator} observations; ${summary.background_excluded} background detections excluded. These percentages are detection shares, not confidence, mass, volume, or image area.`)}</p>
    {summary.denominator === 0 ? <p>{tr('Tiada bukti pengesanan yang boleh dilaporkan untuk taburan ini.', 'No reportable detection evidence is available for a distribution.')}</p>
      : <ul className="classification-summary__distribution">{summary.distribution.map(entry => <li key={entry.category}>
        <div><strong>{material(entry.category)}</strong><span>{entry.count} / {summary.denominator} · {entry.percentage.toFixed(1)}%</span></div>
        <div className="classification-summary__track" aria-hidden="true"><span style={{ width: `${entry.percentage}%` }} /></div>
      </li>)}</ul>}
    {(summary.unknown_count > 0 || summary.uncertain_count > 0) && <p role="status" className="classification-summary__uncertainty">
      {tr(`${summary.unknown_count} pemerhatian mempunyai bahan tidak diketahui; ${summary.uncertain_count} memerlukan penilaian lanjut.`, `${summary.unknown_count} observations have Unknown material category; ${summary.uncertain_count} need further confirmation.`)}</p>}
    <details><summary>{tr('Butiran teknikal', 'Technical details')}</summary>
      <p className="field__hint" lang="en"><strong>Confidence:</strong> {summary.confidence.explanation}</p>
      <p lang="en">{summary.dominant_reason} {summary.severity.reason}</p>
    </details>
  </section>
}
