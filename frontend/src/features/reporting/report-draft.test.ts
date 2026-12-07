import { beforeEach, expect, it, vi } from 'vitest'

const { authenticatedFetch } = vi.hoisted(() => ({ authenticatedFetch: vi.fn() }))
vi.mock('../authentication/authenticated-fetch', () => ({ authenticatedFetch }))

import { generateReportDraft } from './report-draft'

const request = {
  analysis_id: undefined,
  confirmed_items: [],
  reviewed_detections: [],
  split_recycling_review_ids: [],
  locale: 'both' as const,
  user_description: '',
  confirmed_address: '',
}

beforeEach(() => authenticatedFetch.mockReset())

it('rejects an older backend response that silently ignores the bilingual locale', async () => {
  authenticatedFetch.mockResolvedValue({ ok: true, json: async () => ({
    title: 'Plastic Bags and Film Waste',
    summary: 'AI analysis identified possible Plastic Bags / Film in the uploaded photo.',
    source: 'template', model_id: '',
  }) })
  await expect(generateReportDraft(request)).rejects.toThrow(/older single-language draft/)
  expect(JSON.parse(authenticatedFetch.mock.calls[0][1].body).locale).toBe('both')
})

it('accepts the versioned Malay-first and English-second response', async () => {
  const summary = 'ADUAN SISA PEPEJAL KOMUNITI\nButiran Cadangan AI: Beg Plastik.\n\n' +
    'COMMUNITY SOLID WASTE REPORT\nAI-Suggested Details: Plastic Bags.'
  authenticatedFetch.mockResolvedValue({ ok: true, json: async () => ({
    title: 'Aduan Beg Plastik', summary, source: 'template', model_id: '',
    draft_format: 'bilingual_v1',
  }) })
  expect((await generateReportDraft(request)).summary).toBe(summary)
})

it('rejects a response labeled bilingual when the English section is absent', async () => {
  authenticatedFetch.mockResolvedValue({ ok: true, json: async () => ({
    title: 'Aduan Beg Plastik', summary: 'ADUAN SISA PEPEJAL KOMUNITI\nBeg Plastik.',
    source: 'template', model_id: '', draft_format: 'bilingual_v1',
  }) })
  await expect(generateReportDraft(request)).rejects.toThrow(/older single-language draft/)
})
