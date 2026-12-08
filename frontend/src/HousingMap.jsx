import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useEffect, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import { housingBuildings } from './housingBuildings.js'

maplibregl.setWorkerUrl(workerUrl)

const housingBoundary = [
  [112.7204078, -7.3154924],
  [112.7217060, -7.3160937],
  [112.7222988, -7.3123558],
  [112.7216926, -7.3122521],
  [112.7212769, -7.3122281],
  [112.7209094, -7.3121935],
  [112.7208558, -7.3128001],
  [112.7207619, -7.3130981],
  [112.7207351, -7.3134226],
  [112.7206761, -7.3137179],
  [112.7204078, -7.3154924]
]

function isInsideHousingBoundary([latitude, longitude]) {
  let inside = false

  for (let i = 0, j = housingBoundary.length - 1; i < housingBoundary.length; j = i, i += 1) {
    const [longitudeI, latitudeI] = housingBoundary[i]
    const [longitudeJ, latitudeJ] = housingBoundary[j]
    const crossesLatitude = (latitudeI > latitude) !== (latitudeJ > latitude)

    if (crossesLatitude) {
      const crossingLongitude =
        ((longitudeJ - longitudeI) * (latitude - latitudeI)) / (latitudeJ - latitudeI) + longitudeI
      if (longitude < crossingLongitude) inside = !inside
    }
  }

  return inside
}

const housingBuildingsInsideBoundary = housingBuildings.filter(isInsideHousingBoundary)

function createReportPopupContent(report) {
  const content = document.createElement('article')
  content.className = 'report-popup-content'

  if (report.photo_url) {
    const photo = document.createElement('img')
    photo.className = 'report-popup-photo'
    photo.src = report.photo_url
    photo.alt = `Foto pengaduan ${report.title}`
    content.appendChild(photo)
  }

  const title = document.createElement('h3')
  title.textContent = report.title
  content.appendChild(title)

  const category = document.createElement('p')
  category.className = 'report-popup-category'
  category.textContent = `${report.category} · ${report.status}`
  content.appendChild(category)

  const description = document.createElement('p')
  description.textContent = report.description || 'Tidak ada keterangan tambahan.'
  content.appendChild(description)

  const locationText = document.createElement('p')
  locationText.className = 'report-popup-location'
  locationText.textContent = report.location
  content.appendChild(locationText)

  const createdAt = document.createElement('p')
  createdAt.className = 'report-popup-date'
  createdAt.textContent = new Date(report.created_at).toLocaleString('id-ID')
  content.appendChild(createdAt)

  return content
}

function HousingMap({
  location,
  bounds,
  reports = [],
  picker = false,
  selectedLocation = null,
  focusReportId = null,
  focusRequestVersion = 0,
  onLocationSelect
}) {
  const mapContainer = useRef(null)
  const mapInstance = useRef(null)
  const markersByNumber = useRef(new Map())
  const reportMarkers = useRef(new Map())
  const selectedLocationMarker = useRef(null)
  const highlightTimeout = useRef(null)
  const locationSelectCallback = useRef(onLocationSelect)
  const [searchValue, setSearchValue] = useState('')
  const [searchFeedback, setSearchFeedback] = useState('')
  const [searchError, setSearchError] = useState(false)

  useEffect(() => {
    locationSelectCallback.current = onLocationSelect
  }, [onLocationSelect])

  useEffect(() => {
    if (!mapContainer.current) return undefined

    const reportMarkerMap = reportMarkers.current
    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          openstreetmap: {
            type: 'raster',
            tiles: [
              'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
              'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
              'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png'
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          }
        },
        layers: [
          {
            id: 'openstreetmap',
            type: 'raster',
            source: 'openstreetmap',
            minzoom: 0,
            maxzoom: 20
          }
        ]
      },
      center: [location.longitude, location.latitude],
      zoom: 19,
      bearing: 25,
      pitch: 0,
      minZoom: 16,
      maxZoom: 19,
      maxBounds: [
        [bounds[0][1], bounds[0][0]],
        [bounds[1][1], bounds[1][0]]
      ],
      dragRotate: false,
      scrollZoom: false,
      attributionControl: true
    })
    mapInstance.current = map

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left')

    const handleMapClick = event => {
      if (!picker) return

      const selected = {
        latitude: event.lngLat.lat,
        longitude: event.lngLat.lng
      }
      locationSelectCallback.current?.(
        isInsideHousingBoundary([selected.latitude, selected.longitude]) ? selected : null
      )
    }

    if (picker) map.on('click', handleMapClick)

    const numberMarkerIndex = new Map()
    const numberMarkers = picker ? [] : housingBuildingsInsideBoundary.map((position, index) => {
      const number = index + 1
      const element = document.createElement('div')
      element.className = 'house-number-marker'
      element.textContent = String(number)

      const marker = new maplibregl.Marker({ element, anchor: 'center' })
        .setLngLat([position[1], position[0]])
        .addTo(map)

      numberMarkerIndex.set(number, marker)
      return marker
    })
    markersByNumber.current = numberMarkerIndex

    const updateNumberVisibility = () => {
      const display = map.getZoom() >= 19 ? '' : 'none'
      numberMarkers.forEach(marker => {
        marker.getElement().style.display = display
      })
    }

    map.on('zoom', updateNumberVisibility)
    updateNumberVisibility()

    return () => {
      if (picker) map.off('click', handleMapClick)
      map.off('zoom', updateNumberVisibility)
      numberMarkers.forEach(marker => marker.remove())
      numberMarkerIndex.clear()
      reportMarkerMap.forEach(({ marker }) => marker.remove())
      reportMarkerMap.clear()
      selectedLocationMarker.current?.remove()
      selectedLocationMarker.current = null
      mapInstance.current = null
      if (highlightTimeout.current) clearTimeout(highlightTimeout.current)
      map.remove()
    }
  }, [location, bounds, picker])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || picker) return

    const visibleReports = reports.filter(report => (
      Number.isFinite(report.latitude)
      && Number.isFinite(report.longitude)
      && isInsideHousingBoundary([report.latitude, report.longitude])
    ))
    const visibleIds = new Set(visibleReports.map(report => String(report.report_id)))

    reportMarkers.current.forEach(({ marker }, reportId) => {
      if (!visibleIds.has(reportId)) {
        marker.remove()
        reportMarkers.current.delete(reportId)
      }
    })

    visibleReports.forEach(report => {
      const reportId = String(report.report_id)
      const signature = JSON.stringify(report)
      const existing = reportMarkers.current.get(reportId)
      if (existing?.signature === signature) return
      existing?.marker.remove()

      const element = document.createElement('button')
      element.type = 'button'
      element.className = 'report-location-marker'
      element.setAttribute('aria-label', `Pengaduan: ${report.title}`)

      const popup = new maplibregl.Popup({ offset: 14, maxWidth: '300px' })
        .setDOMContent(createReportPopupContent(report))
      const marker = new maplibregl.Marker({ element, anchor: 'center' })
        .setLngLat([report.longitude, report.latitude])
        .setPopup(popup)
        .addTo(map)

      reportMarkers.current.set(reportId, { marker, signature })
    })
  }, [picker, reports])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || picker || focusReportId === null) return

    const reportMarker = reportMarkers.current.get(String(focusReportId))
    if (!reportMarker) return

    map.flyTo({
      center: reportMarker.marker.getLngLat(),
      zoom: 19,
      bearing: 25,
      duration: 900
    })
    const popup = reportMarker.marker.getPopup()
    if (popup && !popup.isOpen()) reportMarker.marker.togglePopup()
  }, [picker, reports, focusReportId, focusRequestVersion])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || !picker) return

    if (!selectedLocation) {
      selectedLocationMarker.current?.remove()
      selectedLocationMarker.current = null
      return
    }

    const coordinates = [selectedLocation.longitude, selectedLocation.latitude]
    if (selectedLocationMarker.current) {
      selectedLocationMarker.current.setLngLat(coordinates)
      return
    }

    const element = document.createElement('div')
    element.className = 'report-location-marker is-selected-location'
    element.setAttribute('aria-label', 'Titik lokasi pengaduan')
    selectedLocationMarker.current = new maplibregl.Marker({ element, anchor: 'center' })
      .setLngLat(coordinates)
      .addTo(map)
  }, [picker, selectedLocation])

  const searchHouse = event => {
    event.preventDefault()
    const number = Number(searchValue.trim())

    if (!Number.isInteger(number) || number < 1 || number > housingBuildingsInsideBoundary.length) {
      setSearchFeedback(`Masukkan nomor antara 1 dan ${housingBuildingsInsideBoundary.length}.`)
      setSearchError(true)
      return
    }

    const marker = markersByNumber.current.get(number)
    if (!marker || !mapInstance.current) {
      setSearchFeedback(`Nomor ${number} tidak ditemukan pada peta.`)
      setSearchError(true)
      return
    }

    const markerElement = marker.getElement()
    markerElement.classList.add('is-highlighted')
    mapInstance.current.flyTo({
      center: marker.getLngLat(),
      zoom: 19,
      bearing: 25,
      duration: 900
    })
    setSearchFeedback(`Menyorot nomor ${number} (penanda ilustrasi).`)
    setSearchError(false)

    if (highlightTimeout.current) clearTimeout(highlightTimeout.current)
    highlightTimeout.current = setTimeout(() => {
      markerElement.classList.remove('is-highlighted')
    }, 2500)
  }

  return (
    <>
      <div
        ref={mapContainer}
        className="housing-map-canvas"
        aria-label={picker ? 'Pilih titik lokasi pengaduan' : 'Peta Royal Ketintang Regency'}
      />
      {!picker && (
        <form className="map-search" role="search" aria-label="Cari nomor rumah" onSubmit={searchHouse}>
          <label className="sr-only" htmlFor="house-number-search">Nomor rumah</label>
          <input
            id="house-number-search"
            type="number"
            step="any"
            value={searchValue}
            onChange={event => setSearchValue(event.target.value)}
            placeholder="Cari nomor rumah"
          />
          <button type="submit">Cari</button>
          {searchFeedback && (
            <p className={searchError ? 'map-search-feedback is-error' : 'map-search-feedback'} role="status">
              {searchFeedback}
            </p>
          )}
        </form>
      )}
    </>
  )
}

export default HousingMap
