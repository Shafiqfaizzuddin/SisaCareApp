import { useEffect, useState } from 'react'
import { PageIntro } from '../components/common/PageIntro'
import { fetchLearnArticles, type LearnArticle } from '../features/education/education-api'
import { useLanguage } from '../features/language/LanguageProvider'

export function EducationPage() {
  const { language, tr } = useLanguage()
  const [articles, setArticles] = useState<LearnArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void fetchLearnArticles(controller.signal).then(setArticles)
      .catch(value => { if (!controller.signal.aborted) setError(value instanceof Error ? value.message : 'Learning content is unavailable.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [revision])

  return <section className="section education-page">
    <div className="container">
      <PageIntro eyebrow={tr('Belajar', 'Learn')} title={tr('Pengetahuan sisa pepejal dan kitar semula', 'Solid waste and recycling knowledge')}
        description={tr('Maklumat daripada pentadbir SisaCare.AI. Semak keperluan kutipan setempat sebelum melupuskan bahan.', 'Practical information shared by the SisaCare.AI administrators. Check local collection requirements before disposing of materials.')} />
      {loading && <p role="status">{tr('Memuatkan kandungan pembelajaran...', 'Loading learning content...')}</p>}
      {error && <div role="alert" className="learn-error"><p>{error}</p><button type="button" className="button button--secondary" onClick={() => { setError(''); setLoading(true); setRevision(value => value + 1) }}>{tr('Cuba lagi', 'Retry')}</button></div>}
      {!loading && !error && articles.length === 0 && <p>{tr('Belum ada artikel pembelajaran yang diterbitkan.', 'No learning articles have been published yet.')}</p>}
      {!loading && !error && <div className="learn-grid">{articles.map(article => {
        const translated = language === 'ms' && Boolean(article.title_ms && article.summary_ms && article.body_ms)
        return <article className="learn-card" key={article.id} lang={translated ? 'ms' : 'en'}>
          {article.image_url && <img src={article.image_url} alt={translated ? article.image_alt_ms || article.image_alt : article.image_alt} loading="lazy" />}
          <div className="learn-card__content">
            {language === 'ms' && !translated && <p className="field__hint" lang="ms">Versi Bahasa Inggeris; terjemahan BM belum diterbitkan.</p>}
            <h2>{translated ? article.title_ms : article.title}</h2>
            <p className="learn-card__summary">{translated ? article.summary_ms : article.summary}</p>
            <p className="learn-card__body">{translated ? article.body_ms : article.body}</p>
          </div>
        </article>
      })}</div>}
    </div>
  </section>
}
