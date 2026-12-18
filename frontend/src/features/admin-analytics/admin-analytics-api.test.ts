import { afterEach, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({ fetch: vi.fn() }))
vi.mock('../authentication/authenticated-fetch', () => ({ authenticatedFetch: mock.fetch }))

import { fetchObservedMap } from './admin-analytics-api'

const filters = { start: '', end: '', category: '', status: '', area: '', provenance: 'production' as const }

afterEach(() => mock.fetch.mockReset())

it('identifies an outdated backend when the new map route is missing', async () => {
  mock.fetch.mockResolvedValue({ ok: false, status: 404 })
  await expect(fetchObservedMap(filters)).rejects.toThrow('Rebuild and restart the API container')
  expect(mock.fetch).toHaveBeenCalledWith('/api/admin/analytics/map?provenance=production', expect.any(Object))
})

it('keeps authorization and service errors distinct', async () => {
  mock.fetch.mockResolvedValueOnce({ ok: false, status: 403 }).mockResolvedValueOnce({ ok: false, status: 503 })
  await expect(fetchObservedMap(filters)).rejects.toThrow('Administrator access')
  await expect(fetchObservedMap(filters)).rejects.toThrow('HTTP 503')
})
