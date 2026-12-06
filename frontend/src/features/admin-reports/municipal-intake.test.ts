import { describe, expect, it } from 'vitest'
import type { AdminReportDetail } from '../../types'
import { municipalIntake } from './municipal-intake'

const report = {
  createdAt: '2026-12-06T08:15:00+00:00',
  location: 'Reported address',
  reportLocation: { address: 'Jalan Arau, Perlis', latitude: 6.4321, longitude: 100.2715, state: 'Perlis' },
  groupedReportItems: [
    { display_name: 'Plastic Bottle', category: 'Recyclable Waste', uncertainty_reason: null },
    { display_name: 'Battery', category: 'Hazardous Waste', uncertainty_reason: 'Visual assessment only' },
    { display_name: 'Plastic Bottle', category: 'Recyclable Waste', uncertainty_reason: null },
  ],
  confirmedItems: [],
} as unknown as AdminReportDetail

describe('municipal intake summary', () => {
  it('uses saved facts, distinct waste names and categories in Malay', () => {
    const result = municipalIntake(report, 'ms')
    expect(result.waste).toEqual(['Botol Plastik', 'Bateri'])
    expect(result.categories).toEqual(['Sisa Boleh Kitar Semula', 'Sisa Perlu Pengendalian Khas'])
    expect(result.location).toBe('Jalan Arau, Perlis')
    expect(result.state).toBe('Perlis')
    expect(result.coordinates).toBe('6.432100, 100.271500')
    expect(result.uncertainty).toBe(true)
  })

  it('preserves legacy reports without groups or coordinates', () => {
    const legacy = { ...report, reportLocation: null, groupedReportItems: [],
      confirmedItems: [{ name: 'Unknown object', category: null, material: 'Unknown' }] } as AdminReportDetail
    const result = municipalIntake(legacy, 'en')
    expect(result.waste).toEqual(['Unknown object'])
    expect(result.categories).toEqual([])
    expect(result.coordinates).toBeNull()
    expect(result.state).toBeNull()
    expect(result.uncertainty).toBe(true)
  })
})
