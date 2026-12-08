import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCsv, filterReports, paginate, petakanLaporan } from './reports.js'

const sample = [
  { id: 1, code: 'LW-1', title: 'Lampu mati', category: 'Penerangan Jalan', location: 'Blok A', house_number: '12', status: 'Menunggu', created_at: '2026-11-01T03:00:00Z', description: 'Gelap', admin_response: null },
  { id: 2, code: 'LW-2', title: 'Sampah', category: 'Kebersihan', location: 'Blok B', house_number: null, status: 'Selesai', created_at: '2026-11-20T03:00:00Z', description: null, admin_response: 'Sudah dibersihkan' },
  { id: 3, code: 'LW-3', title: 'Jalan rusak', category: 'Infrastruktur', location: 'Blok C', house_number: null, status: 'Diproses', created_at: '2026-12-01T03:00:00Z', description: null, admin_response: null }
]

test('paginate memotong halaman dan membatasi nomor halaman', () => {
  const items = Array.from({ length: 25 }, (_, i) => i)
  assert.deepEqual(paginate(items, 1).items.length, 10)
  assert.equal(paginate(items, 3).items.length, 5)
  assert.equal(paginate(items, 99).page, 3)
  assert.equal(paginate(items, 0).page, 1)
  assert.equal(paginate([], 1).totalPages, 1)
})

test('filterReports memfilter status, kategori, tanggal, dan kata kunci', () => {
  assert.equal(filterReports(sample, { status: 'Selesai' }).length, 1)
  assert.equal(filterReports(sample, { category: 'Infrastruktur' })[0].code, 'LW-3')
  assert.equal(filterReports(sample, { from: '2026-11-15', to: '2026-11-30' })[0].code, 'LW-2')
  assert.equal(filterReports(sample, { search: 'blok a' })[0].code, 'LW-1')
  assert.equal(filterReports(sample, {}).length, 3)
})

test('buildCsv memberi BOM, meng-escape tanda kutip, dan menetralkan formula', () => {
  const csv = buildCsv([{ ...sample[0], title: '=HYPERLINK("x")', description: 'Ada "kutip", koma' }])
  assert.ok(csv.startsWith('\uFEFF"Kode"'))
  assert.ok(csv.includes('"\'=HYPERLINK(""x"")"'))
  assert.ok(csv.includes('"Ada ""kutip"", koma"'))
  assert.equal(csv.split('\r\n').length, 2)
})

test('petakanLaporan memetakan kolom database ke bentuk tampilan', () => {
  const mapped = petakanLaporan({ ...sample[1], public_on_map: true, public_photo_on_map: false })
  assert.equal(mapped.id, 'LW-2')
  assert.equal(mapped.tanggapanAdmin, 'Sudah dibersihkan')
  assert.equal(mapped.tampilkanFotoDiPeta, false)
})
