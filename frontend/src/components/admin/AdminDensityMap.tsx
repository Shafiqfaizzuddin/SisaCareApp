import { HeatmapLayer } from '@deck.gl/aggregation-layers'
import { GoogleMapsOverlay } from '@deck.gl/google-maps'
import { ScatterplotLayer } from '@deck.gl/layers'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ObservedReportPoint, ObservedSpot } from '../../features/admin-analytics/admin-analytics-api'
import { googleMapId, loadGoogleMaps } from '../../features/location/google-maps'
import { useLanguage } from '../../features/language/LanguageProvider'

type Props = {
  spots: ObservedSpot[]
  reports: ObservedReportPoint[]
  focusKey: string
  focusRequest: number
  onReportSelect: (id: string) => void
  ariaLabel: string
}

function validSpot(spot: ObservedSpot): boolean {
  return Number.isFinite(spot.lat) && Math.abs(spot.lat) <= 85.05112878
    && Number.isFinite(spot.lng) && Math.abs(spot.lng) <= 180
    && Number.isFinite(spot.report_count) && spot.report_count > 0
    && Number.isFinite(spot.weight) && spot.weight > 0
}

function validReport(report: ObservedReportPoint): boolean {
  return Number.isFinite(report.lat) && Math.abs(report.lat) <= 85.05112878
    && Number.isFinite(report.lng) && Math.abs(report.lng) <= 180
}

function fitSpots(map: google.maps.Map, spots: ObservedSpot[]) {
  if (spots.length === 1) {
    map.panTo({ lat: spots[0].lat, lng: spots[0].lng })
    map.setZoom(14)
  } else if (spots.length > 1) {
    map.fitBounds({ south: Math.min(...spots.map(spot => spot.lat)), north: Math.max(...spots.map(spot => spot.lat)),
      west: Math.min(...spots.map(spot => spot.lng)), east: Math.max(...spots.map(spot => spot.lng)) }, 48)
  }
}

export function AdminDensityMap({ spots, reports, focusKey, focusRequest, onReportSelect, ariaLabel }: Props) {
  const { tr } = useLanguage()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map | null>(null)
  const overlay = useRef<GoogleMapsOverlay | null>(null)
  const layersFactory = useRef<() => (HeatmapLayer<ObservedSpot> | ScatterplotLayer<ObservedReportPoint>)[]>(() => [])
  const onReportSelectRef = useRef(onReportSelect)
  const userCentered = useRef(false)
  const locationRequest = useRef(0)
  const [zoom, setZoom] = useState(12)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')
  onReportSelectRef.current = onReportSelect

  const visibleSpots = useMemo(() => spots.filter(validSpot), [spots])
  const visibleReports = useMemo(() => reports.filter(validReport), [reports])
  const initialSpot = useRef(visibleSpots[0])
  layersFactory.current = () => [
    new HeatmapLayer<ObservedSpot>({
      id: 'admin-observed-report-heatmap',
      data: visibleSpots,
      aggregation: 'SUM',
      getPosition: point => [point.lng, point.lat],
      getWeight: point => point.weight,
      radiusPixels: 38,
      opacity: zoom >= 16 ? 0.35 : 0.8,
    }),
    new ScatterplotLayer<ObservedReportPoint>({
      id: 'admin-observed-report-points',
      data: zoom >= 16 ? visibleReports : [],
      getPosition: point => [point.lng, point.lat],
      getRadius: 7,
      radiusUnits: 'pixels',
      getFillColor: [211, 82, 44, 230],
      getLineColor: [255, 255, 255, 255],
      stroked: true,
      lineWidthMinPixels: 2,
      pickable: true,
      onClick: info => { if (info.object) onReportSelectRef.current(info.object.id) },
    }),
  ]

  useEffect(() => {
    const element = container.current
    if (!element) return
    let active = true
    let zoomListener: google.maps.MapsEventListener | null = null
    let createdOverlay: GoogleMapsOverlay | null = null
    const requestCounter = locationRequest
    void loadGoogleMaps().then(async maps => {
      const { Map } = await maps.importLibrary('maps') as google.maps.MapsLibrary
      if (!active) return
      const first = initialSpot.current
      const activeMap = new Map(element, {
        center: first ? { lat: first.lat, lng: first.lng } : { lat: 4.2105, lng: 101.9758 },
        zoom: first ? 12 : 6,
        mapId: googleMapId || undefined,
        gestureHandling: 'cooperative', clickableIcons: false, streetViewControl: false,
      })
      map.current = activeMap
      const deckOverlay = new GoogleMapsOverlay({
        interleaved: Boolean(googleMapId),
        onLoad: () => deckOverlay.setProps({ layers: layersFactory.current() }),
      })
      createdOverlay = deckOverlay
      overlay.current = deckOverlay
      deckOverlay.setMap(activeMap)
      zoomListener = activeMap.addListener('zoom_changed', () => setZoom(activeMap.getZoom() ?? 12))
      setStatus('ready')
    }).catch(() => { if (active) setStatus('error') })
    return () => {
      active = false
      ++requestCounter.current
      zoomListener?.remove()
      createdOverlay?.setMap(null)
      createdOverlay?.finalize()
      overlay.current = null
      map.current = null
    }
  }, [retry])

  useEffect(() => {
    if (status !== 'ready') return
    overlay.current?.setProps({ layers: layersFactory.current() })
  }, [visibleSpots, visibleReports, zoom, status])

  useEffect(() => {
    if (status === 'ready' && map.current && !userCentered.current) fitSpots(map.current, visibleSpots)
  }, [visibleSpots, status])

  useEffect(() => {
    const spot = visibleSpots.find(item => item.key === focusKey)
    if (!spot || !map.current || status !== 'ready') return
    userCentered.current = true
    map.current.panTo({ lat: spot.lat, lng: spot.lng })
    map.current.setZoom(17)
  }, [focusKey, focusRequest, visibleSpots, status])

  function findCurrentLocation() {
    if (!navigator.geolocation) { setMessage(tr('Lokasi peranti tidak tersedia.', 'Device location is unavailable.')); return }
    const request = ++locationRequest.current
    setLocating(true)
    navigator.geolocation.getCurrentPosition(position => {
      if (request !== locationRequest.current) return
      setLocating(false)
      if (!map.current) return
      userCentered.current = true
      map.current.panTo({ lat: position.coords.latitude, lng: position.coords.longitude })
      map.current.setZoom(14)
      setMessage(tr('Peta dipusatkan pada lokasi anggaran anda.', 'Centered on your approximate location.'))
    }, () => {
      if (request !== locationRequest.current) return
      setLocating(false)
      setMessage(tr('Lokasi peranti tidak tersedia. Cuba lagi.', 'Device location is unavailable. Try again.'))
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 })
  }

  return <div className="location-map-shell">
    <div className="heat-map-controls">
      <button type="button" className="button button--secondary" disabled={status !== 'ready' || locating}
        onClick={findCurrentLocation}>{locating ? tr('Mencari lokasi...', 'Finding location...') : tr('Cari lokasi saya', 'Find my location')}</button>
      <button type="button" className="button button--secondary" disabled={status !== 'ready' || !visibleSpots.length}
        onClick={() => { if (map.current) { userCentered.current = false; fitSpots(map.current, visibleSpots) }
          setMessage(tr('Memaparkan semua kawasan pada peta.', 'Showing all mapped areas.')) }}>{tr('Tunjuk semua kawasan', 'Show all areas')}</button>
      {message && <span role="status">{message}</span>}
    </div>
    <div ref={container} className="location-map" aria-label={ariaLabel} />
    {status === 'loading' && <p role="status">{tr('Memuatkan Google Maps...', 'Loading Google map...')}</p>}
    {status === 'error' && <div role="alert"><p>{tr('Google Maps tidak dapat dimuatkan.', 'Google Maps could not load.')}</p>
      <button type="button" className="button button--secondary" onClick={() => { setStatus('loading'); setRetry(value => value + 1) }}>{tr('Cuba peta lagi', 'Retry map')}</button></div>}
  </div>
}
