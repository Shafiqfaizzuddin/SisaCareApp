// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest'
import { resolvePlace, reverseGeocode } from './google-maps'

afterEach(() => { vi.unstubAllGlobals() })

it('extracts structured state from Google place components', async () => {
  const fetchFields = vi.fn().mockResolvedValue(undefined)
  const prediction = { text: { toString: () => 'Arau' }, toPlace: () => ({
    fetchFields, location: { lat: () => 6.4321, lng: () => 100.2715 },
    formattedAddress: 'Jalan Arau, Perlis', addressComponents: [
      { types: ['route'], longText: 'Jalan Arau', shortText: 'Jalan Arau' },
      { types: ['locality'], longText: 'Arau', shortText: 'Arau' },
      { types: ['administrative_area_level_1'], longText: 'Perlis', shortText: 'Perlis' },
      { types: ['country'], longText: 'Malaysia', shortText: 'MY' },
    ],
  }) } as unknown as google.maps.places.PlacePrediction
  const result = await resolvePlace(prediction)
  expect(fetchFields).toHaveBeenCalledWith({ fields: ['location', 'formattedAddress', 'addressComponents'] })
  expect(result).toMatchObject({ address: 'Jalan Arau, Perlis', city: 'Arau', state: 'Perlis', country: 'MY' })
})

it('extracts reverse-geocoded fields without inferring jurisdiction from address text', async () => {
  const geocode = vi.fn().mockResolvedValue({ results: [{ formatted_address: 'Arau, Perlis',
    address_components: [
      { types: ['administrative_area_level_1'], long_name: 'Perlis', short_name: 'Perlis' },
      { types: ['country'], long_name: 'Malaysia', short_name: 'MY' },
    ] }] })
  vi.stubGlobal('google', { maps: { importLibrary: async () => ({ Geocoder: class { geocode = geocode } }) } })
  expect(await reverseGeocode(6.4321, 100.2715)).toEqual({
    address: 'Arau, Perlis', street: null, city: null, state: 'Perlis',
    postcode: null, country: 'MY',
  })
})
