import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useMemo, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import { SURABAYA_CENTER, SURABAYA_BOUNDS, SURABAYA_DISTRICTS } from './surabayaConfig.js'

maplibregl.setWorkerUrl(workerUrl)

const DISTRICT_ALIASES = {
  asemrowo: 'Asem Rowo',
  pabeancantikan: 'Pabean Cantian',
  karangpilang: 'Karang Pilang',
  gununganyar: 'Gunung Anyar'
}
const districtColorByName = new Map(SURABAYA_DISTRICTS.map(item => [normalizeDistrictName(item.name), item.color]))

function normalizeDistrictName(value = '') {
  return String(value).toLocaleLowerCase('id-ID').replace(/[^a-z0-9]/g, '')
}

function canonicalDistrictName(value = '') {
  // Sumber data dapat menulis "Kecamatan ...", "Kec. ...", atau nama polos.
  const normalized = normalizeDistrictName(value)
    .replace(/^(?:kecamatan|kec|district)/, '')
    .replace(/^kotasurabaya/, '')
  if (DISTRICT_ALIASES[normalized]) return DISTRICT_ALIASES[normalized]
  const exact = SURABAYA_DISTRICTS.find(item => normalizeDistrictName(item.name) === normalized)
  if (exact) return exact.name
  // Beberapa dataset menyertakan nama kota/kabupaten setelah nama kecamatan.
  return SURABAYA_DISTRICTS.find(item => normalized.includes(normalizeDistrictName(item.name)))?.name ?? String(value).trim()
}

function findName(properties = {}) {
  const props = properties?.properties ?? properties ?? {}
  const preferredFields = [
    'wadmkc', 'WADMKC', 'kecamatan', 'KECAMATAN', 'nama_kecamatan', 'NAMA_KECAMATAN',
    'district_name', 'DISTRICT_NAME', 'district', 'DISTRICT', 'name_3', 'NAME_3',
    'name', 'nama', 'adm3_name', 'wadm_kc', 'NAMOBJ'
  ]
  for (const field of preferredFields) {
    const value = props[field]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }

  // Antisipasi variasi skema atribut dari sumber GeoJSON yang berbeda.
  const fallback = Object.entries(props).find(([key, value]) =>
    /kec|district|namobj/i.test(key) && typeof value === 'string' && value.trim()
  )
  return fallback?.[1]?.trim() ?? ''
}

function collectCoordinatePairs(coordinates, output = []) {
  if (!Array.isArray(coordinates)) return output
  if (coordinates.length >= 2 && Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1])) {
    output.push(coordinates)
    return output
  }
  coordinates.forEach(item => collectCoordinatePairs(item, output))
  return output
}

function parseGeometryValue(value) {
  if (typeof value !== 'string') return value
  try { return JSON.parse(value) } catch { return null }
}

function extractFeatureCollection(payload) {
  const roots = [payload?.data, payload?.result, payload?.geojson, payload]
  for (const root of roots) {
    if (root?.type === 'FeatureCollection' && Array.isArray(root.features)) return root
    if (root?.geojson?.type === 'FeatureCollection') return root.geojson
    if (root?.data?.type === 'FeatureCollection') return root.data
    if (root?.features && Array.isArray(root.features)) {
      return { type: 'FeatureCollection', features: root.features }
    }
  }

  const root = roots.find(Boolean)
  const possibleArrays = [root, root?.features, root?.items, root?.boundaries, root?.results]
  const rows = possibleArrays.find(Array.isArray)
  if (!rows) return null

  const features = rows.flatMap(item => {
    if (item?.type === 'Feature' && item.geometry) return [item]
    const nested = parseGeometryValue(item?.geojson ?? item?.geometry_json ?? item?.boundary)
    if (nested?.type === 'Feature') return [nested]
    if (nested?.type && nested?.coordinates) {
      return [{ type: 'Feature', properties: item.properties ?? item, geometry: nested }]
    }
    const geometry = parseGeometryValue(item?.geometry)
    if (geometry?.type && geometry.coordinates) {
      return [{ type: 'Feature', properties: item.properties ?? item, geometry }]
    }
    return []
  })

  return features.length ? { type: 'FeatureCollection', features } : null
}

function prepareDistrictGeoJSON(payload) {
  const collection = extractFeatureCollection(payload)
  if (!collection) throw new Error('Format data batas kecamatan tidak dikenali.')

  const features = collection.features.map(feature => {
    const rawName = findName(feature.properties)
    const name = canonicalDistrictName(rawName)
    const color = districtColorByName.get(normalizeDistrictName(name))
    if (!rawName || !color || !feature.geometry) return null
    return {
      ...feature,
      properties: {
        ...feature.properties,
        laporcak_name: name,
        laporcak_color: color
      }
    }
  }).filter(Boolean)

  const foundNames = new Set(features.map(feature => feature.properties.laporcak_name))
  if (foundNames.size !== SURABAYA_DISTRICTS.length) {
    const unmatched = collection.features
      .map(feature => findName(feature.properties))
      .filter(Boolean)
      .filter(rawName => !SURABAYA_DISTRICTS.some(item => canonicalDistrictName(rawName) === item.name))
      .slice(0, 4)
    const hint = unmatched.length ? ` Nama yang belum dikenali: ${unmatched.join(', ')}.` : ''
    throw new Error(`Data batas kecamatan belum lengkap (${foundNames.size}/31 kecamatan).${hint}`)
  }
  return {
    geojson: { type: 'FeatureCollection', features },
    bounds: getBoundsFromFeatures(features),
    names: foundNames
  }
}

// OpenStreetMap memakai admin_level=6 untuk batas kecamatan di Indonesia.
// Fallback ini mengambil relasi kecamatan dari Overpass, lalu menyusun way
// anggota relasi menjadi Polygon/MultiPolygon GeoJSON.
function sameCoordinate(a, b) {
  return Boolean(a && b && Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7)
}

function stitchRelationRings(members, role) {
  const segments = (members ?? [])
    .filter(member => member.type === 'way' && member.role === role && Array.isArray(member.geometry) && member.geometry.length >= 2)
    .map(member => member.geometry.map(point => [Number(point.lon), Number(point.lat)]))
    .filter(points => points.every(point => point.every(Number.isFinite)))

  const rings = []
  while (segments.length) {
    const ring = segments.shift().slice()
    let attempts = segments.length + 2
    while (!sameCoordinate(ring[0], ring[ring.length - 1]) && segments.length && attempts-- > 0) {
      const tail = ring[ring.length - 1]
      const matchIndex = segments.findIndex(points =>
        sameCoordinate(points[0], tail) || sameCoordinate(points[points.length - 1], tail)
      )
      if (matchIndex < 0) break
      const [next] = segments.splice(matchIndex, 1)
      const ordered = sameCoordinate(next[0], tail) ? next : [...next].reverse()
      ring.push(...ordered.slice(1))
    }
    if (!sameCoordinate(ring[0], ring[ring.length - 1])) continue
    if (ring.length >= 4) rings.push(ring)
  }
  return rings
}

function pointInRing(point, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    const crosses = ((yi > point[1]) !== (yj > point[1]))
      && (point[0] < ((xj - xi) * (point[1] - yi)) / ((yj - yi) || Number.EPSILON) + xi)
    if (crosses) inside = !inside
  }
  return inside
}

function pointInPolygon(point, rings) {
  if (!Array.isArray(rings) || !Array.isArray(rings[0]) || !pointInRing(point, rings[0])) return false
  return !rings.slice(1).some(ring => pointInRing(point, ring))
}

function findDistrictAtCoordinates(point, featureCollection) {
  for (const feature of featureCollection?.features ?? []) {
    const geometry = feature.geometry
    const polygons = geometry?.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry?.type === 'MultiPolygon'
        ? geometry.coordinates
        : []
    if (polygons.some(polygon => pointInPolygon(point, polygon))) {
      return feature.properties?.laporcak_name ?? ''
    }
  }
  return ''
}

function overpassToFeatureCollection(payload) {
  if (!Array.isArray(payload?.elements)) throw new Error('Respons Overpass tidak berisi daftar elemen.')
  const relations = payload.elements.filter(element => element.type === 'relation')
  const features = []

  relations.forEach(relation => {
    const rawName = relation.tags?.name ?? relation.tags?.['name:id'] ?? ''
    const normalizedName = canonicalDistrictName(rawName)
    if (!SURABAYA_DISTRICTS.some(item => item.name === normalizedName)) return

    const outerRings = stitchRelationRings(relation.members, 'outer')
    const innerRings = stitchRelationRings(relation.members, 'inner')
    if (!outerRings.length) return

    const polygons = outerRings.map(ring => [ring])
    innerRings.forEach(hole => {
      const containerIndex = outerRings.findIndex(outer => pointInRing(hole[0], outer))
      if (containerIndex >= 0) polygons[containerIndex].push(hole)
    })

    features.push({
      type: 'Feature',
      id: relation.id,
      properties: { ...relation.tags, name: rawName },
      geometry: polygons.length === 1
        ? { type: 'Polygon', coordinates: polygons[0] }
        : { type: 'MultiPolygon', coordinates: polygons }
    })
  })

  if (!features.length) throw new Error('OpenStreetMap tidak mengembalikan relasi kecamatan Surabaya yang cocok.')
  return { type: 'FeatureCollection', features }
}

async function requestOverpassDistrictBoundaries(endpoint) {
  const nameVariants = SURABAYA_DISTRICTS.flatMap(item => [item.name])
  nameVariants.push('Asemrowo', 'Karangpilang')
  const escapedNames = [...new Set(nameVariants)].map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const namePattern = `^(Kecamatan )?(${escapedNames.join('|')})$`
  const query = [
    '[out:json][timeout:35];',
    `relation["boundary"="administrative"]["admin_level"="6"]["name"~"${namePattern}",i](-7.40,112.60,-7.10,112.88);`,
    'out body geom;'
  ].join('')
  const url = new URL(endpoint)
  url.searchParams.set('data', query)
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(35000)
  })
  if (!response.ok) throw new Error(`Overpass merespons HTTP ${response.status}.`)
  const payload = await response.json()
  return prepareDistrictGeoJSON(overpassToFeatureCollection(payload))
}

// Semua instance peta berbagi satu permintaan batas agar peta beranda,
// formulir, dan admin memakai geometri yang identik.
let surabayaDistrictsRequest = null
async function requestDistrictBoundaries(regencyCode) {
  const url = new URL('https://wilayah-id-api.dhanypedia.com/api/v1/boundaries/districts')
  url.searchParams.set('regency_code', regencyCode)
  url.searchParams.set('geometry', 'true')

  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/geo+json, application/json' },
    signal: AbortSignal.timeout(15000)
  })
  if (!response.ok) throw new Error(`Layanan batas kecamatan merespons HTTP ${response.status}.`)

  const payload = await response.json()
  return prepareDistrictGeoJSON(payload)
}

function getSurabayaDistrictData() {
  if (!surabayaDistrictsRequest) {
    surabayaDistrictsRequest = (async () => {
      const errors = []
      for (const code of ['35.78', '3578']) {
        try {
          return await requestDistrictBoundaries(code)
        } catch (error) {
          errors.push(`API ${code}: ${error.message || 'format data tidak cocok'}`)
        }
      }

      for (const endpoint of [
        'https://overpass-api.de/api/interpreter',
        'https://overpass.kumi.systems/api/interpreter'
      ]) {
        try {
          return await requestOverpassDistrictBoundaries(endpoint)
        } catch (error) {
          errors.push(`OSM ${new URL(endpoint).hostname}: ${error.message || 'data tidak tersedia'}`)
        }
      }

      throw new Error(`Data batas kecamatan gagal dimuat. ${errors.join(' · ')}`)
    })().catch(error => {
      surabayaDistrictsRequest = null
      throw error
    })
  }
  return surabayaDistrictsRequest
}

function getBoundsFromFeatures(features) {
  const points = []
  features.forEach(feature => collectCoordinatePairs(feature.geometry?.coordinates, points))
  if (!points.length) return null
  const bounds = new maplibregl.LngLatBounds()
  points.forEach(point => bounds.extend([point[0], point[1]]))
  return bounds
}

function createReportPopupContent(report) {
  const content = document.createElement('article')
  content.className = 'report-popup-content'

  if (report.photo_url) {
    const photo = document.createElement('img')
    photo.className = 'report-popup-photo'
    photo.src = report.photo_url
    photo.alt = `Foto laporan ${report.title}`
    content.appendChild(photo)
  }

  const title = document.createElement('h3')
  title.textContent = report.title
  content.appendChild(title)

  const category = document.createElement('p')
  category.className = 'report-popup-category'
  category.textContent = `${report.category} · ${report.status}`
  content.appendChild(category)

  const district = document.createElement('p')
  district.className = 'report-popup-location'
  district.textContent = [report.district, report.location].filter(Boolean).join(' · ')
  content.appendChild(district)

  const description = document.createElement('p')
  description.textContent = report.description || 'Tidak ada keterangan tambahan.'
  content.appendChild(description)

  const createdAt = document.createElement('p')
  createdAt.className = 'report-popup-date'
  createdAt.textContent = new Date(report.created_at).toLocaleString('id-ID')
  content.appendChild(createdAt)

  return content
}

function createDistrictPopupContent(name, count) {
  const wrapper = document.createElement('article')
  wrapper.className = 'district-popup-content'
  const title = document.createElement('strong')
  title.textContent = `Kecamatan ${name}`
  const info = document.createElement('p')
  info.textContent = `${count} laporan infrastruktur publik`
  wrapper.append(title, info)
  return wrapper
}

function SurabayaMap({
  location = SURABAYA_CENTER,
  bounds = SURABAYA_BOUNDS,
  reports = [],
  picker = false,
  selectedLocation = null,
  currentLocationRequest = null,
  focusReportId = null,
  focusRequestVersion = 0,
  selectedDistrict = '',
  onDistrictSelect,
  onLocationSelect,
  onCurrentLocationError
}) {
  const mapContainer = useRef(null)
  const attributionSlot = useRef(null)
  const mapInstance = useRef(null)
  const reportMarkers = useRef(new Map())
  const districtGeoJSON = useRef(null)
  const selectedLocationMarker = useRef(null)
  const onLocationSelectRef = useRef(onLocationSelect)
  const onCurrentLocationErrorRef = useRef(onCurrentLocationError)
  const onDistrictSelectRef = useRef(onDistrictSelect)
  const selectedDistrictRef = useRef(selectedDistrict)
  const reportsRef = useRef(reports)
  const [districtState, setDistrictState] = useState('loading')
  const [districtError, setDistrictError] = useState('')
  const [loadedDistricts, setLoadedDistricts] = useState([])
  const [mapStyleError, setMapStyleError] = useState('')

  useEffect(() => { onLocationSelectRef.current = onLocationSelect }, [onLocationSelect])
  useEffect(() => { onCurrentLocationErrorRef.current = onCurrentLocationError }, [onCurrentLocationError])
  useEffect(() => { onDistrictSelectRef.current = onDistrictSelect }, [onDistrictSelect])
  useEffect(() => { selectedDistrictRef.current = selectedDistrict }, [selectedDistrict])
  useEffect(() => { reportsRef.current = reports }, [reports])

  const reportCountsByDistrict = useMemo(() => {
    const counts = new Map()
    reports.forEach(report => {
      const district = canonicalDistrictName(report.district ?? '')
      if (district) counts.set(district, (counts.get(district) ?? 0) + 1)
    })
    return counts
  }, [reports])

  useEffect(() => {
    if (!mapContainer.current) return undefined

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [location.longitude, location.latitude],
      zoom: 11.7,
      pitch: 54,
      bearing: 8,
      minZoom: 9.5,
      maxZoom: 20,
      maxBounds: [
        [bounds[0][1], bounds[0][0]],
        [bounds[1][1], bounds[1][0]]
      ],
      dragRotate: true,
      pitchWithRotate: true,
      scrollZoom: true,
      attributionControl: false
    })
    mapInstance.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-right')

    // Tombol ⓘ atribusi dipasang di dalam pil status (menyatu dengan titik hijau).
    const attributionControl = new maplibregl.AttributionControl({ compact: true })
    attributionSlot.current?.appendChild(attributionControl.onAdd(map))

    let cancelled = false

    const add3DBuildings = () => {
      const style = map.getStyle()
      const buildingStyleLayer = style.layers?.find(layer => layer['source-layer'] === 'building')
      if (!buildingStyleLayer || !style.sources?.[buildingStyleLayer.source]) return
      if (map.getLayer('laporcak-3d-buildings')) return

      const firstSymbol = style.layers.find(layer => layer.type === 'symbol')?.id
      map.addLayer({
        id: 'laporcak-3d-buildings',
        source: buildingStyleLayer.source,
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 12.5,
        paint: {
          'fill-extrusion-color': [
            'case', ['boolean', ['feature-state', 'hover'], false], '#e3a13b', '#9aabc0'
          ],
          'fill-extrusion-height': [
            'interpolate', ['linear'], ['zoom'], 14, 0,
            15, ['coalesce', ['get', 'render_height'], ['get', 'height'], 5]
          ],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
          'fill-extrusion-opacity': 0.78
        }
      }, firstSymbol)
    }

    const loadDistricts = async () => {
      try {
        setDistrictState('loading')
        setDistrictError('')
        const prepared = await getSurabayaDistrictData()
        if (cancelled || !map.getStyle()) return

        districtGeoJSON.current = prepared.geojson
        setLoadedDistricts(SURABAYA_DISTRICTS.filter(item => prepared.names.has(item.name)))
        if (!map.getSource('laporcak-districts')) {
          map.addSource('laporcak-districts', { type: 'geojson', data: prepared.geojson, promoteId: 'laporcak_name' })
        } else {
          map.getSource('laporcak-districts').setData(prepared.geojson)
        }

        const styleLayers = map.getStyle().layers
        const firstSymbol = styleLayers.find(layer => layer.type === 'symbol')?.id
        const firstTransportation = styleLayers.find(layer => layer['source-layer'] === 'transportation')?.id
        if (!map.getLayer('laporcak-district-fill')) {
          const districtFillBefore = firstTransportation
            ?? (map.getLayer('laporcak-3d-buildings') ? 'laporcak-3d-buildings' : firstSymbol)
          map.addLayer({
            id: 'laporcak-district-fill',
            type: 'fill',
            source: 'laporcak-districts',
            paint: {
              'fill-color': ['get', 'laporcak_color'],
              'fill-opacity': !picker && selectedDistrictRef.current ? 0.94 : 0.84
            }
          }, districtFillBefore)
          map.addLayer({
            id: 'laporcak-district-outline',
            type: 'line',
            source: 'laporcak-districts',
            paint: {
              'line-color': '#ffffff',
              'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 14, 2.4],
              'line-opacity': 0.95
            }
          }, firstSymbol)
          map.addLayer({
            id: 'laporcak-district-labels',
            type: 'symbol',
            source: 'laporcak-districts',
            layout: {
              'text-field': ['get', 'laporcak_name'],
              'text-font': ['Noto Sans Regular'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10, 12, 13, 15, 15],
              'text-allow-overlap': false,
              'text-ignore-placement': false
            },
            paint: {
              'text-color': '#172337',
              'text-halo-color': '#ffffff',
              'text-halo-width': 1.7,
              'text-halo-blur': 0.3
            }
          })
        } else {
          map.getSource('laporcak-districts').setData(prepared.geojson)
        }

        if (prepared.bounds && !picker) {
          map.fitBounds(prepared.bounds, { padding: 38, maxZoom: 12.7, duration: 650 })
        }
        setDistrictState('ready')
      } catch (error) {
        if (cancelled) return
        setDistrictState('error')
        setDistrictError(error.message || 'Batas kecamatan gagal dimuat.')
      }
    }

    const collapseAttribution = () => {
      const attribution = attributionSlot.current?.querySelector('.maplibregl-ctrl-attrib')
      if (!attribution) return false
      attribution.querySelector('.maplibregl-ctrl-attrib-button')?.removeAttribute('title')
      if (attribution.classList.contains('maplibregl-attrib-empty')) return false
      if (attribution.classList.contains('maplibregl-compact-show')) {
        attribution.querySelector('.maplibregl-ctrl-attrib-button')?.click()
      }
      return true
    }

    const collapseAttributionWhenReady = () => {
      if (!collapseAttribution()) return
      map.off('sourcedata', collapseAttributionWhenReady)
      map.off('idle', collapseAttributionWhenReady)
    }

    map.on('load', () => {
      add3DBuildings()
      map.on('sourcedata', collapseAttributionWhenReady)
      map.on('idle', collapseAttributionWhenReady)
      collapseAttributionWhenReady()
      void loadDistricts()
    })
    map.on('error', event => {
      const message = event?.error?.message ?? ''
      if (message && /style|tile|source/i.test(message)) setMapStyleError(message)
    })

    const handleMapClick = event => {
      const features = map.getLayer('laporcak-district-fill')
        ? map.queryRenderedFeatures(event.point, { layers: ['laporcak-district-fill'] })
        : []
      const districtFeature = features[0]
      if (picker) {
        if (!districtFeature) {
          onLocationSelectRef.current?.(null)
          return
        }
        const district = districtFeature.properties?.laporcak_name
        onLocationSelectRef.current?.({
          latitude: event.lngLat.lat,
          longitude: event.lngLat.lng,
          district
        })
        return
      }

      if (districtFeature) {
        const name = districtFeature.properties?.laporcak_name ?? ''
        onDistrictSelectRef.current?.(name)
        const districtReports = reportsRef.current.filter(report => canonicalDistrictName(report.district ?? '') === name).length
        new maplibregl.Popup({ closeButton: true, offset: 12 })
          .setLngLat(event.lngLat)
          .setDOMContent(createDistrictPopupContent(name, districtReports))
          .addTo(map)
      }
    }

    map.on('click', handleMapClick)

    return () => {
      cancelled = true
      map.off('click', handleMapClick)
      reportMarkers.current.forEach(({ marker }) => marker.remove())
      reportMarkers.current.clear()
      selectedLocationMarker.current?.remove()
      selectedLocationMarker.current = null
      districtGeoJSON.current = null
      mapInstance.current = null
      attributionControl.onRemove()
      map.remove()
    }
  }, [location.latitude, location.longitude, bounds, picker])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || !map.isStyleLoaded() || !map.getLayer('laporcak-district-fill')) return
    map.setPaintProperty('laporcak-district-fill', 'fill-opacity', selectedDistrict ? [
      'case', ['==', ['get', 'laporcak_name'], selectedDistrict], 0.94, 0.18
    ] : 0.84)

    if (selectedDistrict && districtGeoJSON.current) {
      const feature = districtGeoJSON.current.features.find(item => item.properties.laporcak_name === selectedDistrict)
      if (feature) {
        const districtBounds = getBoundsFromFeatures([feature])
        map.fitBounds(districtBounds, { padding: 70, maxZoom: 14.2, duration: 700 })
      }
    }
  }, [picker, selectedDistrict, districtState])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || picker) return

    const updateReportMarkers = () => {
      if (!map.isStyleLoaded()) return
      const filteredReports = reports.filter(report => (
        report.latitude !== null
        && report.latitude !== undefined
        && report.longitude !== null
        && report.longitude !== undefined
        && Number.isFinite(Number(report.latitude))
        && Number.isFinite(Number(report.longitude))
        && (!selectedDistrict || canonicalDistrictName(report.district ?? '') === selectedDistrict)
      ))
      const visibleIds = new Set(filteredReports.map(report => String(report.report_id)))

      reportMarkers.current.forEach(({ marker }, reportId) => {
        if (!visibleIds.has(reportId)) {
          marker.remove()
          reportMarkers.current.delete(reportId)
        }
      })

      filteredReports.forEach(report => {
        const reportId = String(report.report_id)
        const signature = JSON.stringify(report)
        const existing = reportMarkers.current.get(reportId)
        if (existing?.signature === signature) return
        existing?.marker.remove()

        const element = document.createElement('button')
        element.type = 'button'
        element.className = `report-location-marker is-${report.status === 'Selesai' ? 'done' : report.status === 'Diproses' ? 'processing' : 'pending'}`
        element.setAttribute('aria-label', `Laporan infrastruktur: ${report.title}`)

        const popup = new maplibregl.Popup({ offset: 14, maxWidth: '310px' })
          .setDOMContent(createReportPopupContent(report))
        const marker = new maplibregl.Marker({ element, anchor: 'center' })
          .setLngLat([Number(report.longitude), Number(report.latitude)])
          .setPopup(popup)
          .addTo(map)

        reportMarkers.current.set(reportId, { marker, signature })
      })
    }

    if (map.isStyleLoaded()) {
      updateReportMarkers()
      return
    }

    map.once('load', updateReportMarkers)
    return () => map.off('load', updateReportMarkers)
  }, [picker, reports, selectedDistrict, districtState])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || picker || focusReportId === null) return
    const reportMarker = reportMarkers.current.get(String(focusReportId))
    const report = reports.find(item => String(item.report_id) === String(focusReportId))
    if (!reportMarker && (
      !report
      || !Number.isFinite(Number(report.latitude))
      || !Number.isFinite(Number(report.longitude))
    )) return

    const center = reportMarker
      ? reportMarker.marker.getLngLat()
      : [Number(report.longitude), Number(report.latitude)]
    map.flyTo({ center, zoom: 17.5, pitch: 58, bearing: 12, duration: 900 })
    if (reportMarker) {
      const popup = reportMarker.marker.getPopup()
      if (popup && !popup.isOpen()) reportMarker.marker.togglePopup()
    }
  }, [picker, reports, focusReportId, focusRequestVersion, selectedDistrict])

  useEffect(() => {
    const map = mapInstance.current
    if (!map || !picker || !map.isStyleLoaded()) return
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
    element.setAttribute('aria-label', 'Titik lokasi laporan')
    selectedLocationMarker.current = new maplibregl.Marker({ element, anchor: 'center' })
      .setLngLat(coordinates)
      .addTo(map)
  }, [picker, selectedLocation, districtState])

  useEffect(() => {
    const map = mapInstance.current
    if (!picker || !currentLocationRequest || !map || districtState === 'loading') return
    if (districtState !== 'ready' || !districtGeoJSON.current) {
      onCurrentLocationErrorRef.current?.('Batas kecamatan Surabaya belum tersedia. Pilih titik lokasi langsung pada peta.')
      return
    }

    const { latitude, longitude } = currentLocationRequest
    const district = findDistrictAtCoordinates([longitude, latitude], districtGeoJSON.current)
    if (!district) {
      onCurrentLocationErrorRef.current?.('Lokasi perangkat berada di luar wilayah kecamatan Surabaya.')
      return
    }

    onLocationSelectRef.current?.({ latitude, longitude, district })
    map.flyTo({ center: [longitude, latitude], zoom: 15.5, pitch: 35, bearing: 0, duration: 900 })
  }, [picker, currentLocationRequest, districtState])

  const displayedDistricts = loadedDistricts.length ? loadedDistricts : SURABAYA_DISTRICTS

  return (
    <div className={`laporcak-map-shell ${picker ? 'is-picker' : ''}`}>
      <div
        ref={mapContainer}
        className="surabaya-map-canvas"
        aria-label={picker ? 'Pilih titik lokasi infrastruktur di Surabaya' : 'Peta laporan infrastruktur Kota Surabaya'}
      />
      {picker && (
        <label className="map-picker-district-control">
          <span>Pilih kecamatan</span>
          <select
            value={selectedDistrict}
            onChange={event => onDistrictSelectRef.current?.(event.target.value)}
          >
            <option value="">Pilih kecamatan di Surabaya</option>
            {SURABAYA_DISTRICTS.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
          </select>
        </label>
      )}
      {!picker && (
        <aside className="district-legend" aria-label="Legenda 31 kecamatan Surabaya">
          <div className="district-legend-heading">
            <div>
              <strong>31 Kecamatan</strong>
              <span>{districtState === 'ready' ? 'Batas wilayah aktif' : 'Peta administrasi'}</span>
            </div>
            {selectedDistrict && (
              <button type="button" onClick={() => onDistrictSelectRef.current?.('')} aria-label="Hapus filter kecamatan">×</button>
            )}
          </div>
          <div className="district-legend-list">
            {displayedDistricts.map(item => (
              <button
                type="button"
                key={item.name}
                className={selectedDistrict === item.name ? 'is-active' : ''}
                onClick={() => onDistrictSelectRef.current?.(selectedDistrict === item.name ? '' : item.name)}
              >
                <i style={{ backgroundColor: item.color }} />
                <span>{item.name}</span>
                <small>{reportCountsByDistrict.get(item.name) ?? 0}</small>
              </button>
            ))}
          </div>
          {districtState === 'error' && <p className="district-legend-error">Batas kecamatan belum termuat: {districtError}</p>}
        </aside>
      )}
      <div className="map-layer-note">
        <span ref={attributionSlot} className="map-attrib-slot" />
        {picker && <span className="map-picker-hint-label">Pilih titik lokasi di maps</span>}
        {!picker && (mapStyleError || districtState !== 'loading') && (
          mapStyleError ? 'Peta dasar mengalami gangguan' : districtState === 'ready' ? '31 kecamatan berwarna · zoom untuk bangunan 3D' : 'Batas wilayah gagal dimuat'
        )}
      </div>
    </div>
  )
}

export default SurabayaMap

function districtPath(geometry, projectPoint) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.flatMap(polygon => polygon.map(ring => {
    if (!ring.length) return ''
    const points = ring.map(projectPoint)
    return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`
  })).filter(Boolean).join('')
}

function districtCenter(geometry) {
  const points = collectCoordinatePairs(geometry.coordinates)
  if (!points.length) return null
  const bounds = points.reduce((result, [longitude, latitude]) => ({
    west: Math.min(result.west, longitude),
    east: Math.max(result.east, longitude),
    south: Math.min(result.south, latitude),
    north: Math.max(result.north, latitude)
  }), { west: Infinity, east: -Infinity, south: Infinity, north: -Infinity })
  return [(bounds.west + bounds.east) / 2, (bounds.south + bounds.north) / 2]
}

export function SurabayaMapPreview({ selectedDistrict = '', onDistrictSelect }) {
  const [districtGeoJSON, setDistrictGeoJSON] = useState(null)
  const [districtError, setDistrictError] = useState('')

  useEffect(() => {
    let cancelled = false
    getSurabayaDistrictData()
      .then(data => {
        if (!cancelled) setDistrictGeoJSON(data.geojson)
      })
      .catch(error => {
        if (!cancelled) setDistrictError(error.message || 'Batas kecamatan gagal dimuat.')
      })
    return () => { cancelled = true }
  }, [])

  const features = useMemo(() => {
    if (!districtGeoJSON) return []
    const bounds = getBoundsFromFeatures(districtGeoJSON.features)
    if (!bounds) return []

    const width = 560
    const height = 260
    const padding = 12
    const west = bounds.getWest()
    const east = bounds.getEast()
    const south = bounds.getSouth()
    const north = bounds.getNorth()
    const projectPoint = ([longitude, latitude]) => [
      padding + ((longitude - west) / (east - west)) * (width - padding * 2),
      padding + ((north - latitude) / (north - south)) * (height - padding * 2)
    ]

    return districtGeoJSON.features.map(feature => {
      const name = feature.properties.laporcak_name
      const center = districtCenter(feature.geometry)
      const [x, y] = center ? projectPoint(center) : [0, 0]
      return {
        name,
        color: feature.properties.laporcak_color,
        path: districtPath(feature.geometry, projectPoint),
        x,
        y
      }
    })
  }, [districtGeoJSON])

  if (districtError) {
    return <div className="laporcak-city-map-loading is-error" role="status">Peta kecamatan belum dapat dimuat.</div>
  }
  if (!features.length) {
    return <div className="laporcak-city-map-loading" role="status">Memuat peta kecamatan…</div>
  }

  const selectDistrict = name => onDistrictSelect?.(selectedDistrict === name ? '' : name)
  const handleKeyDown = (event, name) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    selectDistrict(name)
  }

  return (
    <svg
      className="laporcak-district-map"
      viewBox="0 0 560 260"
      role="group"
      aria-label="Peta ilustrasi kecamatan di Kota Surabaya"
    >
      {features.map(feature => (
        <g
          key={feature.name}
          className={`laporcak-district-map-region${selectedDistrict === feature.name ? ' is-selected' : ''}`}
          role="button"
          tabIndex={0}
          aria-label={`Pilih Kecamatan ${feature.name}`}
          aria-pressed={selectedDistrict === feature.name}
          onClick={() => selectDistrict(feature.name)}
          onKeyDown={event => handleKeyDown(event, feature.name)}
        >
          <path d={feature.path} fill={feature.color} />
          <text x={feature.x} y={feature.y}>{feature.name}</text>
        </g>
      ))}
    </svg>
  )
}
