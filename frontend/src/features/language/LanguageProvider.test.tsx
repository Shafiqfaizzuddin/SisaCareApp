// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { LanguageProvider, useLanguage } from './LanguageProvider'
import { LanguageToggle } from '../../components/common/LanguageToggle'
import { categoryLabel, readLanguage, ruleQuestion, wasteName } from './language'

function Example() {
  const { tr } = useLanguage()
  return <><LanguageToggle /><p>{tr('Lapor sisa', 'Report waste')}</p></>
}

beforeEach(() => { window.localStorage.removeItem('sisacare-language') })

it('defaults to Malay, persists English, and updates the document language', () => {
  expect(readLanguage()).toBe('ms')
  render(<LanguageProvider><Example /></LanguageProvider>)
  expect(screen.getByText('Lapor sisa')).toBeTruthy()
  expect(document.documentElement.lang).toBe('ms')
  fireEvent.click(screen.getByRole('button', { name: 'EN' }))
  expect(screen.getByText('Report waste')).toBeTruthy()
  expect(document.documentElement.lang).toBe('en')
  expect(window.localStorage.getItem('sisacare-language')).toBe('en')
})

it('localizes display names without changing stored category identifiers', () => {
  expect(categoryLabel('Hazardous Waste', 'ms')).toBe('Sisa Perlu Pengendalian Khas')
  expect(categoryLabel('Hazardous Waste', 'en')).toBe('Hazardous Waste')
  expect(wasteName('Plastic Bottle', 'ms')).toBe('Botol Plastik')
  expect(wasteName('Unmapped waste', 'ms')).toBe('Unmapped waste')
  expect(ruleQuestion('What material is the bottle made from?', 'ms')).toBe('Apakah bahan botol ini?')
  expect(ruleQuestion('Unreviewed model question', 'ms')).toBe('Unreviewed model question')
})
