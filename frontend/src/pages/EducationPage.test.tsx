// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { EducationPage } from './EducationPage'
import { LanguageProvider } from '../features/language/LanguageProvider'

const mocks = vi.hoisted(() => ({ fetchLearnArticles: vi.fn() }))
vi.mock('../features/education/education-api', () => ({ fetchLearnArticles: mocks.fetchLearnArticles }))

beforeEach(() => mocks.fetchLearnArticles.mockReset())
afterEach(cleanup)

it('renders published knowledge from the API with an accessible image', async () => {
  mocks.fetchLearnArticles.mockResolvedValue([{
    id: 'a1', title: 'Sorting paper', summary: 'Check the paper condition.',
    body: 'Ask your local collection point what it accepts.',
    image_url: '/api/education/articles/a1/image', image_alt: 'Sorted paper in a collection bin',
    published: true, sort_order: 0,
  }])
  render(<EducationPage />)
  await waitFor(() => expect(screen.getByText('Sorting paper')).toBeTruthy())
  expect(screen.getByAltText('Sorted paper in a collection bin').getAttribute('src')).toBe('/api/education/articles/a1/image')
  expect(screen.getByText('Ask your local collection point what it accepts.')).toBeTruthy()
})

it('shows an honest empty state', async () => {
  mocks.fetchLearnArticles.mockResolvedValue([])
  render(<EducationPage />)
  await waitFor(() => expect(screen.getByText('No learning articles have been published yet.')).toBeTruthy())
})

it('shows translated articles in Malay and labels legacy English fallback', async () => {
  window.localStorage.removeItem('sisacare-language')
  mocks.fetchLearnArticles.mockResolvedValue([
    { id: 'translated', title: 'Sorting paper', summary: 'Paper', body: 'Check collection.',
      title_ms: 'Asingkan kertas', summary_ms: 'Kertas', body_ms: 'Semak kutipan.',
      image_url: null, image_alt: '', published: true, sort_order: 0 },
    { id: 'legacy', title: 'Older article', summary: 'Original', body: 'Original guidance.',
      image_url: null, image_alt: '', published: true, sort_order: 1 },
  ])
  render(<LanguageProvider><EducationPage /></LanguageProvider>)
  await waitFor(() => expect(screen.getByText('Asingkan kertas')).toBeTruthy())
  expect(screen.getByText('Semak kutipan.')).toBeTruthy()
  expect(screen.getByText('Older article').closest('article')?.getAttribute('lang')).toBe('en')
  expect(screen.getByText('Versi Bahasa Inggeris; terjemahan BM belum diterbitkan.')).toBeTruthy()
})
