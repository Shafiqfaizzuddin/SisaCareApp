import { useLanguage } from '../../features/language/LanguageProvider'

export function LanguageToggle() {
  const { language, setLanguage } = useLanguage()
  return <div className="language-toggle" role="group" aria-label={language === 'ms' ? 'Bahasa laman' : 'Site language'}>
    <button type="button" lang="ms" aria-pressed={language === 'ms'} onClick={() => setLanguage('ms')}>BM</button>
    <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
  </div>
}
