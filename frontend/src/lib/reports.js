export const formatTanggal = value => new Date(value).toLocaleDateString('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric'
})

export const petakanLaporan = item => ({
  id: item.code,
  dbId: item.id,
  judul: item.title,
  kategori: item.category,
  tanggal: formatTanggal(item.created_at),
  status: item.status,
  lokasi: item.location,
  nomorRumah: item.house_number,
  deskripsi: item.description,
  foto: item.photo_name,
  latitude: item.latitude,
  longitude: item.longitude,
  tampilkanDiPeta: item.public_on_map,
  tampilkanFotoDiPeta: item.public_photo_on_map,
  tanggapanAdmin: item.admin_response ?? null
})

export const PAGE_SIZE = 10

export function paginate(items, page, pageSize = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(Math.max(1, page), totalPages)
  const start = (current - 1) * pageSize
  return {
    items: items.slice(start, start + pageSize),
    page: current,
    totalPages,
    total: items.length
  }
}

// Filter laporan admin: status, kategori, rentang tanggal (YYYY-MM-DD), dan kata kunci.
export function filterReports(reports, { status = 'Semua', category = 'Semua', from = '', to = '', search = '' } = {}) {
  const keyword = search.trim().toLowerCase()
  const fromTime = from ? new Date(`${from}T00:00:00`).getTime() : null
  const toTime = to ? new Date(`${to}T23:59:59.999`).getTime() : null

  return reports.filter(report => {
    if (status !== 'Semua' && report.status !== status) return false
    if (category !== 'Semua' && report.category !== category) return false

    const created = new Date(report.created_at).getTime()
    if (fromTime !== null && created < fromTime) return false
    if (toTime !== null && created > toTime) return false

    if (!keyword) return true
    return [report.code, report.title, report.category, report.location, report.house_number]
      .some(value => value?.toLowerCase().includes(keyword))
  })
}

// Mencegah CSV/Excel injection: sel yang diawali = + - @ diberi apostrof.
const escapeCsv = value => {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

const csvColumns = [
  ['Kode', r => r.code],
  ['Judul', r => r.title],
  ['Kategori', r => r.category],
  ['Lokasi', r => r.location],
  ['Nomor Rumah', r => r.house_number],
  ['Status', r => r.status],
  ['Dikirim', r => r.created_at],
  ['Deskripsi', r => r.description],
  ['Tanggapan Admin', r => r.admin_response]
]

// BOM di awal agar Excel membaca UTF-8 dengan benar.
export function buildCsv(reports) {
  const header = csvColumns.map(([label]) => escapeCsv(label)).join(',')
  const rows = reports.map(report => csvColumns.map(([, get]) => escapeCsv(get(report))).join(','))
  return `\uFEFF${[header, ...rows].join('\r\n')}`
}
