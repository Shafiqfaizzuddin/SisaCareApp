import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { applyLanguage, readLanguage, type Language } from './language'

interface LanguageContextValue {
  language: Language
  setLanguage: (language: Language) => void
  tr: (malay: string, english: string) => string
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en', setLanguage: () => {}, tr: (_malay, english) => english,
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(readLanguage)
  useEffect(() => { applyLanguage(language) }, [language])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === 'sisacare-language') setLanguage(readLanguage())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const value = useMemo(() => ({ language, setLanguage,
    tr: (malay: string, english: string) => language === 'ms' ? malay : english }), [language])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext)
}
