import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './lib/supabase'
import { SURABAYA_BOUNDS, SURABAYA_CENTER, SURABAYA_DISTRICTS } from './surabayaConfig.js'

const SurabayaMap = lazy(() => import('./SurabayaMap.jsx'))

const reportStatuses = ['Menunggu', 'Diproses', 'Selesai']
const activeReportStatuses = ['Menunggu', 'Diproses']

function csvCell(value) {
  const rawValue = String(value ?? '')
  const safeValue = /^[\s]*[=+\-@]/.test(rawValue) ? `'${rawValue}` : rawValue
  return `"${safeValue.replaceAll('"', '""')}"`
}

function exportReportsCsv(reports) {
  const headers = ['Kode laporan', 'Judul', 'Kategori', 'Kecamatan', 'Lokasi', 'Status', 'Moderasi peta', 'Tanggal dibuat', 'Catatan admin']
  const rows = reports.map(report => [
    report.code, report.title, report.category, report.district, report.location,
    report.status, report.public_map_review_status, report.created_at, report.admin_note
  ])
  const csv = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `laporcak-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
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
  const [savingNoteId, setSavingNoteId] = useState(null)
  const [savingReviewId, setSavingReviewId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('Semua aktif')
  const [categoryFilter, setCategoryFilter] = useState('Semua kategori')
  const [districtFilter, setDistrictFilter] = useState('Semua kecamatan')
  const [mapDistrictSelected, setMapDistrictSelected] = useState('')
  const [reviewFilter, setReviewFilter] = useState('Semua moderasi')
  const [fromDate, setFromDate] = useState('')
  const [realtimeNotice, setRealtimeNotice] = useState('')
  const [toDate, setToDate] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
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
        .select('id,code,title,category,location,district,description,status,admin_note,public_on_map,public_photo,public_map_review_status,latitude,longitude,photo_name,photo_path,created_at')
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
      }, payload => {
        if (!active) return
        if (payload.eventType === 'INSERT' && payload.new?.code) {
          setRealtimeNotice(`Laporan baru diterima: ${payload.new.code} — ${payload.new.title ?? 'Tanpa judul'}`)
        }
        void loadReports()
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
    completed: reports.filter(report => report.status === 'Selesai').length,
    mapReview: reports.filter(report => report.public_on_map && report.public_map_review_status === 'Menunggu Review').length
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
      district: report.district ?? '',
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
    const sourceReports = statusFilter === 'Semua aktif'
      ? activeReports
      : reports

    return sourceReports.filter(report => {
      const matchesStatus = statusFilter === 'Semua aktif'
        || statusFilter === 'Semua laporan'
        || report.status === statusFilter
      const matchesCategory = categoryFilter === 'Semua kategori' || report.category === categoryFilter
      const matchesDistrict = districtFilter === 'Semua kecamatan' || report.district === districtFilter
      const matchesReview = reviewFilter === 'Semua moderasi' || (report.public_map_review_status ?? 'Tidak Diajukan') === reviewFilter
      const reportDate = new Date(report.created_at)
      const startDate = fromDate ? new Date(`${fromDate}T00:00:00`) : null
      const endDate = toDate ? new Date(`${toDate}T23:59:59.999`) : null
      const matchesDate = (!startDate || reportDate >= startDate) && (!endDate || reportDate <= endDate)
      const matchesSearch = !normalizedSearch || [
        report.code,
        report.title,
        report.category,
        report.location,
        report.district,
        report.admin_note
      ].some(value => value?.toLowerCase().includes(normalizedSearch))

      return matchesStatus && matchesCategory && matchesDistrict && matchesReview && matchesDate && matchesSearch
    })
  }, [reports, activeReports, search, statusFilter, categoryFilter, districtFilter, reviewFilter, fromDate, toDate])

  const categories = useMemo(
    () => [...new Set(reports.map(report => report.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id')),
    [reports]
  )
  const pageSize = 10
  const pageCount = Math.max(1, Math.ceil(filteredReports.length / pageSize))
  const safePage = Math.min(currentPage, pageCount)
  const paginatedReports = filteredReports.slice((safePage - 1) * pageSize, safePage * pageSize)

  const categoryStats = useMemo(() => {
    const countsByCategory = new Map()
    reports.forEach(report => countsByCategory.set(report.category, (countsByCategory.get(report.category) ?? 0) + 1))
    return [...countsByCategory.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
  }, [reports])

  const districtStats = useMemo(() => SURABAYA_DISTRICTS
    .map(district => ({ ...district, count: reports.filter(report => report.district === district.name).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'id'))
    .slice(0, 5), [reports])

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

  const saveAdminNote = async (report, note) => {
    const normalizedNote = note.trim()
    if (normalizedNote.length > 1000) {
      setActionError('Catatan admin maksimal 1.000 karakter.')
      return
    }
    if ((report.admin_note ?? '') === normalizedNote || savingNoteId !== null) return

    setSavingNoteId(report.id)
    setActionError('')
    const { error } = await supabase
      .from('reports')
      .update({ admin_note: normalizedNote || null })
      .eq('id', report.id)
    setSavingNoteId(null)

    if (error) {
      setActionError(`Gagal menyimpan catatan ${report.code}: ${error.message}`)
      return
    }

    setReports(currentReports => currentReports.map(currentReport => (
      currentReport.id === report.id
        ? { ...currentReport, admin_note: normalizedNote || null }
        : currentReport
    )))
  }

  const updatePublicReviewStatus = async (report, reviewStatus) => {
    if (!report.public_on_map || savingReviewId !== null || report.public_map_review_status === reviewStatus) return

    setSavingReviewId(report.id)
    setActionError('')
    const { error } = await supabase.rpc('admin_review_public_map', {
      p_report_id: report.id,
      p_review_status: reviewStatus
    })
    setSavingReviewId(null)

    if (error) {
      setActionError(`Gagal memperbarui moderasi peta ${report.code}: ${error.message}`)
      return
    }

    setReports(currentReports => currentReports.map(currentReport => (
      currentReport.id === report.id
        ? { ...currentReport, public_map_review_status: reviewStatus }
        : currentReport
    )))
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
    <main className="admin-shell min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-6 py-7">
          <div>
            <div className="admin-brand-lockup"><span className="admin-brand-mark">LC</span><span><strong>LaporCak</strong><small>Portal Infrastruktur Surabaya</small></span></div>
            <p className="admin-eyebrow">PANEL ADMINISTRATOR</p>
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
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Statistik laporan">
          {[
            ['Total laporan', counts.total, 'bg-sky-50 text-sky-700'],
            ['Menunggu', counts.pending, 'bg-amber-50 text-amber-700'],
            ['Diproses', counts.processing, 'bg-blue-50 text-blue-700'],
            ['Selesai', counts.completed, 'bg-emerald-50 text-emerald-700'],
            ['Menunggu moderasi peta', counts.mapReview, 'bg-violet-50 text-violet-700']
          ].map(([label, count, color]) => (
            <article key={label} className={`rounded-2xl p-5 shadow-sm ${color}`}>
              <p className="text-sm font-medium">{label}</p>
              <p className="mt-2 text-3xl font-extrabold">{count}</p>
            </article>
          ))}
        </section>

        {realtimeNotice && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900" role="status">
            <span>{realtimeNotice}</span>
            <button type="button" onClick={() => setRealtimeNotice('')} className="font-bold">Tutup</button>
          </div>
        )}

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Ringkasan kategori</h2>
              <p className="mt-1 text-sm text-slate-500">Lima kategori dengan jumlah laporan terbanyak.</p>
            </div>
            <span className="text-sm font-semibold text-slate-500">{reports.length} laporan</span>
          </div>
          {categoryStats.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">Belum ada data kategori.</p>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {categoryStats.map(item => (
                <div key={item.category} className="rounded-xl bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-700">{item.category}</p>
                    <span className="text-lg font-extrabold text-teal-700">{item.count}</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-teal-600" style={{ width: `${Math.max(4, (item.count / Math.max(1, reports.length)) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Ringkasan kecamatan</h2>
              <p className="mt-1 text-sm text-slate-500">Lima kecamatan dengan jumlah laporan terbanyak.</p>
            </div>
            <span className="text-sm font-semibold text-slate-500">31 kecamatan terpantau</span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {districtStats.map(item => (
              <button key={item.name} type="button" onClick={() => { setDistrictFilter(item.name); setCurrentPage(1) }} className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-left transition hover:border-teal-200 hover:bg-teal-50">
                <div className="flex items-center justify-between gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <strong className="text-xl text-teal-800">{item.count}</strong>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-700">{item.name}</p>
              </button>
            ))}
          </div>
        </section>

        <section ref={mapSectionRef} className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Peta Laporan Aktif {mapDistrictSelected ? `· ${mapDistrictSelected}` : "· Seluruh Surabaya"}</h2>
              <p className="mt-1 text-sm text-slate-500">
                Titik berwarna menunjukkan laporan Menunggu atau Diproses di 31 kecamatan Surabaya.
              </p>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-800">
              {activeMapReports.length} titik
            </span>
          </div>
          <div className="map-view mt-5 overflow-hidden rounded-2xl">
            <Suspense fallback={<div className="p-8 text-center text-slate-500">Memuat peta...</div>}>
              <SurabayaMap
                location={SURABAYA_CENTER}
                bounds={SURABAYA_BOUNDS}
                reports={activeMapReports}
                selectedDistrict={mapDistrictSelected}
                onDistrictSelect={setMapDistrictSelected}
                focusReportId={focusRequest.reportId}
                focusRequestVersion={focusRequest.version}
              />
            </Suspense>
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <h2 className="text-xl font-bold">{statusFilter === 'Semua aktif' ? 'Daftar Laporan Aktif' : 'Daftar Semua Laporan'}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {statusFilter === 'Semua aktif' ? 'Menampilkan laporan Menunggu atau Diproses.' : 'Laporan dapat dicari dan difilter berdasarkan status.'}
              </p>
            </div>
            <div className="grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="text-sm font-medium text-slate-600">
                Cari laporan
                <input type="search" value={search} onChange={event => { setSearch(event.target.value); setCurrentPage(1) }} placeholder="Kode, judul, kategori, lokasi" className="mt-1 block w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Filter status
                <select value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setCurrentPage(1) }} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100">
                  {['Semua aktif', 'Semua laporan', ...reportStatuses].map(status => <option key={status} value={status}>{status}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-600">
                Filter kategori
                <select value={categoryFilter} onChange={event => { setCategoryFilter(event.target.value); setCurrentPage(1) }} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100">
                  <option value="Semua kategori">Semua kategori</option>
                  {categories.map(category => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-600">
                Filter kecamatan
                <select value={districtFilter} onChange={event => { setDistrictFilter(event.target.value); setCurrentPage(1) }} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                  <option value="Semua kecamatan">Semua kecamatan</option>
                  {SURABAYA_DISTRICTS.map(district => <option key={district.name} value={district.name}>{district.name}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-600">
                Filter moderasi peta
                <select value={reviewFilter} onChange={event => { setReviewFilter(event.target.value); setCurrentPage(1) }} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                  {['Semua moderasi', 'Menunggu Review', 'Disetujui', 'Ditolak', 'Tidak Diajukan'].map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-600">Tanggal dari
                <input type="date" value={fromDate} max={toDate || undefined} onChange={event => { setFromDate(event.target.value); setCurrentPage(1) }} className="mt-1 block w-full rounded-xl border border-slate-200 px-4 py-2.5" />
              </label>
              <label className="text-sm font-medium text-slate-600">Tanggal sampai
                <input type="date" value={toDate} min={fromDate || undefined} onChange={event => { setToDate(event.target.value); setCurrentPage(1) }} className="mt-1 block w-full rounded-xl border border-slate-200 px-4 py-2.5" />
              </label>
              <div className="flex flex-wrap items-end gap-2">
                <button type="button" onClick={() => exportReportsCsv(filteredReports)} disabled={filteredReports.length === 0} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">Ekspor CSV ({filteredReports.length})</button>
                <button type="button" onClick={() => { setSearch(''); setStatusFilter('Semua aktif'); setCategoryFilter('Semua kategori'); setDistrictFilter('Semua kecamatan'); setReviewFilter('Semua moderasi'); setFromDate(''); setToDate(''); setCurrentPage(1) }} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Reset filter</button>
              </div>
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
              {reports.length === 0
                ? 'Belum ada laporan yang masuk.'
                : statusFilter === 'Semua aktif' && activeReports.length === 0
                  ? 'Tidak ada laporan Menunggu atau Diproses.'
                  : 'Tidak ada laporan yang cocok dengan pencarian atau filter.'}
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[1320px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3 font-semibold">Laporan</th>
                    <th className="px-4 py-3 font-semibold">Kategori & lokasi</th>
                    <th className="px-4 py-3 font-semibold">Dikirim</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Catatan untuk warga</th>
                    <th className="px-4 py-3 font-semibold">Moderasi peta</th>
                    <th className="px-4 py-3 font-semibold">Foto</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedReports.map(report => (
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
                        <p className="mt-1 font-semibold text-slate-700">Kecamatan {report.district || 'Belum diisi'}</p>
                        <p className="mt-1 text-slate-500">{report.location}</p>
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
                      <td className="min-w-[250px] px-4 py-4">
                        <label className="sr-only" htmlFor={`admin-note-${report.id}`}>Catatan untuk {report.code}</label>
                        <textarea
                          id={`admin-note-${report.id}`}
                          key={`${report.id}-${report.admin_note ?? ''}`}
                          defaultValue={report.admin_note ?? ''}
                          maxLength={1000}
                          rows={3}
                          placeholder="Tulis perkembangan atau informasi untuk warga..."
                          className="w-full rounded-lg border border-slate-200 p-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                        />
                        <button
                          type="button"
                          disabled={savingNoteId !== null}
                          onClick={event => {
                            const value = event.currentTarget.parentElement.querySelector('textarea')?.value ?? ''
                            void saveAdminNote(report, value)
                          }}
                          className="mt-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800 disabled:opacity-50"
                        >
                          {savingNoteId === report.id ? 'Menyimpan...' : 'Simpan catatan'}
                        </button>
                      </td>
                      <td className="min-w-[190px] px-4 py-4">
                        {report.public_on_map ? (
                          <div className="space-y-2">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${report.public_map_review_status === 'Disetujui' ? 'bg-emerald-100 text-emerald-800' : report.public_map_review_status === 'Ditolak' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                              {report.public_map_review_status || 'Menunggu Review'}
                            </span>
                            <label className="sr-only" htmlFor={`map-review-${report.id}`}>Moderasi peta {report.code}</label>
                            <select id={`map-review-${report.id}`} value={report.public_map_review_status || 'Menunggu Review'} disabled={savingReviewId !== null} onChange={event => void updatePublicReviewStatus(report, event.target.value)} className="block w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-semibold disabled:opacity-60">
                              <option value="Menunggu Review">Menunggu Review</option>
                              <option value="Disetujui">Setujui tampil</option>
                              <option value="Ditolak">Tolak publikasi</option>
                            </select>
                          </div>
                        ) : (
                          <span className="text-sm text-slate-400">Tidak diajukan</span>
                        )}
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
          {!loading && filteredReports.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">Menampilkan {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredReports.length)} dari {filteredReports.length} laporan</p>
              <div className="flex items-center gap-2">
                <button type="button" disabled={safePage <= 1} onClick={() => setCurrentPage(page => Math.max(1, page - 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Sebelumnya</button>
                <span className="px-2 text-sm font-semibold text-slate-600">{safePage} / {pageCount}</span>
                <button type="button" disabled={safePage >= pageCount} onClick={() => setCurrentPage(page => Math.min(pageCount, page + 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Berikutnya</button>
              </div>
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
            aria-label={`Foto laporan ${photoPreview.title}`}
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
