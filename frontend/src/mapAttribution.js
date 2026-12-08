import * as maplibregl from 'maplibre-gl'

/**
 * Menampilkan atribusi OpenStreetMap / OpenFreeMap sebagai teks penuh
 * di kanan bawah peta (seperti pada peta Surabaya setelah ⓘ diklik).
 *
 * Pemakaian:
 *   const map = new maplibregl.Map({ ...opsi, attributionControl: false })
 *   addOpenAttribution(map)
 *
 * Atribusi OSM wajib terlihat, jadi jangan disembunyikan oleh elemen lain.
 */
export function addOpenAttribution(map, { compact = false, extra = [] } = {}) {
  const control = new maplibregl.AttributionControl({
    compact,
    customAttribution: extra
  })
  map.addControl(control, 'bottom-right')
  return control
}
