import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { setAuthSessionPersistence, supabase } from './lib/supabase'

const AdminDashboard = lazy(() => import('./AdminDashboard.jsx'))
const HousingMap = lazy(() => import('./HousingMap.jsx'))

// Angka yang menghitung naik saat masuk layar
function CountUp({ to, duration = 1400, suffix = '' }) {
  const ref = useRef(null)
  const [val, setVal] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      io.disconnect()
      const start = performance.now()
      const tick = (now) => {
        const p = Math.min((now - start) / duration, 1)
        const eased = 1 - Math.pow(1 - p, 3)
        setVal(Math.round(to * eased))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, { threshold: 0.4 })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [to, duration])

  return <span ref={ref}>{val}{suffix}</span>
}

const kategoriList = [
  'Infrastruktur', 'Lingkungan', 'Keamanan', 'Fasilitas Umum',
  'Pelayanan Publik', 'Sosial', 'Kebersihan', 'Penerangan Jalan'
]

const housingLocation = {
  latitude: -7.3146051,
  longitude: 112.721242
}

const housingMapBounds = [
  [-7.3160937, 112.7204078],
  [-7.3121935, 112.7222988]
]

const reportImageExtensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
}
const maxReportImageSize = 5 * 1024 * 1024

function App() {
  const [halaman, setHalaman] = useState('beranda')
  const [menu, setMenu] = useState('dashboard')
  const [nama, setNama] = useState('Warga LaporWarga')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [authLoading, setAuthLoading] = useState(false)
  const [user, setUser] = useState(null)
  const [userRole, setUserRole] = useState(null)
  const [userRoleError, setUserRoleError] = useState('')
  const [laporan, setLaporan] = useState([])
  const [reportSummary, setReportSummary] = useState(null)
  const [summaryLiveStatus, setSummaryLiveStatus] = useState('connecting')
  const [summaryError, setSummaryError] = useState('')
  const [mapReports, setMapReports] = useState([])
  const [mapLiveStatus, setMapLiveStatus] = useState('connecting')
  const [mapLoadError, setMapLoadError] = useState('')
  const [mapRealtimeError, setMapRealtimeError] = useState('')
  const [mapFocusRequest, setMapFocusRequest] = useState({ reportId: null, version: 0 })
  const mapSectionRef = useRef(null)
  const [selectedLocation, setSelectedLocation] = useState(null)
  const [locationPickerFeedback, setLocationPickerFeedback] = useState('')
  const [scrolled, setScrolled] = useState(false)

  const [form, setForm] = useState({
    judul: '',
    kategori: '',
    lokasi: '',
    nomorRumah: '',
    deskripsi: '',
    tampilkanDiPeta: false
  })

  const [foto, setFoto] = useState(null)
  const [detail, setDetail] = useState(null)

  // AUTH
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null
      setUser(sessionUser)
      if (sessionUser?.user_metadata?.full_name) {
        setNama(sessionUser.user_metadata.full_name)
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user ?? null
      setUser(sessionUser)
      if (sessionUser?.user_metadata?.full_name) {
        setNama(sessionUser.user_metadata.full_name)
      }
      if (!sessionUser) {
        setUserRole(null)
        setUserRoleError('')
        setHalaman('beranda')
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) return

    let active = true
    const checkRole = async () => {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle()

      if (!active) return
      if (error) {
        setUserRole(null)
        setUserRoleError(`Gagal memeriksa akses akun: ${error.message}`)
        return
      }

      const role = data?.role ?? 'warga'
      setUserRole(role)
      setUserRoleError('')
      if (role === 'admin') {
        setHalaman(currentPage => (
          currentPage === 'beranda' || currentPage === 'dashboard' ? 'admin' : currentPage
        ))
      }
    }

    void checkRole()
    return () => {
      active = false
    }
  }, [user])

  // MUAT LAPORAN
  useEffect(() => {
    if (!user) {
      setLaporan([])
      return
    }

    const muatLaporan = async () => {
      const { data, error } = await supabase
        .from('reports')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) {
        alert(`Gagal memuat laporan: ${error.message}`)
        return
      }

      setLaporan((data ?? []).map((item) => ({
        id: item.code,
        judul: item.title,
        kategori: item.category,
        tanggal: new Date(item.created_at).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }),
        status: item.status,
        lokasi: item.location,
        nomorRumah: item.house_number,
        deskripsi: item.description,
        foto: item.photo_name,
        latitude: item.latitude,
        longitude: item.longitude,
        tampilkanDiPeta: item.public_on_map
      })))
    }

    muatLaporan()
  }, [user])

  useEffect(() => {
    let active = true
    let eventRevision = 0

    const muatRingkasan = async () => {
      const currentRevision = eventRevision
      const { data, error } = await supabase
        .from('report_summary')
        .select('total_count,processing_count,completed_count,pending_count')
        .eq('id', true)
        .maybeSingle()

      if (!active || currentRevision !== eventRevision) return
      if (error) {
        setSummaryError(`Gagal memuat ringkasan pengaduan: ${error.message}`)
        setSummaryLiveStatus('error')
        return
      }
      if (!data) {
        setSummaryError('Ringkasan pengaduan belum tersedia. Jalankan SQL terbaru dari supabase-schema.sql.')
        setSummaryLiveStatus('error')
        return
      }

      setReportSummary({
        total_count: Number(data.total_count),
        processing_count: Number(data.processing_count),
        completed_count: Number(data.completed_count),
        pending_count: Number(data.pending_count)
      })
      setSummaryError('')
    }

    const channel = supabase
      .channel('public-report-summary')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'report_summary'
      }, payload => {
        if (!active) return
        eventRevision += 1
        if (payload.eventType === 'DELETE') {
          setReportSummary(null)
          return
        }

        const summary = payload.new
        setReportSummary({
          total_count: Number(summary.total_count),
          processing_count: Number(summary.processing_count),
          completed_count: Number(summary.completed_count),
          pending_count: Number(summary.pending_count)
        })
        setSummaryError('')
      })
      .subscribe(status => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          setSummaryLiveStatus('live')
          void muatRingkasan()
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setSummaryLiveStatus('error')
          setSummaryError('Koneksi pembaruan ringkasan terputus. Muat ulang halaman untuk mencoba kembali.')
        }
      })

    void muatRingkasan()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    let active = true

    const muatLaporanPublik = async () => {
      const { data, error } = await supabase
        .from('report_map_entries')
        .select('report_id,code,title,category,location,description,status,latitude,longitude,created_at')
        .neq('status', 'Selesai')
        .order('created_at', { ascending: false })

      if (!active) return
      if (error) {
        setMapLoadError(`Gagal memuat peta pengaduan: ${error.message}`)
        setMapLiveStatus('error')
        return
      }

      setMapLoadError('')
      setMapReports(currentReports => {
        const reportsById = new Map((data ?? []).map(report => [report.report_id, report]))
        currentReports.forEach(report => reportsById.set(report.report_id, report))
        return [...reportsById.values()].sort(
          (first, second) => new Date(second.created_at) - new Date(first.created_at)
        )
      })
    }

    const channel = supabase
      .channel('public-report-map')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'report_map_entries'
      }, payload => {
        if (!active) return
        const reportId = payload.eventType === 'DELETE'
          ? payload.old.report_id
          : payload.new.report_id

        setMapReports(currentReports => {
          const nextReports = currentReports.filter(report => report.report_id !== reportId)
          if (payload.eventType === 'DELETE' || payload.new.status === 'Selesai') return nextReports
          return [payload.new, ...nextReports].sort(
            (first, second) => new Date(second.created_at) - new Date(first.created_at)
          )
        })
      })
      .subscribe(status => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          setMapLiveStatus('live')
          setMapRealtimeError('')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setMapLiveStatus('error')
          setMapRealtimeError('Koneksi pembaruan langsung terputus. Muat ulang halaman untuk mencoba kembali.')
        }
      })
    void muatLaporanPublik()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  // EFEK SCROLL: progress bar, navbar, parallax
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
        const max = document.documentElement.scrollHeight - window.innerHeight
        const root = document.documentElement.style
        root.setProperty('--scroll-progress', max > 0 ? String(y / max) : '0')
        root.setProperty('--parallax', `${Math.min(y, 900)}`)
        setScrolled(y > 24)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // REVEAL SAAT SCROLL
  useEffect(() => {
    const els = document.querySelectorAll('.reveal:not(.is-visible)')
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          io.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [halaman, menu, laporan.length, detail])

  // Kembali ke atas saat ganti halaman
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [halaman])

  const ubahForm = (e) => {
    const { name, type, value, checked } = e.target
    setForm(currentForm => ({
      ...currentForm,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const pilihTitikLokasi = coordinates => {
    setSelectedLocation(coordinates)
    setLocationPickerFeedback(
      coordinates ? '' : 'Titik harus berada di dalam batas perumahan Royal Ketintang Regency.'
    )
  }

  const focusPublicReport = report => {
    setMapFocusRequest(currentRequest => ({
      reportId: report.report_id,
      version: currentRequest.version + 1
    }))
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const kirimLaporan = async (e) => {
    e.preventDefault()

    if (!user) {
      alert('Silakan masuk terlebih dahulu.')
      setHalaman('login')
      return
    }

    if (!selectedLocation) {
      setLocationPickerFeedback('Pilih titik lokasi kejadian pada peta.')
      return
    }

    const reportCode = `LW-${String(Date.now()).slice(-6)}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    const photoPath = foto
      ? `${user.id}/${reportCode}.${reportImageExtensions[foto.type]}`
      : null

    if (foto) {
      const { error: uploadError } = await supabase.storage
        .from('report-photos')
        .upload(photoPath, foto, {
          cacheControl: '3600',
          contentType: foto.type,
          upsert: false
        })

      if (uploadError) {
        alert(`Gagal mengunggah foto: ${uploadError.message}`)
        return
      }
    }

    const { error } = await supabase.from('reports').insert({
      code: reportCode,
      user_id: user.id,
      title: form.judul,
      category: form.kategori,
      location: form.lokasi,
      house_number: form.nomorRumah.trim() || null,
      description: form.deskripsi,
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
      public_on_map: form.tampilkanDiPeta,
      status: 'Menunggu',
      photo_name: foto?.name ?? null,
      photo_path: photoPath
    })

    if (error) {
      if (photoPath) {
        const { error: cleanupError } = await supabase.storage
          .from('report-photos')
          .remove([photoPath])

        if (cleanupError) {
          alert(`Gagal menyimpan laporan: ${error.message}. Foto sementara juga gagal dihapus: ${cleanupError.message}`)
          return
        }
      }
      alert(`Gagal menyimpan laporan: ${error.message}`)
      return
    }

    void supabase.functions.invoke('notify-whatsapp', {
      body: {
        event: 'report_created',
        report_code: reportCode
      }
    })

    setForm({
      judul: '',
      kategori: '',
      lokasi: '',
      nomorRumah: '',
      deskripsi: '',
      tampilkanDiPeta: false
    })
    setFoto(null)
    setSelectedLocation(null)
    setLocationPickerFeedback('')
    setMenu('riwayat')
    alert('Pengaduan berhasil ditambahkan!')

    // muat ulang daftar laporan
    const { data } = await supabase
      .from('reports')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (data) {
      setLaporan(data.map((item) => ({
        id: item.code,
        judul: item.title,
        kategori: item.category,
        tanggal: new Date(item.created_at).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }),
        status: item.status,
        lokasi: item.location,
        nomorRumah: item.house_number,
        deskripsi: item.description,
        foto: item.photo_name,
        latitude: item.latitude,
        longitude: item.longitude,
        tampilkanDiPeta: item.public_on_map
      })))
    }
  }

  const masukDashboard = () => {
    setHalaman('dashboard')
    setMenu('dashboard')
  }

  const statusWarna = (status) => {
    if (status === 'Selesai') return 'bg-emerald-100 text-emerald-700'
    if (status === 'Diproses') return 'bg-sky-100 text-sky-700'
    return 'bg-amber-100 text-amber-700'
  }

  const progressBar = (
    <div className="scroll-progress" aria-hidden="true">
      <span />
    </div>
  )

  // LOGIN DAN REGISTRASI
  if (halaman === 'login' || halaman === 'register') {
    const isLogin = halaman === 'login'

    return (
      <div className="auth-page min-h-screen flex items-center justify-center p-5">
        <div className="aurora" aria-hidden="true">
          <i className="blob blob-a" />
          <i className="blob blob-b" />
          <i className="blob blob-c" />
        </div>

        <div className="auth-card bg-white/90 w-full max-w-md rounded-3xl p-8">
          <button
            onClick={() => setHalaman('beranda')}
            className="text-teal-700 font-semibold text-sm mb-8"
          >
            ← Kembali ke Beranda
          </button>

          <div className="text-center mb-8">
            <div className="brand-mark mx-auto text-white w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold">
              LW
            </div>

            <h1 className="text-2xl font-bold mt-4">
              {isLogin ? 'Selamat Datang!' : 'Buat Akun Baru'}
            </h1>

            <p className="text-slate-500 text-sm mt-2">
              {isLogin
                ? 'Masuk ke akun LaporWarga Anda'
                : 'Daftar untuk menggunakan layanan LaporWarga'}
            </p>
          </div>

          <form
            className="space-y-5"
            onSubmit={async (e) => {
              e.preventDefault()
              if (authLoading) return

              setAuthLoading(true)
              const normalizedEmail = email.trim().toLowerCase()

              try {
                if (!isLogin) {
                  const { data, error } = await supabase.auth.signUp({
                    email: normalizedEmail,
                    password,
                    options: { data: { full_name: nama } }
                  })

                  if (error) {
                    if (error.code === 'over_email_send_rate_limit') {
                      alert('Batas pengiriman email verifikasi Supabase tercapai. Tunggu sebelum mencoba lagi, atau atur SMTP khusus di Supabase.')
                    } else {
                      alert(`Gagal mendaftar: ${error.message} (${error.code ?? error.status})`)
                    }
                    return
                  }

                  if (data.session) {
                    masukDashboard()
                    alert('Pendaftaran berhasil. Anda sudah masuk.')
                  } else {
                    setHalaman('login')
                    alert('Pendaftaran berhasil. Silakan periksa email Anda untuk verifikasi.')
                  }
                } else {
                  setAuthSessionPersistence(rememberMe)
                  const { data: sessionData, error } = await supabase.auth.signInWithPassword({
                    email: normalizedEmail,
                    password
                  })

                  if (error) {
                    alert(`Gagal masuk: ${error.message}`)
                    return
                  }

                  const { data: roleData, error: roleError } = await supabase
                    .from('user_roles')
                    .select('role')
                    .eq('user_id', sessionData.user.id)
                    .maybeSingle()

                  if (roleError) {
                    alert(`Login berhasil, tetapi gagal memeriksa akses akun: ${roleError.message}`)
                    masukDashboard()
                    return
                  }

                  const role = roleData?.role ?? 'warga'
                  setUserRole(role)
                  setUserRoleError('')
                  if (role === 'admin') {
                    setHalaman('admin')
                  } else {
                    masukDashboard()
                  }
                }
              } finally {
                setAuthLoading(false)
              }
            }}
          >
            {!isLogin && (
              <div>
                <label className="block text-sm font-semibold mb-2">Nama Lengkap</label>
                <input
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none bg-white"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold mb-2">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoCapitalize="none"
                autoComplete="email"
                spellCheck={false}
                placeholder="nama@email.com"
                className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none bg-white"
              />
            </div>

            {isLogin && (
              <label className="remember-me">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Ingat saya</span>
              </label>
            )}

            <button
              disabled={authLoading}
              className="btn-primary w-full text-white py-3 rounded-xl font-bold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {authLoading ? 'Memproses...' : isLogin ? 'Masuk' : 'Daftar Sekarang'}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-7">
            {isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'}
            <button
              onClick={() => setHalaman(isLogin ? 'register' : 'login')}
              className="text-teal-700 font-bold ml-2"
            >
              {isLogin ? 'Daftar' : 'Masuk'}
            </button>
          </p>

          <p className="text-xs text-center text-slate-400 mt-5">
            Autentikasi terhubung ke Supabase.
          </p>
        </div>
      </div>
    )
  }

  // DASHBOARD WARGA
  if (halaman === 'admin') {
    if (!user || userRole !== 'admin') {
      return (
        <main className="min-h-screen bg-slate-50 px-6 py-24 text-center">
          <h1 className="text-2xl font-bold">Akses admin diperlukan</h1>
          <p className="mx-auto mt-3 max-w-xl text-slate-600">
            {userRoleError || 'Akun ini belum memiliki role admin.'}
          </p>
          <button
            type="button"
            onClick={() => setHalaman(user ? 'dashboard' : 'login')}
            className="btn-primary mt-6 rounded-xl px-5 py-3 font-semibold text-white"
          >
            {user ? 'Kembali ke dashboard warga' : 'Masuk'}
          </button>
        </main>
      )
    }

    return (
      <Suspense fallback={<div className="p-8 text-center">Memuat dashboard admin...</div>}>
        <AdminDashboard
          adminEmail={user.email}
          onSignOut={async () => {
            const { error } = await supabase.auth.signOut()
            if (error) {
              alert(`Gagal keluar: ${error.message}`)
              return
            }
            setHalaman('beranda')
          }}
        />
      </Suspense>
    )
  }

  if (halaman === 'dashboard') {
    const total = laporan.length
    const menunggu = laporan.filter((x) => x.status === 'Menunggu').length
    const diproses = laporan.filter((x) => x.status === 'Diproses').length
    const selesai = laporan.filter((x) => x.status === 'Selesai').length

    return (
      <div className="dashboard-shell min-h-screen flex flex-col md:flex-row">
        {progressBar}

        {/* SIDEBAR */}
        <aside className="dashboard-sidebar w-full md:w-64 bg-white/90 border-r border-slate-200 p-5 md:min-h-screen md:sticky md:top-0 md:h-screen">
          <div className="flex items-center gap-3 mb-10">
            <div className="brand-mark text-white w-11 h-11 rounded-xl flex items-center justify-center font-bold text-xl">
              LW
            </div>
            <div>
              <h1 className="font-bold text-xl text-slate-900">LaporWarga</h1>
              <p className="text-xs text-slate-500">Portal Warga</p>
            </div>
          </div>

          <p className="text-xs font-bold text-slate-400 mb-3 tracking-widest">MENU UTAMA</p>

          <div className="space-y-2">
            {[
              ['dashboard', '🏠', 'Dashboard'],
              ['buat', '📝', 'Buat Pengaduan'],
              ['riwayat', '📋', 'Riwayat Laporan'],
              ['profil', '👤', 'Profil Saya']
            ].map(([id, icon, label]) => (
              <button
                key={id}
                onClick={() => {
                  setMenu(id)
                  setDetail(null)
                }}
                className={`menu-item w-full text-left px-4 py-3 rounded-xl font-medium flex gap-3 ${
                  menu === id ? 'menu-active text-white' : 'text-slate-600 hover:bg-teal-50'
                }`}
              >
                <span>{icon}</span>
                {label}
              </button>
            ))}
          </div>

          <div className="mt-10 border-t pt-5">
            <button
              onClick={async () => {
                await supabase.auth.signOut()
                setHalaman('beranda')
              }}
              className="w-full text-left px-4 py-3 text-red-600 hover:bg-red-50 rounded-xl"
            >
              ↪ Keluar
            </button>
          </div>
        </aside>

        {/* KONTEN */}
        <main key={menu} className="dashboard-main flex-1 p-5 md:p-10 overflow-hidden">
          {/* HEADER */}
          <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
            <div>
              <p className="text-sm text-slate-500">Portal Pengaduan Masyarakat</p>
              <h2 className="text-2xl md:text-3xl font-bold mt-1 tracking-tight">
                {menu === 'dashboard' && 'Dashboard'}
                {menu === 'buat' && 'Buat Pengaduan'}
                {menu === 'riwayat' && 'Riwayat Laporan'}
                {menu === 'profil' && 'Profil Saya'}
              </h2>
            </div>

            <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-2 shadow-sm">
              <div className="avatar w-10 h-10 rounded-full text-white flex items-center justify-center font-bold">
                {nama.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-sm">{nama}</p>
                <p className="text-xs text-slate-500">Warga</p>
              </div>
            </div>
          </div>

          {/* DASHBOARD */}
          {menu === 'dashboard' && (
            <>
              <div className="dashboard-hero reveal rounded-3xl p-8 md:p-10 text-white mb-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Halo, {nama}! 👋</h3>
                <p className="text-teal-50/80 mt-2 max-w-md">
                  Sampaikan laporan dan ikut membangun lingkungan yang lebih baik.
                </p>
                <button
                  onClick={() => setMenu('buat')}
                  className="btn-light mt-6 bg-white text-slate-900 px-5 py-3 rounded-xl font-bold"
                >
                  + Buat Pengaduan
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
                {[
                  ['Total Laporan', total, '📋', 'bg-sky-50'],
                  ['Menunggu', menunggu, '⏳', 'bg-amber-50'],
                  ['Diproses', diproses, '🔧', 'bg-indigo-50'],
                  ['Selesai', selesai, '✅', 'bg-emerald-50']
                ].slice(0, 3).map(([label, angka, icon, warna], i) => (
                  <div
                    key={label}
                    className="reveal"
                    style={{ '--d': `${i * 100}ms` }}
                  >
                    <div className="dashboard-stat-card bg-white rounded-2xl p-6">
                      <div className={`w-12 h-12 ${warna} rounded-xl flex items-center justify-center text-2xl`}>
                        {icon}
                      </div>
                      <p className="text-slate-500 text-sm mt-4">{label}</p>
                      <h3 className="text-3xl font-bold mt-1">
                        <CountUp to={angka} duration={900} />
                      </h3>
                    </div>
                  </div>
                ))}
              </div>

              <div className="dashboard-panel reveal bg-white rounded-2xl p-6">
                <div className="flex justify-between items-center mb-5">
                  <h3 className="font-bold text-lg">Laporan Terbaru</h3>
                  <button
                    onClick={() => setMenu('riwayat')}
                    className="text-teal-700 text-sm font-semibold"
                  >
                    Lihat Semua →
                  </button>
                </div>

                {laporan.length === 0 && (
                  <p className="text-slate-400 text-sm py-6 text-center">
                    Belum ada laporan. Yuk buat pengaduan pertamamu!
                  </p>
                )}

                {laporan.slice(0, 3).map((item) => (
                  <div key={item.id} className="row-hover border-t py-4 flex flex-wrap justify-between gap-3">
                    <div>
                      <p className="font-semibold">{item.judul}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {item.id} · {item.tanggal}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold h-fit ${statusWarna(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* FORM PENGADUAN */}
          {menu === 'buat' && (
            <div className="dashboard-panel reveal bg-white rounded-2xl p-6 md:p-8 max-w-3xl">
              <div className="mb-7">
                <h3 className="text-xl font-bold">Formulir Pengaduan</h3>
                <p className="text-sm text-slate-500 mt-2">
                  Isi informasi laporan dengan jelas dan benar.
                </p>
              </div>

              <form onSubmit={kirimLaporan} className="space-y-5">
                <div>
                  <label className="block font-semibold text-sm mb-2">Judul Pengaduan</label>
                  <input
                    name="judul"
                    value={form.judul}
                    onChange={ubahForm}
                    required
                    placeholder="Contoh: Jalan rusak di RT 03"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Kategori Pengaduan</label>
                  <select
                    name="kategori"
                    value={form.kategori}
                    onChange={ubahForm}
                    required
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-white outline-none"
                  >
                    <option value="">Pilih kategori</option>
                    <option>Infrastruktur</option>
                    <option>Lingkungan</option>
                    <option>Keamanan</option>
                    <option>Fasilitas Umum</option>
                    <option>Pelayanan Publik</option>
                    <option>Sosial</option>
                    <option>Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Alamat atau Patokan Lokasi</label>
                  <input
                    name="lokasi"
                    value={form.lokasi}
                    onChange={ubahForm}
                    required
                    placeholder="Contoh: Jalan Royal Ketintang, dekat pos satpam"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2" htmlFor="nomor-rumah">
                    Nomor Rumah (Opsional)
                  </label>
                  <input
                    id="nomor-rumah"
                    name="nomorRumah"
                    value={form.nomorRumah}
                    onChange={ubahForm}
                    maxLength={40}
                    placeholder="Isi jika pengaduan berkaitan dengan rumah"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Nomor rumah hanya dapat dilihat oleh Anda dan admin.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Titik Lokasi Kejadian</label>
                  <p className="text-sm text-slate-500 mb-3">
                    Klik lokasi kejadian pada peta. Titik harus berada di dalam Royal Ketintang Regency.
                  </p>
                  <div className="report-location-picker">
                    <Suspense fallback={<div className="map-loading">Memuat peta...</div>}>
                      <HousingMap
                        location={housingLocation}
                        bounds={housingMapBounds}
                        picker
                        selectedLocation={selectedLocation}
                        onLocationSelect={pilihTitikLokasi}
                      />
                    </Suspense>
                  </div>
                  {selectedLocation ? (
                    <p className="text-sm text-emerald-700 mt-2" role="status">
                      Titik dipilih: {selectedLocation.latitude.toFixed(6)}, {selectedLocation.longitude.toFixed(6)}
                    </p>
                  ) : (
                    <p className={locationPickerFeedback ? 'text-sm text-red-600 mt-2' : 'text-sm text-slate-500 mt-2'} role="status">
                      {locationPickerFeedback || 'Belum ada titik lokasi yang dipilih.'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Deskripsi Pengaduan</label>
                  <textarea
                    name="deskripsi"
                    value={form.deskripsi}
                    onChange={ubahForm}
                    required
                    rows="5"
                    placeholder="Jelaskan permasalahan yang ingin dilaporkan..."
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Foto Bukti (Opsional)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const selectedFile = e.target.files?.[0] ?? null
                      if (selectedFile && !reportImageExtensions[selectedFile.type]) {
                        alert('Pilih foto berformat JPG, PNG, atau WebP.')
                        e.target.value = ''
                        setFoto(null)
                        return
                      }
                      if (selectedFile && selectedFile.size > maxReportImageSize) {
                        alert('Ukuran foto maksimal 5 MB.')
                        e.target.value = ''
                        setFoto(null)
                        return
                      }
                      setFoto(selectedFile)
                    }}
                    className="w-full border border-dashed border-slate-300 rounded-xl p-3 text-sm bg-slate-50"
                  />
                  <p className="text-xs text-slate-400 mt-2">
                    JPG, PNG, atau WebP maksimal 5 MB. Foto tersimpan privat dan hanya dapat dilihat pengirim serta admin.
                  </p>
                  {foto && (
                    <p className="text-sm text-emerald-700 mt-2">File dipilih: {foto.name}</p>
                  )}
                </div>

                <label className="public-map-consent">
                  <input
                    type="checkbox"
                    name="tampilkanDiPeta"
                    checked={form.tampilkanDiPeta}
                    onChange={ubahForm}
                  />
                  <span>
                    <strong>Tampilkan di peta publik secara real-time</strong>
                    <span>
                      Lokasi, judul, kategori, dan keterangan dapat dilihat semua pengunjung. Jangan sertakan data pribadi.
                    </span>
                  </span>
                </label>

                <div className="flex flex-wrap gap-3 pt-3">
                  <button
                    type="submit"
                    className="btn-primary text-white px-6 py-3 rounded-xl font-bold"
                  >
                    Kirim Pengaduan
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenu('dashboard')}
                    className="border border-slate-200 px-6 py-3 rounded-xl font-semibold bg-white"
                  >
                    Batal
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* RIWAYAT */}
          {menu === 'riwayat' && (
            <div className="dashboard-panel reveal bg-white rounded-2xl p-6">
              <h3 className="font-bold text-lg mb-5">Daftar Pengaduan Saya</h3>

              {laporan.length === 0 ? (
                <p className="text-slate-500 py-8 text-center">Belum ada laporan.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="p-4">ID Laporan</th>
                        <th className="p-4">Judul</th>
                        <th className="p-4">Tanggal</th>
                        <th className="p-4">Status</th>
                        <th className="p-4">Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {laporan.map((item) => (
                        <tr key={item.id} className="row-hover border-t">
                          <td className="p-4 font-semibold">{item.id}</td>
                          <td className="p-4">{item.judul}</td>
                          <td className="p-4 whitespace-nowrap">{item.tanggal}</td>
                          <td className="p-4">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusWarna(item.status)}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="p-4">
                            <button
                              onClick={() => setDetail(item)}
                              className="text-teal-700 font-semibold"
                            >
                              Lihat
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {detail && (
                <div className="detail-pop mt-6 bg-teal-50 rounded-xl p-5">
                  <div className="flex justify-between gap-3">
                    <h4 className="font-bold">Detail {detail.id}</h4>
                    <button onClick={() => setDetail(null)} className="text-slate-500">✕</button>
                  </div>
                  <p className="mt-3 font-semibold">{detail.judul}</p>
                  <p className="text-sm mt-2">Kategori: {detail.kategori}</p>
                  <p className="text-sm mt-2">Lokasi: {detail.lokasi}</p>
                  {detail.nomorRumah && (
                    <p className="text-sm mt-2">Nomor rumah: {detail.nomorRumah}</p>
                  )}
                  <p className="text-sm mt-2">Deskripsi: {detail.deskripsi || 'Data contoh'}</p>
                  <p className="text-sm mt-2">Status: {detail.status}</p>
                  <p className="text-xs text-slate-500 mt-2">Tanggal: {detail.tanggal}</p>
                </div>
              )}
            </div>
          )}

          {/* PROFIL */}
          {menu === 'profil' && (
            <div className="dashboard-panel reveal bg-white rounded-2xl p-6 max-w-2xl">
              <div className="flex items-center gap-4 mb-8">
                <div className="avatar w-16 h-16 text-white rounded-full flex items-center justify-center text-2xl font-bold">
                  {nama.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-xl">{nama}</h3>
                  <p className="text-sm text-slate-500">Akun Warga</p>
                </div>
              </div>

              <label className="block text-sm font-semibold mb-2">Nama Lengkap</label>
              <input
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-4 py-3"
              />

              <p className="text-xs text-slate-400 mt-3">
                Perubahan ini hanya tersimpan sementara di tampilan aplikasi.
              </p>

              <button
                onClick={() => alert('Profil diperbarui pada tampilan.')}
                className="btn-primary mt-6 text-white px-6 py-3 rounded-xl font-semibold"
              >
                Simpan Profil
              </button>
            </div>
          )}
        </main>
      </div>
    )
  }

  // BERANDA
  return (
    <div className="site-shell min-h-screen text-slate-800">
      {progressBar}

      <nav className={`site-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="site-nav-inner max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="brand-mark text-white w-11 h-11 rounded-xl flex items-center justify-center font-bold text-xl">
              LW
            </div>
            <div>
              <h1 className="font-bold text-xl text-slate-900 tracking-tight">LaporWarga</h1>
              <p className="text-xs text-slate-500">Pelayanan Pengaduan Masyarakat</p>
            </div>
          </div>

          <div className="site-links hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#beranda">Beranda</a>
            <a href="#layanan">Layanan</a>
            <a href="#peta">Peta</a>
            <a href="#cara-kerja">Cara Kerja</a>
            <a href="#statistik">Statistik</a>
            <a href="#tentang">Tentang</a>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setHalaman('login')}
              className="nav-login px-4 py-2 text-slate-700 font-semibold rounded-xl"
            >
              Masuk
            </button>
            <button
              onClick={() => setHalaman('register')}
              className="nav-signup btn-primary px-5 py-2 text-white rounded-xl font-semibold"
            >
              Daftar
            </button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section id="beranda" className="hero-section">
        <div className="aurora" aria-hidden="true">
          <i className="blob blob-a" />
          <i className="blob blob-b" />
          <i className="blob blob-c" />
        </div>
        <div className="hero-grid" aria-hidden="true" />

        <div className="hero-inner max-w-7xl mx-auto px-6 py-24 grid md:grid-cols-2 gap-14 items-center">
          <div className="hero-copy">
            <span className="hero-badge px-4 py-2 rounded-full text-sm">
              Platform Pengaduan Masyarakat
            </span>

            <h2 className="hero-title text-4xl md:text-5xl xl:text-6xl font-extrabold leading-[1.05] mt-7">
              Suarakan Aspirasi,
              <br />
              <span className="gradient-text">Bangun Desa</span> Lebih Baik.
            </h2>

            <p className="hero-description mt-6 leading-relaxed max-w-lg text-lg">
              Laporkan permasalahan di lingkungan desa dengan mudah,
              transparan, dan dapat dipantau langsung melalui LaporWarga.
            </p>

            <div className="flex flex-wrap gap-3 mt-9">
              <button
                onClick={() => setHalaman('login')}
                className="hero-cta bg-white text-slate-900 px-7 py-3.5 rounded-xl font-bold"
              >
                Buat Pengaduan →
              </button>
              <a href="#cara-kerja" className="hero-ghost px-7 py-3.5 rounded-xl font-semibold">
                Lihat Cara Kerja
              </a>
            </div>

            <div className="hero-trust mt-10 flex items-center gap-3 text-sm">
              <span className="pulse-dot" />
              Laporan dipantau secara transparan, real-time.
            </div>
          </div>

          <div className="summary-card glass-card rounded-3xl p-7 text-slate-800">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">Ringkasan Pengaduan</h3>
              <span className="live-chip">
                ● {summaryLiveStatus === 'live' ? 'Live' : summaryLiveStatus === 'error' ? 'Terputus' : 'Memuat'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                [reportSummary?.total_count, 'Total Laporan', 'bg-sky-50 text-sky-700'],
                [reportSummary?.processing_count, 'Diproses', 'bg-indigo-50 text-indigo-700'],
                [reportSummary?.completed_count, 'Selesai', 'bg-emerald-50 text-emerald-700'],
                [reportSummary?.pending_count, 'Menunggu', 'bg-amber-50 text-amber-700']
              ].map(([angka, label, warna]) => (
                <div key={label} className={`summary-stat ${warna} p-5 rounded-2xl`}>
                  <p className="text-sm">{label}</p>
                  <h3 className="text-3xl font-bold mt-2">
                    {angka === undefined ? '—' : <CountUp to={angka} />}
                  </h3>
                </div>
              ))}
            </div>
            {summaryError && <p className="text-xs text-rose-600 mt-4" role="status">{summaryError}</p>}
          </div>
        </div>

        <div className="scroll-hint" aria-hidden="true">
          <span />
        </div>
      </section>

      {/* MARQUEE */}
      <div className="marquee" aria-label="Kategori pengaduan">
        <div className="marquee-track">
          {[...kategoriList, ...kategoriList].map((k, i) => (
            <span key={i} className="marquee-item">
              <i /> {k}
            </span>
          ))}
        </div>
      </div>

      {/* LAYANAN */}
      <section id="layanan" className="services-section max-w-7xl mx-auto px-6 py-28">
        <div className="text-center mb-14 reveal">
          <p className="section-kicker text-teal-700 font-bold text-sm">LAYANAN KAMI</p>
          <h2 className="section-title text-3xl md:text-4xl font-extrabold mt-3">
            Layanan untuk Masyarakat
          </h2>
          <p className="text-slate-500 mt-4 max-w-xl mx-auto">
            Sampaikan aspirasi dan pantau laporan dengan lebih mudah.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            ['📢', 'Buat Pengaduan', 'Sampaikan keluhan mengenai permasalahan di lingkungan sekitar.'],
            ['🔎', 'Lacak Pengaduan', 'Pantau perkembangan laporan yang sudah kamu kirim.'],
            ['📍', 'Peta Pengaduan', 'Lihat lokasi laporan masyarakat di wilayah desa.']
          ].map(([icon, judul, deskripsi], i) => (
            <div key={judul} className="reveal" style={{ '--d': `${i * 120}ms` }}>
              <div className="service-card bg-white p-8 h-full">
                <div className="service-icon mb-6">{icon}</div>
                <h3 className="font-bold text-xl mb-3">{judul}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{deskripsi}</p>
                <span className="service-link">Selengkapnya →</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PETA PERUMAHAN */}
      <section id="peta" ref={mapSectionRef} className="map-section px-6 py-24">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 reveal">
            <p className="section-kicker text-teal-700 font-bold text-sm">PETA PENGADUAN WARGA · LIVE</p>
            <h2 className="section-title text-3xl md:text-4xl font-extrabold mt-3">
              Lokasi Pengaduan Royal Ketintang Regency
            </h2>
            <p className="text-slate-500 mt-4">
              {mapReports.length} pengaduan publik · {
                mapLiveStatus === 'live'
                  ? 'pembaruan langsung aktif'
                  : mapLiveStatus === 'error'
                    ? 'pembaruan langsung terputus'
                    : 'menghubungkan ke pembaruan langsung'
              }
            </p>
          </div>

          <div className="map-explorer reveal">
            <div className="map-view">
              <Suspense fallback={<div className="map-loading">Memuat peta...</div>}>
                <HousingMap
                  location={housingLocation}
                  bounds={housingMapBounds}
                  reports={mapReports}
                  focusReportId={mapFocusRequest.reportId}
                  focusRequestVersion={mapFocusRequest.version}
                />
              </Suspense>
            </div>
          </div>

          <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-live="polite">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Daftar Pengaduan Publik</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Hanya laporan yang pengirimnya setujui untuk ditampilkan.
                </p>
              </div>
              <span className="rounded-full bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-800">
                {mapReports.length} laporan
              </span>
            </div>

            {mapReports.length === 0 ? (
              <p className="rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                Belum ada pengaduan yang diizinkan tampil secara publik.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {mapReports.map(report => (
                  <article
                    key={report.report_id}
                    className="rounded-2xl border border-slate-200 p-5 transition hover:border-teal-200 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-teal-700">{report.code}</p>
                        <h4 className="mt-1 font-bold text-slate-900">{report.title}</h4>
                      </div>
                      <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        report.status === 'Diproses'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {report.status}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-slate-600">
                      {report.category} · {report.location}
                    </p>
                    {report.description && (
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-500">
                        {report.description}
                      </p>
                    )}
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <time className="text-xs text-slate-400" dateTime={report.created_at}>
                        {new Date(report.created_at).toLocaleDateString('id-ID')}
                      </time>
                      <button
                        type="button"
                        onClick={() => focusPublicReport(report)}
                        className="rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        Lihat titik di peta →
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {(mapLoadError || mapRealtimeError) && (
            <p className="map-data-error" role="alert">{mapLoadError || mapRealtimeError}</p>
          )}
          <p className="map-data-note">
            Titik merah menandai pengaduan yang pengirimnya izinkan tampil secara publik. Klik titik untuk membaca keterangan. Nomor bangunan hanya penanda ilustrasi, bukan alamat resmi.
            {' '}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap contributors
            </a>
          </p>
        </div>
      </section>

      {/* CARA KERJA */}
      <section id="cara-kerja" className="steps-section px-6 py-28">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16 reveal">
            <p className="section-kicker text-teal-700 font-bold text-sm">CARA KERJA</p>
            <h2 className="section-title text-3xl md:text-4xl font-extrabold mt-3">
              Empat langkah sederhana
            </h2>
          </div>

          <div className="steps-grid">
            <div className="steps-line reveal" data-line aria-hidden="true" />
            {[
              ['01', 'Daftar & Masuk', 'Buat akun gratis dalam hitungan detik.'],
              ['02', 'Tulis Laporan', 'Isi judul, lokasi, dan deskripsi masalah.'],
              ['03', 'Diproses', 'Laporan ditinjau dan ditindaklanjuti petugas.'],
              ['04', 'Selesai', 'Pantau hingga masalah benar-benar tuntas.']
            ].map(([no, judul, desk], i) => (
              <div key={no} className="step reveal" style={{ '--d': `${i * 140}ms` }}>
                <div className="step-num">{no}</div>
                <h3 className="font-bold text-lg mt-5">{judul}</h3>
                <p className="text-slate-500 text-sm mt-2 leading-relaxed">{desk}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* STATISTIK */}
      <section id="statistik" className="impact-section px-6 py-28 text-center">
        <div className="max-w-5xl mx-auto relative">
          <div className="reveal">
            <h2 className="text-3xl md:text-4xl font-extrabold">Transparansi Pengaduan</h2>
            <p className="text-teal-50/70 mt-3">Bersama membangun lingkungan yang lebih baik.</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-14">
            {[
              [reportSummary?.total_count, '', 'Laporan Masuk'],
              [reportSummary?.completed_count, '', 'Terselesaikan'],
              [
                reportSummary
                  ? reportSummary.total_count
                    ? Math.round((reportSummary.completed_count / reportSummary.total_count) * 100)
                    : 0
                  : undefined,
                '%',
                'Tingkat Selesai'
              ],
              [reportSummary?.processing_count, '', 'Sedang Diproses']
            ].map(([angka, suf, label], i) => (
              <div key={label} className="reveal" style={{ '--d': `${i * 110}ms` }}>
                <div className="impact-stat">
                  <p className="impact-number">
                    {angka === undefined
                      ? '—'
                      : <CountUp to={angka} suffix={suf} duration={1800} />}
                  </p>
                  <p className="text-sm text-teal-50/70 mt-2">{label}</p>
                </div>
              </div>
            ))}
          </div>
          {summaryError && <p className="text-xs text-teal-50/70 mt-8" role="status">{summaryError}</p>}
        </div>
      </section>

      {/* TENTANG */}
      <section id="tentang" className="about-section max-w-7xl mx-auto px-6 py-28">
        <div className="grid md:grid-cols-2 gap-14 items-center">
          <div className="reveal" data-reveal="left">
            <p className="section-kicker text-teal-700 font-bold text-sm">TENTANG KAMI</p>
            <h2 className="section-title text-3xl md:text-4xl font-extrabold mt-3">
              Layanan Digital untuk Masyarakat
            </h2>
            <p className="text-slate-500 mt-5 leading-relaxed">
              LaporWarga membantu masyarakat menyampaikan pengaduan,
              memantau tindak lanjut, dan meningkatkan transparansi pelayanan publik.
            </p>
          </div>

          <div className="grid gap-4">
            {[
              ['⚡', 'Cepat & Mudah', 'Laporkan masalah hanya dalam beberapa menit.'],
              ['🔒', 'Aman', 'Akun dan data laporan dilindungi autentikasi.'],
              ['📊', 'Transparan', 'Status laporan dapat dipantau kapan saja.']
            ].map(([icon, judul, desk], i) => (
              <div
                key={judul}
                className="feature-row reveal flex gap-4 items-start bg-white rounded-2xl p-5"
                data-reveal="right"
                style={{ '--d': `${i * 120}ms` }}
              >
                <div className="feature-icon">{icon}</div>
                <div>
                  <h3 className="font-bold">{judul}</h3>
                  <p className="text-sm text-slate-500 mt-1">{desk}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 pb-28">
        <div className="cta-banner reveal max-w-6xl mx-auto rounded-3xl p-10 md:p-16 text-center text-white" data-reveal="zoom">
          <h2 className="text-3xl md:text-4xl font-extrabold">Ada masalah di lingkunganmu?</h2>
          <p className="text-teal-50/80 mt-4 max-w-lg mx-auto">
            Mulai laporkan sekarang dan pantau penyelesaiannya langsung dari satu tempat.
          </p>
          <button
            onClick={() => setHalaman('register')}
            className="hero-cta mt-8 bg-white text-slate-900 px-8 py-3.5 rounded-xl font-bold"
          >
            Daftar Gratis →
          </button>
        </div>
      </section>

      <footer className="site-footer text-white p-10 text-center">
        <h2 className="font-bold text-xl">LaporWarga</h2>
        <p className="text-sm text-slate-400 mt-2">
          © 2026 LaporWarga. Semua hak dilindungi.
        </p>
      </footer>
    </div>
  )
}

export default App
