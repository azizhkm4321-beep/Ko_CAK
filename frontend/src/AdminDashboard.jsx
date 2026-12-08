import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './lib/supabase'

const HousingMap = lazy(() => import('./HousingMap.jsx'))

const reportStatuses = ['Menunggu', 'Diproses', 'Selesai']
const activeReportStatuses = ['Menunggu', 'Diproses']
const housingLocation = {
  latitude: -7.3146051,
  longitude: 112.721242
}
const housingMapBounds = [
  [-7.3160937, 112.7204078],
  [-7.3121935, 112.7222988]
]

const statusStyles = {
  Menunggu: 'bg-amber-100 text-amber-800',
  Diproses: 'bg-blue-100 text-blue-800',
  Selesai: 'bg-emerald-100 text-emerald-800'
}

function AdminDashboard({ adminEmail, onSignOut }) {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [connectionStatus, setConnectionStatus] = useState('connecting')
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [savingReportId, setSavingReportId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('Semua aktif')
  const [search, setSearch] = useState('')
  const [selectedReportId, setSelectedReportId] = useState(null)
  const [focusRequest, setFocusRequest] = useState({ reportId: null, version: 0 })
  const [photoPreview, setPhotoPreview] = useState(null)
  const [photoLoadingId, setPhotoLoadingId] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const mapSectionRef = useRef(null)

  useEffect(() => {
    let active = true

    const loadReports = async () => {
      const { data, error } = await supabase
        .from('reports')
        .select('id,code,title,category,location,house_number,description,status,latitude,longitude,photo_name,photo_path,created_at')
        .order('created_at', { ascending: false })

      if (!active) return
      if (error) {
        setLoadError(`Gagal memuat laporan: ${error.message}`)
        setLoading(false)
        return
      }

      setReports(data ?? [])
      setLoadError('')
      setLoading(false)
    }

    const channel = supabase
      .channel('admin-reports')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'reports'
      }, () => {
        if (active) void loadReports()
      })
      .subscribe(status => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('live')
          void loadReports()
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('error')
        }
      })

    void loadReports()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  const counts = useMemo(() => ({
    total: reports.length,
    pending: reports.filter(report => report.status === 'Menunggu').length,
    processing: reports.filter(report => report.status === 'Diproses').length,
    completed: reports.filter(report => report.status === 'Selesai').length
  }), [reports])

  const activeReports = useMemo(
    () => reports.filter(report => activeReportStatuses.includes(report.status)),
    [reports]
  )

  const activeMapReports = useMemo(() => activeReports
    .filter(report => report.latitude !== null && report.longitude !== null)
    .map(report => ({
      report_id: report.id,
      title: report.title,
      category: report.category,
      location: report.location,
      description: report.description,
      status: report.status,
      created_at: report.created_at,
      latitude: Number(report.latitude),
      longitude: Number(report.longitude)
    }))
    .filter(report => Number.isFinite(report.latitude) && Number.isFinite(report.longitude)),
  [activeReports])

  const filteredReports = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return activeReports.filter(report => {
      const matchesStatus = statusFilter === 'Semua aktif' || report.status === statusFilter
      const matchesSearch = !normalizedSearch || [
        report.code,
        report.title,
        report.category,
        report.location,
        report.house_number
      ].some(value => value?.toLowerCase().includes(normalizedSearch))

      return matchesStatus && matchesSearch
    })
  }, [activeReports, search, statusFilter])

  const updateReportStatus = async (report, status) => {
    if (report.status === status || savingReportId !== null) return

    setSavingReportId(report.id)
    setActionError('')

    const { error } = await supabase
      .from('reports')
      .update({ status })
      .eq('id', report.id)

    setSavingReportId(null)
    if (error) {
      setActionError(`Gagal mengubah status ${report.code}: ${error.message}`)
      return
    }

    setReports(currentReports => currentReports.map(currentReport => (
      currentReport.id === report.id ? { ...currentReport, status } : currentReport
    )))

    void supabase.functions.invoke('notify-whatsapp', {
      body: {
        event: 'report_status_changed',
        report_code: report.code,
        previous_status: report.status,
        status
      }
    })
  }

  const focusReport = report => {
    if (
      report.latitude === null
      || report.longitude === null
      || !Number.isFinite(Number(report.latitude))
      || !Number.isFinite(Number(report.longitude))
    ) {
      setActionError(`Laporan ${report.code} belum memiliki titik lokasi.`)
      return
    }

    setActionError('')
    setSelectedReportId(report.id)
    setFocusRequest(currentRequest => ({
      reportId: report.id,
      version: currentRequest.version + 1
    }))
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const openReportPhoto = async report => {
    if (!report.photo_path) {
      setPhotoError(
        report.photo_name
          ? 'Foto ini dipilih sebelum fitur unggah tersedia, sehingga file-nya tidak tersimpan.'
          : `Laporan ${report.code} tidak menyertakan foto.`
      )
      return
    }

    setPhotoLoadingId(report.id)
    setPhotoError('')
    const { data, error } = await supabase.storage
      .from('report-photos')
      .createSignedUrl(report.photo_path, 300)
    setPhotoLoadingId(null)

    if (error || !data?.signedUrl) {
      setPhotoError(`Gagal membuka foto ${report.code}: ${error?.message ?? 'Tautan foto tidak tersedia.'}`)
      return
    }

    setPhotoPreview({
      url: data.signedUrl,
      title: report.title,
      fileName: report.photo_name
    })
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-6 py-7">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-300">
              LaporWarga · Admin
            </p>
            <h1 className="mt-2 text-3xl font-extrabold">Dashboard Admin</h1>
            <p className="mt-2 text-sm text-slate-300">{adminEmail}</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="rounded-full bg-white/10 px-4 py-2 text-sm">
              <span className={connectionStatus === 'live' ? 'text-emerald-300' : 'text-amber-300'}>●</span>
              {' '}
              {connectionStatus === 'live' ? 'Realtime aktif' : 'Realtime terputus'}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold transition hover:bg-white/10"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Statistik laporan">
          {[
            ['Total laporan', counts.total, 'bg-sky-50 text-sky-700'],
            ['Menunggu', counts.pending, 'bg-amber-50 text-amber-700'],
            ['Diproses', counts.processing, 'bg-blue-50 text-blue-700'],
            ['Selesai', counts.completed, 'bg-emerald-50 text-emerald-700']
          ].map(([label, count, color]) => (
            <article key={label} className={`rounded-2xl p-5 shadow-sm ${color}`}>
              <p className="text-sm font-medium">{label}</p>
              <p className="mt-2 text-3xl font-extrabold">{count}</p>
            </article>
          ))}
        </section>

        <section ref={mapSectionRef} className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Peta Pengaduan Aktif</h2>
              <p className="mt-1 text-sm text-slate-500">
                Titik merah menunjukkan laporan Menunggu atau Diproses yang memiliki koordinat.
              </p>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-800">
              {activeMapReports.length} titik
            </span>
          </div>
          <div className="map-view mt-5 overflow-hidden rounded-2xl">
            <Suspense fallback={<div className="p-8 text-center text-slate-500">Memuat peta...</div>}>
              <HousingMap
                location={housingLocation}
                bounds={housingMapBounds}
                reports={activeMapReports}
                focusReportId={focusRequest.reportId}
                focusRequestVersion={focusRequest.version}
              />
            </Suspense>
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <h2 className="text-xl font-bold">Daftar Pengaduan Aktif</h2>
              <p className="mt-1 text-sm text-slate-500">
                Menampilkan laporan berstatus Menunggu atau Diproses.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_180px]">
              <label className="text-sm font-medium text-slate-600">
                Cari laporan
                <input
                  type="search"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Kode, judul, kategori, lokasi"
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Filter status
                <select
                  value={statusFilter}
                  onChange={event => setStatusFilter(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                >
                  {['Semua aktif', ...activeReportStatuses].map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {loadError && (
            <p className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">
              {loadError}
            </p>
          )}
          {actionError && (
            <p className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">
              {actionError}
            </p>
          )}
          {photoError && (
            <p className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">
              {photoError}
            </p>
          )}

          {loading ? (
            <p className="py-16 text-center text-slate-500">Memuat laporan...</p>
          ) : filteredReports.length === 0 ? (
            <p className="py-16 text-center text-slate-500">
              {activeReports.length === 0
                ? 'Tidak ada laporan Menunggu atau Diproses.'
                : 'Tidak ada laporan aktif yang cocok dengan pencarian.'}
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3 font-semibold">Laporan</th>
                    <th className="px-4 py-3 font-semibold">Kategori & lokasi</th>
                    <th className="px-4 py-3 font-semibold">Dikirim</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Foto</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.map(report => (
                    <tr
                      key={report.id}
                      className={`border-b border-slate-100 align-top last:border-0 ${selectedReportId === report.id ? 'bg-teal-50/60' : ''}`}
                    >
                      <td className="max-w-sm px-4 py-4">
                        <p className="text-xs font-semibold text-teal-700">{report.code}</p>
                        <button
                          type="button"
                          onClick={() => focusReport(report)}
                          disabled={report.latitude === null || report.longitude === null}
                          className="mt-1 text-left font-bold text-slate-800 hover:text-teal-700 disabled:cursor-not-allowed disabled:text-slate-400"
                          title={report.latitude === null || report.longitude === null ? 'Titik lokasi belum tersedia' : 'Tampilkan titik laporan di peta'}
                        >
                          {report.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => focusReport(report)}
                          disabled={report.latitude === null || report.longitude === null}
                          className="mt-2 block text-xs font-semibold text-teal-700 hover:text-teal-900 disabled:text-slate-400"
                        >
                          {report.latitude === null || report.longitude === null ? 'Lokasi belum tersedia' : 'Lihat titik di peta →'}
                        </button>
                        {report.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-slate-500">{report.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <p className="font-medium">{report.category}</p>
                        <p className="mt-1 text-slate-500">{report.location}</p>
                        {report.house_number && (
                          <p className="mt-1 font-medium text-slate-700">
                            Nomor rumah: {report.house_number}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-500">
                        {new Date(report.created_at).toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-4">
                        <label className="sr-only" htmlFor={`report-status-${report.id}`}>
                          Ubah status {report.code}
                        </label>
                        <select
                          id={`report-status-${report.id}`}
                          value={report.status}
                          disabled={savingReportId !== null}
                          onChange={event => void updateReportStatus(report, event.target.value)}
                          className={`rounded-full border-0 px-3 py-2 text-sm font-semibold outline-none disabled:opacity-60 ${statusStyles[report.status] ?? 'bg-slate-100 text-slate-700'}`}
                        >
                          {!reportStatuses.includes(report.status) && (
                            <option value={report.status}>{report.status}</option>
                          )}
                          {reportStatuses.map(status => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-4">
                        {report.photo_path ? (
                          <button
                            type="button"
                            onClick={() => void openReportPhoto(report)}
                            disabled={photoLoadingId !== null}
                            className="whitespace-nowrap rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
                          >
                            {photoLoadingId === report.id ? 'Memuat...' : 'Lihat foto'}
                          </button>
                        ) : (
                          <span className="whitespace-nowrap text-sm text-slate-400">
                            {report.photo_name ? 'Foto tidak tersimpan' : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      {photoPreview && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 p-4"
          onClick={event => {
            if (event.target === event.currentTarget) setPhotoPreview(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Foto pengaduan ${photoPreview.title}`}
            className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h2 className="font-bold text-slate-900">{photoPreview.title}</h2>
                <p className="truncate text-sm text-slate-500">{photoPreview.fileName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoPreview(null)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Tutup
              </button>
            </header>
            <div className="flex max-h-[75vh] justify-center bg-slate-100 p-3">
              <img
                src={photoPreview.url}
                alt={`Bukti foto: ${photoPreview.title}`}
                className="max-h-[70vh] max-w-full object-contain"
              />
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

export default AdminDashboard
