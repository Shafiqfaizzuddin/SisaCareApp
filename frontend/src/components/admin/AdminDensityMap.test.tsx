// @vitest-environment happy-dom
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => ({
  mapId: 'vector-test-id',
  overlays: [] as Array<{ options: Record<string, unknown>; maps: unknown[]; props: Array<{ layers: Array<{ options: Record<string, unknown> }> }>;
    finalized: boolean }>,
  maps: [] as Array<{ listeners: Record<string, () => void>; zoom: number; pans: unknown[]; fits: unknown[];
    setZoom: (value: number) => void }>,
}))

vi.mock('@deck.gl/aggregation-layers', () => ({ HeatmapLayer: class {
  options: Record<string, unknown>
  constructor(options: Record<string, unknown>) { this.options = options }
} }))
vi.mock('@deck.gl/layers', () => ({ ScatterplotLayer: class {
  options: Record<string, unknown>
  constructor(options: Record<string, unknown>) { this.options = options }
} }))
vi.mock('@deck.gl/google-maps', () => ({ GoogleMapsOverlay: class {
  options: Record<string, unknown>; maps: unknown[] = []; props: Array<{ layers: Array<{ options: Record<string, unknown> }> }> = []
  finalized = false
  constructor(options: Record<string, unknown>) { this.options = options; fake.overlays.push(this) }
  setMap(value: unknown) { this.maps.push(value); if (value) (this.options.onLoad as () => void)() }
  setProps(value: { layers: Array<{ options: Record<string, unknown> }> }) { this.props.push(value) }
  finalize() { this.finalized = true }
} }))
vi.mock('../../features/location/google-maps', () => ({
  get googleMapId() { return fake.mapId },
  loadGoogleMaps: async () => ({ importLibrary: async () => ({ Map: class {
    listeners: Record<string, () => void> = {}
    zoom = 12
    pans: unknown[] = []
    fits: unknown[] = []
    constructor() { fake.maps.push(this) }
    addListener(name: string, callback: () => void) { this.listeners[name] = callback; return { remove: () => { delete this.listeners[name] } } }
    getZoom() { return this.zoom }
    setZoom(value: number) { this.zoom = value; this.listeners.zoom_changed?.() }
    panTo(value: unknown) { this.pans.push(value) }
    fitBounds(value: unknown) { this.fits.push(value) }
  } }) }),
}))

import { AdminDensityMap } from './AdminDensityMap'

afterEach(() => { cleanup(); fake.maps.length = 0; fake.overlays.length = 0; fake.mapId = 'vector-test-id' })

it('sums report counts at [lng, lat], shows report markers at high zoom, and releases the overlay', async () => {
  const report = { id: 'report-1', reference: 'SCAI 0001', lat: 3.07121, lng: 101.51234,
    spot_key: '3.0712:101.5123', category: 'Recyclable Waste', status: 'submitted' }
  const spot = { key: '3.0712:101.5123', lat: 3.0712, lng: 101.5123, report_count: 2, weight: 2 }
  const selected = vi.fn()
  const view = render(<AdminDensityMap spots={[spot]} reports={[report]} focusKey="" focusRequest={0} onReportSelect={selected} ariaLabel="Observed map" />)
  await waitFor(() => expect(fake.overlays).toHaveLength(1))
  const overlay = fake.overlays[0]
  await waitFor(() => expect(overlay.props.length).toBeGreaterThan(0))
  const [heat, lowZoomPoints] = overlay.props.at(-1)!.layers
  expect(heat.options.aggregation).toBe('SUM')
  expect((heat.options.getPosition as (point: typeof spot) => number[])(spot)).toEqual([101.5123, 3.0712])
  expect((heat.options.getWeight as (point: typeof spot) => number)(spot)).toBe(2)
  expect(lowZoomPoints.options.data).toEqual([])
  fake.maps[0].setZoom(17)
  await waitFor(() => expect(overlay.props.at(-1)!.layers[1].options.data).toEqual([report]))
  const highZoomPoints = overlay.props.at(-1)!.layers[1]
  ;(highZoomPoints.options.onClick as (info: { object: typeof report }) => void)({ object: report })
  expect(selected).toHaveBeenCalledWith('report-1')
  view.unmount()
  expect(overlay.maps.at(-1)).toBeNull()
  expect(overlay.finalized).toBe(true)
})

it('keeps an empty raster fallback map usable and drops invalid coordinates', async () => {
  fake.mapId = ''
  const view = render(<AdminDensityMap spots={[{ key: 'invalid', lat: 95, lng: 101.5, report_count: 2, weight: 2 }]}
    reports={[]} focusKey="" focusRequest={0} onReportSelect={vi.fn()} ariaLabel="Empty observed map" />)
  await waitFor(() => expect(fake.overlays).toHaveLength(1))
  expect(fake.overlays[0].options.interleaved).toBe(false)
  await waitFor(() => expect(fake.overlays[0].props.at(-1)?.layers[0].options.data).toEqual([]))
  expect(view.getByLabelText('Empty observed map')).toBeTruthy()
})
