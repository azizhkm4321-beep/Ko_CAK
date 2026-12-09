export const KOCAK_CATEGORIES = [
  'Jalan Rusak / Berlubang',
  'Drainase & Banjir',
  'Penerangan Jalan Umum',
  'Trotoar & Jalur Pedestrian',
  'Jembatan & Gorong-gorong',
  'Rambu & Marka Jalan',
  'Fasilitas Umum',
  'Taman & Ruang Publik',
  'Lainnya'
]

const greetings = new Set(['hai', 'halo', 'hello', 'hi', 'pagi', 'siang', 'sore', 'malam', 'permisi', 'kak'])

function normalizeQuestion(value) {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('id-ID')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function resolveKoCakFaq(question) {
  const normalized = normalizeQuestion(question)
  const tokens = new Set(normalized.split(/\s+/).filter(Boolean))
  const has = (...words) => words.some(word => tokens.has(word))

  if (tokens.size > 0 && tokens.size <= 3 && [...tokens].every(word => greetings.has(word))) {
    return 'Halo! Saya bisa membantu cara membuat laporan, kategori infrastruktur, privasi foto, dan cara melihat status. Apa yang ingin Anda tanyakan?'
  }

  if (has('status', 'progres', 'progress') || (has('cek', 'pantau') && has('laporan'))) {
    return 'Buka Dashboard > Riwayat Laporan untuk melihat status. Status laporan dapat berupa Menunggu, Diproses, atau Selesai. Saya tidak bisa mengambil status akun atau laporan Anda dari chat.'
  }

  if (has('foto', 'gambar', 'photo') && has('aman', 'privat', 'pribadi', 'privasi', 'publik', 'dilihat', 'siapa', 'hapus')) {
    return 'Foto bukti bersifat privat secara default dan opsional. Foto hanya dapat tampil di peta publik jika laporan diajukan ke peta dan Anda memberi izin foto secara terpisah. Hindari mengunggah wajah, nomor rumah, atau informasi pribadi. Saya tidak dapat melihat file foto Anda.'
  }

  if (has('kategori', 'kategorinya') || (has('jenis') && has('laporan'))) {
    return `Kategori laporan KoCAK: ${KOCAK_CATEGORIES.join('; ')}.`
  }

  if (
    has('lapor', 'laporan', 'melapor', 'pelaporan')
    && has('cara', 'buat', 'membuat', 'bikin', 'kirim', 'mengirim', 'langkah', 'bagaimana', 'gimana')
  ) {
    return 'Untuk membuat laporan: login, buka Dashboard > Buat Laporan, lalu isi judul, kategori, kecamatan, alamat atau patokan, titik pada peta, dan deskripsi. Foto bukti opsional (JPG, PNG, atau WebP, maksimal 5 MB). Tekan Kirim Laporan; status awalnya Menunggu. Publikasi lokasi dan foto diatur dengan persetujuan terpisah, dan foto privat secara default.'
  }

  return null
}
