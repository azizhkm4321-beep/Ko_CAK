import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { setAuthSessionPersistence, supabase } from './lib/supabase'
import { INFRASTRUCTURE_CATEGORIES as kategoriList, SURABAYA_BOUNDS, SURABAYA_CENTER, SURABAYA_DISTRICTS } from './surabayaConfig.js'
import ArrowIcon from './ArrowIcon.jsx'

const AdminDashboard = lazy(() => import('./AdminDashboard.jsx'))
const SurabayaMap = lazy(() => import('./SurabayaMap.jsx'))
const SurabayaMapPreview = lazy(() => import('./SurabayaMap.jsx').then(module => ({ default: module.SurabayaMapPreview })))

function ResidentIcon({ name }) {
  const paths = {
    dashboard: <><path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9M9 21v-7h6v7" /></>,
    create: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h8" /><path d="M14 2v6h6" /><path d="M8 13h7M8 17h5" /><path d="m17 17 4 4-5 1 1-5z" /></>,
    history: <><path d="M4 5h16M4 10h16M4 15h9M4 20h8" /><circle cx="18" cy="18" r="3" /><path d="M18 16.5V18l1 1" /></>,
    profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    reports: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>,
    waiting: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    processing: <><path d="M14.7 6.3a5 5 0 0 0-6.4 6.4L3 18l3 3 5.3-5.3a5 5 0 0 0 6.4-6.4L15 12l-3-3z" /><path d="m14 10 2 2" /></>,
    done: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] ?? paths.reports}
    </svg>
  )
}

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

function SupportChatbot() {
  const [isOpen, setIsOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [chatError, setChatError] = useState('')
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Halo! Ada yang bisa saya bantu? Tanyakan tentang pelaporan infrastruktur di Surabaya.' }
  ])
  const messagesRef = useRef(null)
  const isSendingRef = useRef(false)

  useEffect(() => {
    if (isOpen && messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight
    }
  }, [isOpen, messages])

  const sendMessage = async message => {
    const text = message.trim()
    if (!text || isSendingRef.current) return

    const userMessage = { role: 'user', content: text }
    const conversation = [...messages.slice(1), userMessage].slice(-8)
    if (conversation[0]?.role === 'assistant') conversation.shift()
    isSendingRef.current = true
    setIsSending(true)
    setChatError('')
    setMessages(currentMessages => [...currentMessages, userMessage])
    setDraft('')

    try {
      const { data, error } = await supabase.functions.invoke('chatbot', {
        body: { messages: conversation }
      })
      if (error) throw new Error(error.message)
      if (typeof data?.reply !== 'string' || !data.reply.trim()) {
        throw new Error('Respons AI tidak memuat jawaban.')
      }

      setMessages(currentMessages => [
        ...currentMessages,
        { role: 'assistant', content: data.reply.trim() }
      ])
    } catch (error) {
      setMessages(currentMessages => currentMessages.slice(0, -1))
      setDraft(text)
      setChatError(error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.')
    } finally {
      isSendingRef.current = false
      setIsSending(false)
    }
  }

  return (
    <div className="laporcak-chatbot">
      {isOpen && (
        <section className="laporcak-chat-panel" role="dialog" aria-labelledby="laporcak-chat-title">
          <header className="laporcak-chat-header">
            <img className="laporcak-chat-avatar" src="/kocak-logo.png" alt="" />
            <div>
              <h2 id="laporcak-chat-title">Asisten KoCAK</h2>
              <p>Panduan cepat + Gemini AI · KoCAK</p>
            </div>
            <button type="button" className="laporcak-chat-close" onClick={() => setIsOpen(false)} aria-label="Tutup chat">×</button>
          </header>

          <div className="laporcak-chat-messages" ref={messagesRef} aria-live="polite" aria-busy={isSending}>
            {messages.map((message, index) => (
              <p key={`${message.role}-${index}`} className={`laporcak-chat-message is-${message.role}`}>
                {message.content}
              </p>
            ))}
            {isSending && <p className="laporcak-chat-message is-assistant">Asisten KoCAK sedang menyiapkan jawaban...</p>}
            {chatError && <p className="laporcak-chat-error" role="alert">AI gagal merespons: {chatError}. Coba kirim kembali.</p>}
            {messages.length === 1 && (
              <div className="laporcak-chat-suggestions">
                {['Cara membuat laporan?', 'Bagaimana cek status?', 'Foto saya aman?'].map(question => (
                  <button type="button" key={question} disabled={isSending} onClick={() => void sendMessage(question)}>{question}</button>
                ))}
              </div>
            )}
          </div>

          <p className="laporcak-chat-privacy">FAQ dijawab otomatis; pertanyaan lain dikirim ke Google Gemini. Jangan kirim data pribadi.</p>
          <form
            className="laporcak-chat-form"
            onSubmit={event => {
              event.preventDefault()
              void sendMessage(draft)
            }}
          >
            <label className="sr-only" htmlFor="laporcak-chat-input">Tulis pertanyaan</label>
            <input
              id="laporcak-chat-input"
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder="Tanya Asisten KoCAK..."
              maxLength={500}
            />
            <button type="submit" disabled={!draft.trim() || isSending}>{isSending ? '...' : 'Kirim'}</button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="laporcak-chat-launcher"
        onClick={() => setIsOpen(open => !open)}
        aria-label={isOpen ? 'Tutup asisten KoCAK' : 'Buka asisten KoCAK'}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <span aria-hidden="true">×</span>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" />
            <path d="M8 11h8M8 14h5" />
          </svg>
        )}
      </button>
    </div>
  )
}

const reportImageExtensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
}
const maxReportImageSize = 5 * 1024 * 1024
const googleOAuthPendingKey = 'laporcak-google-oauth-pending'

function resumeGoogleSignIn(sessionUser, setMenu, setHalaman) {
  if (!sessionUser || sessionStorage.getItem(googleOAuthPendingKey) !== 'true') return
  sessionStorage.removeItem(googleOAuthPendingKey)
  setMenu('dashboard')
  setHalaman('beranda')
}

function csvCell(value) {
  const rawValue = String(value ?? '')
  const safeValue = /^[\s]*[=+\-@]/.test(rawValue) ? `'${rawValue}` : rawValue
  return `"${safeValue.replaceAll('"', '""')}"`
}

function exportMyReportsCsv(reports) {
  const headers = ['Kode laporan', 'Judul', 'Kategori', 'Kecamatan', 'Lokasi', 'Tanggal', 'Status', 'Izin tampil di peta', 'Izin foto publik', 'Catatan admin']
  const rows = reports.map(report => [
    report.id, report.judul, report.kategori, report.kecamatan, report.lokasi, report.tanggal, report.status,
    report.tampilkanDiPeta ? 'Ya' : 'Tidak', report.tampilkanFotoPublik ? 'Ya' : 'Tidak', report.adminNote
  ])
  const csv = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `kocak-riwayat-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function mapReportToUi(item) {
  return {
    dbId: item.id,
    id: item.code,
    judul: item.title,
    kategori: item.category,
    createdAt: item.created_at,
    tanggal: new Date(item.created_at).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }),
    status: item.status,
    lokasi: item.location,
    kecamatan: item.district ?? '',
    deskripsi: item.description,
    foto: item.photo_name,
    latitude: item.latitude,
    longitude: item.longitude,
    tampilkanDiPeta: item.public_on_map,
    tampilkanFotoPublik: item.public_photo,
    adaFoto: Boolean(item.photo_path),
    adminNote: item.admin_note ?? ''
  }
}

async function withPublicReportPhotoUrls(reports) {
  return Promise.all((reports ?? []).map(async report => {
    if (!report.photo_path) return { ...report, photo_url: null, photo_error: null }

    const { data, error } = await supabase.storage
      .from('report-photos')
      .createSignedUrl(report.photo_path, 3600)

    return {
      ...report,
      photo_url: error ? null : (data?.signedUrl ?? null),
      photo_error: error?.message ?? null
    }
  }))
}

const formatKoordinat = value => Number(value).toFixed(6)
const urlStreetView = ({ latitude, longitude }) =>
  `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${formatKoordinat(latitude)},${formatKoordinat(longitude)}`
const urlGoogleMaps = ({ latitude, longitude }) =>
  `https://www.google.com/maps/search/?api=1&query=${formatKoordinat(latitude)},${formatKoordinat(longitude)}`

function App() {
  const [halaman, setHalaman] = useState('beranda')
  const [menu, setMenu] = useState('dashboard')
  const [nama, setNama] = useState('Warga KoCAK')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [authFormError, setAuthFormError] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [authLoading, setAuthLoading] = useState(false)
  const [resetFeedback, setResetFeedback] = useState('')
  const [profileName, setProfileName] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileFeedback, setProfileFeedback] = useState('')
  const [browserNotificationPermission, setBrowserNotificationPermission] = useState(() => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
  const [statusNotification, setStatusNotification] = useState('')
  const [historySearch, setHistorySearch] = useState('')
  const [historyStatusFilter, setHistoryStatusFilter] = useState('Semua status')
  const [historyDistrictFilter, setHistoryDistrictFilter] = useState('Semua kecamatan')
  const [historyPage, setHistoryPage] = useState(1)
  const [reportSubmitting, setReportSubmitting] = useState(false)
  const [formFeedback, setFormFeedback] = useState('')
  const [detailHistory, setDetailHistory] = useState([])
  const [detailHistoryLoading, setDetailHistoryLoading] = useState(false)
  const [detailHistoryError, setDetailHistoryError] = useState('')
  const [user, setUser] = useState(null)
  const [userRole, setUserRole] = useState(null)
  const [userRoleError, setUserRoleError] = useState('')
  const [laporan, setLaporan] = useState([])
  const [reportSummary, setReportSummary] = useState(null)
  const [summaryLiveStatus, setSummaryLiveStatus] = useState('connecting')
  const [summaryError, setSummaryError] = useState('')
  const [mapReports, setMapReports] = useState([])
  const [selectedDistrictFilter, setSelectedDistrictFilter] = useState('')
  const [heroDistrictSelected, setHeroDistrictSelected] = useState('')
  const [mapLiveStatus, setMapLiveStatus] = useState('connecting')
  const [mapLoadError, setMapLoadError] = useState('')
  const [mapPhotoError, setMapPhotoError] = useState('')
  const [mapRealtimeError, setMapRealtimeError] = useState('')
  const [mapFocusRequest, setMapFocusRequest] = useState({ reportId: null, version: 0 })
  const mapSectionRef = useRef(null)
  const currentLocationRequestSequence = useRef(0)
  const [selectedLocation, setSelectedLocation] = useState(null)
  const [currentLocationRequest, setCurrentLocationRequest] = useState(null)
  const [currentLocationLoading, setCurrentLocationLoading] = useState(false)
  const [currentLocationMessage, setCurrentLocationMessage] = useState('')
  const [locationPickerFeedback, setLocationPickerFeedback] = useState('')
  const [scrolled, setScrolled] = useState(false)

  const [form, setForm] = useState({
    judul: '',
    kategori: '',
    lokasi: '',
    kecamatan: '',
    deskripsi: '',
    tampilkanDiPeta: false,
    tampilkanFotoPublik: false
  })

  const [foto, setFoto] = useState(null)
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState(null)
  const fotoPreviewUrlRef = useRef(null)
  const fotoInputRef = useRef(null)
  const reportStatusesRef = useRef(new Map())
  const [publicationSaving, setPublicationSaving] = useState(false)
  const [detail, setDetail] = useState(null)

  const filteredMyReports = useMemo(() => {
    const normalizedSearch = historySearch.trim().toLowerCase()
    return laporan.filter(item => {
      const matchesStatus = historyStatusFilter === 'Semua status' || item.status === historyStatusFilter
      const matchesDistrict = historyDistrictFilter === 'Semua kecamatan' || item.kecamatan === historyDistrictFilter
      const matchesSearch = !normalizedSearch || [item.id, item.judul, item.kategori, item.lokasi, item.kecamatan]
        .some(value => String(value ?? '').toLowerCase().includes(normalizedSearch))
      return matchesStatus && matchesDistrict && matchesSearch
    })
  }, [laporan, historySearch, historyStatusFilter, historyDistrictFilter])
  const historyPageSize = 8
  const historyPageCount = Math.max(1, Math.ceil(filteredMyReports.length / historyPageSize))
  const safeHistoryPage = Math.min(historyPage, historyPageCount)
  const paginatedMyReports = filteredMyReports.slice(
    (safeHistoryPage - 1) * historyPageSize, safeHistoryPage * historyPageSize
  )

  useEffect(() => () => {
    if (fotoPreviewUrlRef.current) URL.revokeObjectURL(fotoPreviewUrlRef.current)
  }, [])

  const pilihFoto = file => {
    if (fotoPreviewUrlRef.current) URL.revokeObjectURL(fotoPreviewUrlRef.current)
    fotoPreviewUrlRef.current = file ? URL.createObjectURL(file) : null
    setFotoPreviewUrl(fotoPreviewUrlRef.current)
    setFoto(file)
  }

  // AUTH
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user ?? null
      setUser(sessionUser)
      const sessionUserName = sessionUser?.user_metadata?.full_name ?? sessionUser?.user_metadata?.name
      if (sessionUserName) {
        setNama(sessionUserName)
        setProfileName(sessionUserName)
      }
      resumeGoogleSignIn(sessionUser, setMenu, setHalaman)

      if (!sessionUser && sessionStorage.getItem(googleOAuthPendingKey) === 'true') {
        sessionStorage.removeItem(googleOAuthPendingKey)
        const oauthError = new URLSearchParams(window.location.search).get('error_description')
          ?? new URLSearchParams(window.location.hash.slice(1)).get('error_description')
        if (oauthError) {
          setResetFeedback(`Login Google gagal: ${oauthError}`)
          setHalaman('login')
        }
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user ?? null
      setUser(sessionUser)
      if (event === 'PASSWORD_RECOVERY') setHalaman('reset-password')
      const sessionUserName = sessionUser?.user_metadata?.full_name ?? sessionUser?.user_metadata?.name
      if (sessionUserName) {
        setNama(sessionUserName)
        setProfileName(sessionUserName)
      }
      resumeGoogleSignIn(sessionUser, setMenu, setHalaman)
      if (!sessionUser) {
        setUserRole(null)
        setUserRoleError('')
        setNama('Warga KoCAK')
        setProfileName('')
        setLaporan([])
        setDetail(null)
        setDetailHistory([])
        reportStatusesRef.current.clear()
        setStatusNotification('')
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

  // MUAT LAPORAN WARGA + PEMBARUAN REALTIME
  useEffect(() => {
    if (!user) return undefined

    let active = true
    const muatLaporan = async () => {
      const { data, error } = await supabase
        .from('reports')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (!active) return
      if (error) {
        console.error('Gagal memuat laporan warga:', error)
        return
      }

      const mappedReports = (data ?? []).map(mapReportToUi)
      reportStatusesRef.current = new Map(mappedReports.map(item => [item.dbId, { status: item.status, adminNote: item.adminNote }]))
      setLaporan(mappedReports)
      setDetail(currentDetail => {
        if (!currentDetail?.dbId) return currentDetail
        return mappedReports.find(item => item.dbId === currentDetail.dbId) ?? currentDetail
      })
    }

    const channel = supabase
      .channel(`warga-reports-${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'reports',
        filter: `user_id=eq.${user.id}`
      }, payload => {
        if (!active) return
        const changedReport = payload.new
        if (payload.eventType === 'UPDATE' && changedReport?.id) {
          const previousState = reportStatusesRef.current.get(changedReport.id)
          let message = ''
          if (previousState?.status && previousState.status !== changedReport.status) {
            message = `Laporan ${changedReport.code} berubah menjadi ${changedReport.status}.`
          } else if (previousState && previousState.adminNote !== (changedReport.admin_note ?? '')) {
            message = `Admin memperbarui catatan untuk laporan ${changedReport.code}.`
          }
          if (message) {
            setStatusNotification(message)
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
              try {
                new Notification('Pembaruan KoCAK', { body: message })
              } catch (notificationError) {
                console.warn('Notifikasi browser tidak dapat ditampilkan:', notificationError)
              }
            }
          }
          reportStatusesRef.current.set(changedReport.id, {
            status: changedReport.status,
            adminNote: changedReport.admin_note ?? ''
          })
        }
        void muatLaporan()
      })
      .subscribe()

    void muatLaporan()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [user])

  // Riwayat aktivitas dan catatan admin pada detail laporan
  useEffect(() => {
    if (!detail?.dbId) return undefined

    let active = true
    const muatRiwayat = async () => {
      const { data, error } = await supabase
        .from('report_history')
        .select('id,event_type,status,note,created_at')
        .eq('report_id', detail.dbId)
        .order('created_at', { ascending: true })

      if (!active) return
      setDetailHistoryLoading(false)
      if (error) {
        setDetailHistoryError('Riwayat penanganan belum tersedia. Jalankan pembaruan SQL terbaru di Supabase.')
        return
      }
      setDetailHistoryError('')
      setDetailHistory(data ?? [])
    }

    void muatRiwayat()
    return () => { active = false }
  }, [detail?.dbId, detail?.status, detail?.adminNote])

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
        setSummaryError(`Gagal memuat ringkasan laporan: ${error.message}`)
        setSummaryLiveStatus('error')
        return
      }
      if (!data) {
        setSummaryError('Ringkasan laporan belum tersedia. Jalankan SQL terbaru dari supabase-schema.sql.')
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
        .select('*')
        .in('status', ['Menunggu', 'Diproses'])
        .order('created_at', { ascending: false })

      if (!active) return
      if (error) {
        setMapLoadError(`Gagal memuat peta laporan: ${error.message}`)
        setMapLiveStatus('error')
        return
      }

      setMapLoadError('')
      let publicReports = data ?? []
      const photoResult = await supabase
        .from('report_map_entries')
        .select('*')

      if (!active) return

      if (!photoResult.error) {
        setMapPhotoError('')
        const photosById = new Map(
          (photoResult.data ?? []).map(report => [report.report_id, report])
        )
        publicReports = publicReports.map(report => ({
          ...report,
          ...photosById.get(report.report_id)
        }))
      } else {
        setMapPhotoError('Kolom foto belum tersedia. Jalankan pembaruan supabase-schema.sql di Supabase SQL Editor agar foto tampil.')
      }

      const reportsWithPhotos = await withPublicReportPhotoUrls(publicReports)
      if (!active) return
      const photoUrlError = reportsWithPhotos.find(report => report.photo_error)?.photo_error
      if (photoUrlError) {
        setMapPhotoError(`Gagal membuka foto laporan: ${photoUrlError}`)
      }
      setMapReports(currentReports => {
        const reportsById = new Map(currentReports.map(report => [report.report_id, report]))
        reportsWithPhotos.forEach(report => reportsById.set(report.report_id, report))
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

        if (payload.eventType === 'DELETE' || !['Menunggu', 'Diproses'].includes(payload.new.status)) {
          setMapReports(current => current.filter(report => report.report_id !== reportId))
          return
        }

        void withPublicReportPhotoUrls([payload.new]).then(([reportWithPhoto]) => {
          if (!active) return
          if (reportWithPhoto.photo_error) {
            setMapPhotoError(`Gagal membuka foto laporan: ${reportWithPhoto.photo_error}`)
          }
          setMapReports(current => [
            reportWithPhoto,
            ...current.filter(report => report.report_id !== reportId)
          ].sort(
            (first, second) => new Date(second.created_at) - new Date(first.created_at)
          ))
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
    const els = document.querySelectorAll('.reveal')
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle('is-visible', entry.isIntersecting)
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [halaman, menu, laporan.length, detail, mapReports, selectedDistrictFilter])

  // Kembali ke atas saat ganti halaman
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [halaman])

  const pilihKecamatan = district => {
    if (selectedLocation?.district && selectedLocation.district !== district) {
      setSelectedLocation(null)
      setLocationPickerFeedback(district ? 'Kecamatan berubah. Pilih ulang titik lokasi pada peta.' : '')
    }
    setForm(currentForm => ({ ...currentForm, kecamatan: district }))
  }

  const ubahForm = (e) => {
    const { name, type, value, checked } = e.target
    const nextValue = type === 'checkbox' ? checked : value
    if (name === 'kecamatan') {
      currentLocationRequestSequence.current += 1
      setCurrentLocationRequest(null)
      setCurrentLocationLoading(false)
      pilihKecamatan(nextValue)
      return
    }

    setForm(currentForm => ({
      ...currentForm,
      [name]: nextValue,
      ...(name === 'tampilkanDiPeta' && !nextValue ? { tampilkanFotoPublik: false } : {})
    }))
  }

  const pilihTitikLokasi = coordinates => {
    currentLocationRequestSequence.current += 1
    setCurrentLocationRequest(null)
    setCurrentLocationLoading(false)
    setCurrentLocationMessage('')
    setSelectedLocation(coordinates)
    if (coordinates?.district) {
      setForm(current => ({ ...current, kecamatan: coordinates.district }))
    }
    setLocationPickerFeedback(
      coordinates ? `Titik dipilih di Kecamatan ${coordinates.district}.` : 'Pilih titik di dalam wilayah administrasi Kota Surabaya.'
    )
  }

  const ambilLokasiSaatIni = () => {
    const requestSequence = ++currentLocationRequestSequence.current
    setCurrentLocationMessage('')
    setCurrentLocationRequest(null)
    if (!navigator.geolocation) {
      setCurrentLocationMessage('Browser ini tidak mendukung akses lokasi perangkat.')
      return
    }

    setCurrentLocationLoading(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestSequence !== currentLocationRequestSequence.current) return
        setCurrentLocationLoading(false)
        if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
          setCurrentLocationMessage('Koordinat lokasi perangkat tidak valid. Coba lagi.')
          return
        }
        setCurrentLocationRequest({ latitude: coords.latitude, longitude: coords.longitude })
      },
      error => {
        if (requestSequence !== currentLocationRequestSequence.current) return
        setCurrentLocationLoading(false)
        const message = error.code === 1
          ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk menggunakan fitur ini.'
          : error.code === 2
            ? 'Lokasi perangkat tidak tersedia. Periksa pengaturan GPS Anda.'
            : error.code === 3
              ? 'Waktu pengambilan lokasi habis. Silakan coba lagi.'
              : 'Lokasi perangkat tidak dapat diambil. Silakan coba lagi.'
        setCurrentLocationMessage(message)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    )
  }

  const focusPublicReport = report => {
    setSelectedDistrictFilter('')
    setMapFocusRequest(currentRequest => ({
      reportId: report.report_id,
      version: currentRequest.version + 1
    }))
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const changePublicConsent = async (report, publicOnMap, publicPhoto = false) => {
    if (!report?.dbId || publicationSaving) return
    setPublicationSaving(true)
    setStatusNotification('')
    const { error } = await supabase.rpc('update_report_public_consent', {
      p_report_id: report.dbId,
      p_public_on_map: publicOnMap,
      p_public_photo: publicOnMap ? publicPhoto : false
    })
    setPublicationSaving(false)

    if (error) {
      setStatusNotification(`Gagal memperbarui persetujuan publikasi: ${error.message}`)
      return
    }

    const updateItem = item => ({
      ...item,
      tampilkanDiPeta: publicOnMap,
      tampilkanFotoPublik: publicOnMap ? publicPhoto : false
    })
    reportStatusesRef.current.set(report.dbId, { status: report.status, adminNote: report.adminNote ?? '' })
    setLaporan(current => current.map(item => item.dbId === report.dbId ? updateItem(item) : item))
    setDetail(current => current?.dbId === report.dbId ? updateItem(current) : current)
    setStatusNotification(publicOnMap
      ? 'Izin peta publik disimpan. Laporan Menunggu atau Diproses tampil otomatis; foto hanya tampil jika izin foto publik aktif.'
      : 'Persetujuan publikasi dicabut. Laporan tidak lagi ditampilkan di peta publik.')
  }

  const enableBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setBrowserNotificationPermission('unsupported')
      return
    }
    try {
      const permission = await Notification.requestPermission()
      setBrowserNotificationPermission(permission)
      setProfileFeedback(permission === 'granted'
        ? 'Notifikasi browser berhasil diaktifkan.'
        : 'Izin notifikasi belum diberikan oleh browser.')
    } catch (error) {
      setProfileFeedback(`Tidak dapat meminta izin notifikasi: ${error.message}`)
    }
  }

  const kirimLaporan = async (e) => {
    e.preventDefault()
    if (reportSubmitting) return

    if (!user) {
      alert('Silakan masuk terlebih dahulu.')
      setHalaman('login')
      return
    }

    if (!selectedLocation) {
      setLocationPickerFeedback('Pilih titik lokasi kejadian pada peta Surabaya.')
      return
    }

    if (form.tampilkanFotoPublik && !form.tampilkanDiPeta) {
      setFormFeedback('Foto publik hanya dapat diaktifkan jika laporan ditampilkan di peta publik.')
      return
    }

    if (!SURABAYA_DISTRICTS.some(item => item.name === form.kecamatan)) {
      setFormFeedback('Pilih kecamatan tempat kerusakan terjadi.')
      return
    }
    if (selectedLocation.district && selectedLocation.district !== form.kecamatan) {
      setFormFeedback('Titik lokasi berada di kecamatan yang berbeda dari pilihan Anda.')
      return
    }
    if (form.judul.trim().length < 4 || form.judul.trim().length > 120) {
      setFormFeedback('Judul harus terdiri dari 4 sampai 120 karakter.')
      return
    }
    if (!kategoriList.includes(form.kategori) && form.kategori !== 'Lainnya') {
      setFormFeedback('Pilih kategori laporan yang tersedia.')
      return
    }
    if (form.lokasi.trim().length < 3 || form.lokasi.trim().length > 200) {
      setFormFeedback('Lokasi harus terdiri dari 3 sampai 200 karakter.')
      return
    }
    if (form.deskripsi.trim().length < 5 || form.deskripsi.trim().length > 2000) {
      setFormFeedback('Deskripsi harus terdiri dari 5 sampai 2.000 karakter.')
      return
    }

    setReportSubmitting(true)
    setFormFeedback('')
    let uploadedPhotoPath = null

    try {
      const reportCode = `LC-${String(Date.now()).slice(-6)}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
      uploadedPhotoPath = foto
        ? `${user.id}/${reportCode}.${reportImageExtensions[foto.type]}`
        : null

      if (foto) {
        const { error: uploadError } = await supabase.storage
          .from('report-photos')
          .upload(uploadedPhotoPath, foto, {
            cacheControl: '3600',
            contentType: foto.type,
            upsert: false
          })

        if (uploadError) throw new Error(`Gagal mengunggah foto: ${uploadError.message}`)
      }

      const { error } = await supabase.from('reports').insert({
        code: reportCode,
        user_id: user.id,
        title: form.judul.trim(),
        category: form.kategori,
        location: form.lokasi.trim(),
        district: form.kecamatan,
        description: form.deskripsi.trim(),
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        public_on_map: form.tampilkanDiPeta,
        public_photo: form.tampilkanFotoPublik,
        status: 'Menunggu',
        photo_name: foto?.name ?? null,
        photo_path: uploadedPhotoPath
      })

      if (error) throw new Error(`Gagal menyimpan laporan: ${error.message}`)

      void supabase.functions.invoke('notify-whatsapp', {
        body: {
          event: 'report_created',
          report_code: reportCode
        }
      }).then(({ error: notificationError }) => {
        if (notificationError) console.error('Gagal mengirim notifikasi WhatsApp:', notificationError)
      }).catch(error => {
        console.error('Gagal mengirim notifikasi WhatsApp:', error)
      })

      const { data: refreshedData, error: refreshError } = await supabase
        .from('reports')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (!refreshError && refreshedData) {
        const refreshedReports = refreshedData.map(mapReportToUi)
        reportStatusesRef.current = new Map(refreshedReports.map(item => [item.dbId, { status: item.status, adminNote: item.adminNote }]))
        setLaporan(refreshedReports)
      }

      setForm({
        judul: '',
        kategori: '',
        lokasi: '',
        kecamatan: '',
            deskripsi: '',
        tampilkanDiPeta: false,
        tampilkanFotoPublik: false
      })
      pilihFoto(null)
      if (fotoInputRef.current) fotoInputRef.current.value = ''
      setSelectedLocation(null)
      setLocationPickerFeedback('')
      setFormFeedback('Laporan berhasil dikirim. Kode laporan: ' + reportCode)
      setMenu('riwayat')
    } catch (error) {
      if (uploadedPhotoPath) {
        const { error: cleanupError } = await supabase.storage
          .from('report-photos')
          .remove([uploadedPhotoPath])
        if (cleanupError) {
          console.error('Gagal membersihkan foto sementara:', cleanupError)
        }
      }
      setFormFeedback(error.message || 'Terjadi kesalahan saat mengirim laporan.')
    } finally {
      setReportSubmitting(false)
    }
  }

  const masukBeranda = () => {
    setHalaman('beranda')
    setMenu('dashboard')
  }

  const masukDenganGoogle = async () => {
    if (authLoading) return

    setAuthLoading(true)
    setResetFeedback('')
    try {
      setAuthSessionPersistence(rememberMe)
      sessionStorage.setItem(googleOAuthPendingKey, 'true')
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin }
      })

      if (error) {
        sessionStorage.removeItem(googleOAuthPendingKey)
        alert(`Gagal masuk dengan Google: ${error.message}`)
      }
    } catch (error) {
      sessionStorage.removeItem(googleOAuthPendingKey)
      alert(`Gagal masuk dengan Google: ${error.message || 'Terjadi kesalahan.'}`)
    } finally {
      setAuthLoading(false)
    }
  }

  const statusWarna = (status) => {
    if (status === 'Selesai') return 'bg-emerald-100 text-emerald-700'
    if (status === 'Diproses') return 'bg-sky-100 text-sky-700'
    return 'bg-amber-100 text-amber-700'
  }

  const ownReportsById = new Map(laporan.map(report => [report.dbId, report]))
  const publicActivityReports = mapReports
    .map(report => ({
      key: `public-${report.report_id}`,
      dbId: report.report_id,
      id: report.code,
      judul: report.title,
      kategori: report.category,
      kecamatan: report.district,
      lokasi: report.location,
      status: report.status,
      createdAt: report.created_at,
      fotoUrl: report.photo_url,
      isOwn: ownReportsById.has(report.report_id),
      publicReport: report
    }))
  const privateOwnActivityReports = user
    ? laporan
      .filter(report => !publicActivityReports.some(publicReport => publicReport.dbId === report.dbId))
      .map(report => ({
        key: `own-${report.dbId}`,
        dbId: report.dbId,
        id: report.id,
        judul: report.judul,
        kategori: report.kategori,
        kecamatan: report.kecamatan,
        lokasi: report.lokasi,
        status: report.status,
        createdAt: report.createdAt,
        isOwn: true,
        publicReport: null
      }))
    : []
  const activityReports = [...publicActivityReports, ...privateOwnActivityReports]
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))

  const progressBar = (
    <div className="scroll-progress" aria-hidden="true">
      <span />
    </div>
  )

  // LOGIN DAN REGISTRASI
  if (halaman === 'login' || halaman === 'register') {
    const isLogin = halaman === 'login'
    const passwordStrengthScore = [
      password.length >= 8,
      password.length >= 12,
      /[a-z]/.test(password) && /[A-Z]/.test(password),
      /\d/.test(password),
      /[^A-Za-z0-9]/.test(password)
    ].filter(Boolean).length
    const passwordStrengthLabel = !password
      ? 'Belum diisi'
      : passwordStrengthScore <= 1
        ? 'Sangat lemah'
        : passwordStrengthScore === 2
          ? 'Lemah'
          : passwordStrengthScore === 3
            ? 'Sedang'
            : passwordStrengthScore === 4
              ? 'Kuat'
              : 'Sangat kuat'

    return (
      <div className="auth-page min-h-screen flex items-center justify-center p-5">
        <div className="aurora" aria-hidden="true">
          <i className="blob blob-a" />
          <i className="blob blob-b" />
          <i className="blob blob-c" />
        </div>

        <div className="auth-card auth-card--login w-full max-w-md rounded-3xl">
          <section className="auth-visual">
            <div className="auth-visual-top">
              <div className="auth-visual-brand"><img src="/kocak-logo.png" alt="" /><strong>KoCAK</strong></div>
              <button type="button" onClick={() => setHalaman('beranda')} className="auth-visual-back">
                <ArrowIcon direction="left" small /> Beranda
              </button>
            </div>
            <div className="auth-visual-copy">
              <span className="auth-visual-kicker">WARGA PEDULI · KOTA LEBIH BAIK</span>
              <h1>{isLogin ? 'Selamat datang kembali' : 'Mulai perubahan dari sini'}</h1>
              <p>Laporkan kondisi infrastruktur dan pantau tindak lanjut di Surabaya.</p>
            </div>
          </section>

          <div className="auth-form-content">
            <div className="auth-form-heading">
              <span>{isLogin ? 'AKUN WARGA' : 'DAFTAR AKUN WARGA'}</span>
              <h2>{isLogin ? 'Masuk ke KoCAK' : 'Buat Akun Baru'}</h2>
              <p>{isLogin ? 'Gunakan email dan password akun Anda.' : 'Daftar untuk menggunakan layanan KoCAK.'}</p>
            </div>

          <form
            className="space-y-5"
            onSubmit={async (e) => {
              e.preventDefault()
              if (authLoading) return
              if (!isLogin && password !== confirmPassword) {
                setAuthFormError('Password dan konfirmasi password tidak sama.')
                return
              }

              setAuthFormError('')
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
                    masukBeranda()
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
                    masukBeranda()
                    return
                  }

                  const role = roleData?.role ?? 'warga'
                  setUserRole(role)
                  setUserRoleError('')
                  if (role === 'admin') {
                    setHalaman('admin')
                  } else {
                    masukBeranda()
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
              <label htmlFor="auth-email" className="block text-sm font-semibold mb-2">Email</label>
              <input
                id="auth-email"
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
              <label htmlFor="auth-password" className="block text-sm font-semibold mb-2">Password</label>
              <div className="auth-password-field">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setAuthFormError('') }}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  placeholder="Minimal 6 karakter"
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 pr-12 outline-none bg-white"
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.5 4.4 9.5 6-.4.7-1.4 2-2.9 3.4M6.2 6.2C4.1 7.5 2.9 9.4 2.5 11c1 1.6 4.3 6 9.5 6 1 0 1.9-.2 2.8-.5" /></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S5.8 6 12 6s9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6z" /><circle cx="12" cy="12" r="2.5" /></svg>
                  )}
                </button>
              </div>
              {!isLogin && (
                <div className="auth-password-strength" aria-live="polite">
                  <div
                    className="auth-password-meter"
                    role="meter"
                    aria-label="Kekuatan password"
                    aria-valuemin={0}
                    aria-valuemax={5}
                    aria-valuenow={passwordStrengthScore}
                    aria-valuetext={passwordStrengthLabel}
                    data-level={passwordStrengthScore}
                  >
                    {Array.from({ length: 5 }, (_, index) => (
                      <span key={index} className={index < passwordStrengthScore ? 'is-filled' : ''} />
                    ))}
                  </div>
                  <p>Kekuatan password: <strong>{passwordStrengthLabel}</strong></p>
                  <small>Gunakan kombinasi huruf besar-kecil, angka, dan simbol.</small>
                </div>
              )}
            </div>

            {!isLogin && (
              <div>
                <label htmlFor="auth-confirm-password" className="block text-sm font-semibold mb-2">Konfirmasi Password</label>
                <div className="auth-password-field">
                  <input
                    id="auth-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); setAuthFormError('') }}
                    autoComplete="new-password"
                    aria-invalid={Boolean(confirmPassword) && confirmPassword !== password}
                    aria-describedby="auth-confirm-password-feedback"
                    placeholder="Ulangi password"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 pr-12 outline-none bg-white"
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowConfirmPassword(value => !value)}
                    aria-label={showConfirmPassword ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                    aria-pressed={showConfirmPassword}
                  >
                    {showConfirmPassword ? (
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.5 4.4 9.5 6-.4.7-1.4 2-2.9 3.4M6.2 6.2C4.1 7.5 2.9 9.4 2.5 11c1 1.6 4.3 6 9.5 6 1 0 1.9-.2 2.8-.5" /></svg>
                    ) : (
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S5.8 6 12 6s9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6z" /><circle cx="12" cy="12" r="2.5" /></svg>
                    )}
                  </button>
                </div>
                <p id="auth-confirm-password-feedback" className={`auth-confirm-feedback ${confirmPassword ? confirmPassword === password ? 'is-match' : 'is-mismatch' : ''}`} aria-live="polite">
                  {confirmPassword ? confirmPassword === password ? 'Password cocok.' : 'Password belum cocok.' : 'Masukkan kembali password Anda.'}
                </p>
              </div>
            )}

            {authFormError && <p className="auth-form-error" role="alert">{authFormError}</p>}

            {isLogin && (
              <div className="auth-login-options">
                <label className="remember-me">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                  <span>Ingat saya</span>
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    const normalizedEmail = email.trim().toLowerCase()
                    if (!normalizedEmail) {
                      setResetFeedback('Masukkan email terlebih dahulu.')
                      return
                    }
                    setAuthLoading(true)
                    setResetFeedback('')
                    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
                      redirectTo: `${window.location.origin}/`
                    })
                    setAuthLoading(false)
                    setResetFeedback(error
                      ? `Gagal mengirim tautan reset: ${error.message}`
                      : 'Tautan reset password telah diminta. Periksa email dan folder spam.')
                  }}
                  disabled={authLoading}
                  className="text-sm font-semibold text-teal-700 hover:text-teal-900 disabled:opacity-50"
                >
                  Lupa password?
                </button>
                {resetFeedback && <p className="text-xs text-slate-600" role="status">{resetFeedback}</p>}
              </div>
            )}

            <button
              disabled={authLoading}
              className="btn-primary w-full text-white py-3 rounded-xl font-bold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {authLoading ? 'Memproses...' : isLogin ? 'Masuk' : 'Daftar Sekarang'}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs font-medium text-slate-400" aria-hidden="true">
            <span className="h-px flex-1 bg-slate-200" />
            <span>atau lanjut dengan</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={masukDenganGoogle}
            disabled={authLoading}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span aria-hidden="true" className="text-lg font-bold text-[#4285f4]">G</span>
            {authLoading ? 'Menghubungkan ke Google...' : 'Lanjutkan dengan Google'}
          </button>

          <p className="text-center text-sm text-slate-500 mt-7">
            {isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'}
            <button
              onClick={() => { setResetFeedback(''); setAuthFormError(''); setConfirmPassword(''); setHalaman(isLogin ? 'register' : 'login') }}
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
      </div>
    )
  }

  if (halaman === 'reset-password') {
    return (
      <div className="auth-page min-h-screen flex items-center justify-center p-5">
        <div className="auth-card bg-white/90 w-full max-w-md rounded-3xl p-8">
          <div className="text-center mb-8">
            <img className="brand-mark mx-auto w-14 h-14 object-contain" src="/kocak-logo.png" alt="" />
            <h1 className="mt-4 text-2xl font-bold">Buat Password Baru</h1>
            <p className="mt-2 text-sm text-slate-500">Masukkan password baru untuk akun KoCAK.</p>
          </div>
          <form
            className="space-y-5"
            onSubmit={async event => {
              event.preventDefault()
              if (newPassword.length < 8) {
                setResetFeedback('Password baru minimal 8 karakter.')
                return
              }
              if (newPassword !== confirmNewPassword) {
                setResetFeedback('Konfirmasi password tidak sama.')
                return
              }
              setAuthLoading(true)
              setResetFeedback('')
              const { error } = await supabase.auth.updateUser({ password: newPassword })
              setAuthLoading(false)
              if (error) {
                setResetFeedback(`Gagal memperbarui password: ${error.message}`)
                return
              }
              setPassword('')
              setNewPassword('')
              setConfirmNewPassword('')
              setResetFeedback('Password berhasil diperbarui.')
              setMenu('dashboard')
              setHalaman('beranda')
            }}
          >
            <div>
              <label className="mb-2 block text-sm font-semibold" htmlFor="new-password">Password baru</label>
              <input id="new-password" type="password" minLength={8} autoComplete="new-password" required value={newPassword} onChange={event => setNewPassword(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3" />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold" htmlFor="confirm-new-password">Ulangi password baru</label>
              <input id="confirm-new-password" type="password" minLength={8} autoComplete="new-password" required value={confirmNewPassword} onChange={event => setConfirmNewPassword(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3" />
            </div>
            {resetFeedback && <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700" role="status">{resetFeedback}</p>}
            <button type="submit" disabled={authLoading} className="btn-primary w-full rounded-xl py-3 font-bold text-white disabled:opacity-60">
              {authLoading ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
          </form>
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
            <img className="brand-mark w-11 h-11 object-contain" src="/kocak-logo.png" alt="" />
            <div>
              <h1 className="font-bold text-xl text-slate-900">KoCAK</h1>
              <p className="text-xs text-slate-500">Infrastruktur Surabaya</p>
            </div>
          </div>

          <p className="text-xs font-bold text-slate-400 mb-3 tracking-widest">MENU UTAMA</p>

          <div className="space-y-2">
            {[
              ['dashboard', 'dashboard', 'Dashboard'],
              ['buat', 'create', 'Buat Laporan'],
              ['riwayat', 'history', 'Riwayat Laporan'],
              ['profil', 'profile', 'Profil Saya']
            ].map(([id, icon, label]) => (
              <button
                key={id}
                onClick={() => {
                  setMenu(id)
                  setDetail(null)
                  if (id === 'profil') {
                    setProfileName(nama)
                    setProfileFeedback('')
                  }
                }}
                aria-current={menu === id ? 'page' : undefined}
                className={`menu-item w-full text-left px-4 py-3 rounded-xl font-medium flex gap-3 ${
                  menu === id ? 'menu-active text-white' : 'text-slate-600 hover:bg-teal-50'
                }`}
              >
                <span className="dashboard-menu-icon"><ResidentIcon name={icon} /></span>
                {label}
              </button>
            ))}
          </div>

          <div className="mt-10 border-t pt-5">
            <button
              onClick={async () => {
                const { error } = await supabase.auth.signOut()
                if (error) alert(`Gagal keluar: ${error.message}`)
              }}
              className="w-full text-left px-4 py-3 text-red-600 hover:bg-red-50 rounded-xl"
            >
              <ArrowIcon small /> Keluar
            </button>
          </div>
        </aside>

        {/* KONTEN */}
        <main key={menu} className="dashboard-main flex-1 p-5 md:p-10 overflow-hidden">
          {/* HEADER */}
          <div className="dashboard-page-header flex flex-wrap justify-between items-center gap-4 mb-8">
            <div>
              <p className="dashboard-page-eyebrow text-sm text-slate-500">Portal Infrastruktur Kota Surabaya</p>
              <h2 className="dashboard-page-title text-2xl md:text-3xl font-bold mt-1 tracking-tight">
                {menu === 'dashboard' && 'Dashboard'}
                {menu === 'buat' && 'Buat Laporan'}
                {menu === 'riwayat' && 'Riwayat Laporan'}
                {menu === 'profil' && 'Profil Saya'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {menu === 'buat' && (
                <button
                  type="button"
                  onClick={() => setHalaman('beranda')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <ArrowIcon direction="left" small />
                  Kembali ke Beranda
                </button>
              )}
              <div className="dashboard-user-card flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2 shadow-sm">
                <div className="avatar flex h-10 w-10 items-center justify-center rounded-full font-bold text-white">
                  {nama.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold">{nama}</p>
                  <p className="text-xs text-slate-500">Warga</p>
                </div>
              </div>
            </div>
          </div>

          {statusNotification && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900" role="status">
              <span>{statusNotification}</span>
              <button type="button" onClick={() => setStatusNotification('')} className="font-bold text-teal-800">Tutup</button>
            </div>
          )}

          {/* DASHBOARD */}
          {menu === 'dashboard' && (
            <>
              <div className="dashboard-hero reveal rounded-3xl p-8 md:p-10 text-white mb-8">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight">Halo, {nama}!</h3>
                <p className="text-teal-50/80 mt-2 max-w-md">
                  Sampaikan laporan dan ikut membangun lingkungan yang lebih baik.
                </p>
                <button
                  onClick={() => setMenu('buat')}
                  className="btn-light dashboard-create-button mt-6 bg-white text-slate-900 px-5 py-3 rounded-xl font-bold"
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  Buat Laporan
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
                {[
                  ['Total Laporan', total, 'reports'],
                  ['Menunggu', menunggu, 'waiting'],
                  ['Diproses', diproses, 'processing'],
                  ['Selesai', selesai, 'done']
                ].map(([label, angka, icon], i) => (
                  <div
                    key={label}
                    className="reveal"
                    style={{ '--d': `${i * 100}ms` }}
                  >
                    <div className="dashboard-stat-card bg-white rounded-2xl p-6">
                      <div className={`dashboard-stat-icon is-${icon}`}>
                        <ResidentIcon name={icon} />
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
                    Lihat Semua <ArrowIcon small />
                  </button>
                </div>

                {laporan.length === 0 && (
                  <p className="text-slate-400 text-sm py-6 text-center">
                    Belum ada laporan. Yuk buat laporan pertamamu!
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
            <div className="dashboard-panel dashboard-form-panel reveal bg-white rounded-2xl p-6 md:p-8 max-w-3xl">
              <div className="mb-7">
                <h3 className="text-xl font-bold">Formulir Laporan Infrastruktur</h3>
                <p className="text-sm text-slate-500 mt-2">
                  Isi informasi laporan dengan jelas dan benar.
                </p>
              </div>

              <form onSubmit={kirimLaporan} className="space-y-5">
                <div>
                  <label className="block font-semibold text-sm mb-2">Judul Laporan</label>
                  <input
                    name="judul"
                    value={form.judul}
                    onChange={ubahForm}
                    required
                    maxLength={120}
                    minLength={4}
                    placeholder="Contoh: Jalan rusak di RT 03"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Kategori Infrastruktur</label>
                  <select
                    name="kategori"
                    value={form.kategori}
                    onChange={ubahForm}
                    required
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-white outline-none"
                  >
                    <option value="">Pilih kategori</option>
                    {kategoriList.map(kategori => <option key={kategori} value={kategori}>{kategori}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Alamat atau Patokan Lokasi</label>
                  <input
                    name="lokasi"
                    value={form.lokasi}
                    onChange={ubahForm}
                    required
                    minLength={3}
                    maxLength={200}
                    placeholder="Contoh: Jalan Ahmad Yani, depan halte Margorejo"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Titik Lokasi Kejadian</label>
                  <p className="text-sm text-slate-500 mb-3">
                    Pilih kecamatan untuk memusatkan peta, lalu klik titik kerusakan yang tepat.
                  </p>
                  <div className="report-location-picker">
                    <Suspense fallback={<div className="map-loading">Memuat peta...</div>}>
                      <SurabayaMap
                        location={SURABAYA_CENTER}
                        bounds={SURABAYA_BOUNDS}
                        picker
                        selectedLocation={selectedLocation}
                        currentLocationRequest={currentLocationRequest}
                        selectedDistrict={form.kecamatan}
                        onDistrictSelect={pilihKecamatan}
                        onLocationSelect={pilihTitikLokasi}
                        onCurrentLocationError={message => {
                          currentLocationRequestSequence.current += 1
                          setCurrentLocationLoading(false)
                          setCurrentLocationRequest(null)
                          setCurrentLocationMessage(message)
                        }}
                      />
                    </Suspense>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Pilih kecamatan dari kontrol di peta; klik peta untuk menentukan titik yang tepat.
                  </p>
                  <div className="current-location-card">
                    <div className="current-location-copy">
                      <strong>Lokasi terkini</strong>
                      <p>Gunakan lokasi perangkat untuk menandai posisi Anda di peta.</p>
                    </div>
                    <button
                      type="button"
                      className="current-location-button"
                      onClick={ambilLokasiSaatIni}
                      disabled={currentLocationLoading}
                    >
                      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
                        <circle cx="12" cy="10" r="2.5" />
                      </svg>
                      {currentLocationLoading ? 'Mengambil lokasi...' : 'Gunakan lokasi saya'}
                    </button>
                  </div>
                  {currentLocationMessage && (
                    <p className="current-location-message" role="alert">{currentLocationMessage}</p>
                  )}
                  {selectedLocation ? (
                    <>
                      <p className="text-sm text-emerald-700 mt-2" role="status">
                        Titik dipilih di Kecamatan {selectedLocation.district}: {formatKoordinat(selectedLocation.latitude)}, {formatKoordinat(selectedLocation.longitude)}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                          href={urlStreetView(selectedLocation)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="location-street-view-link inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                        >
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                            <circle cx="12" cy="10" r="2.5" />
                          </svg>
                          Lihat lokasi (Street View)
                        </a>
                        <a
                          href={urlGoogleMaps(selectedLocation)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center rounded-xl border border-teal-200 bg-white px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
                        >
                          Buka di Google Maps
                        </a>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        Terbuka di tab baru, gunakan untuk memastikan titik sesuai dengan lokasi kejadian.
                      </p>
                    </>
                  ) : (
                    <p className={locationPickerFeedback ? 'text-sm text-red-600 mt-2' : 'text-sm text-slate-500 mt-2'} role="status">
                      {locationPickerFeedback || 'Belum ada titik lokasi yang dipilih.'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Deskripsi Kerusakan</label>
                  <textarea
                    name="deskripsi"
                    value={form.deskripsi}
                    onChange={ubahForm}
                    required
                    minLength={5}
                    maxLength={2000}
                    rows="5"
                    placeholder="Jelaskan permasalahan yang ingin dilaporkan..."
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-sm mb-2">Foto Bukti (Opsional)</label>
                  <input
                    ref={fotoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const selectedFile = e.target.files?.[0] ?? null
                      if (selectedFile && !reportImageExtensions[selectedFile.type]) {
                        alert('Pilih foto berformat JPG, PNG, atau WebP.')
                        e.target.value = ''
                        pilihFoto(null)
                        setForm(currentForm => ({ ...currentForm, tampilkanFotoPublik: false }))
                        return
                      }
                      if (selectedFile && selectedFile.size > maxReportImageSize) {
                        alert('Ukuran foto maksimal 5 MB.')
                        e.target.value = ''
                        pilihFoto(null)
                        setForm(currentForm => ({ ...currentForm, tampilkanFotoPublik: false }))
                        return
                      }
                      pilihFoto(selectedFile)
                      if (!selectedFile) {
                        setForm(currentForm => ({ ...currentForm, tampilkanFotoPublik: false }))
                      }
                    }}
                    className="w-full border border-dashed border-slate-300 rounded-xl p-3 text-sm bg-slate-50"
                  />
                  <p className="text-xs text-slate-400 mt-2">
                    JPG, PNG, atau WebP maksimal 5 MB. Foto bersifat privat secara default dan hanya akan tampil publik jika Anda mengizinkannya secara terpisah.
                  </p>
                  {foto && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      {fotoPreviewUrl && <img src={fotoPreviewUrl} alt="Pratinjau foto bukti" className="h-16 w-16 rounded-lg object-cover" />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-700">{foto.name}</p>
                        <p className="text-xs text-slate-500">{(foto.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                      <button type="button" onClick={() => { pilihFoto(null); if (fotoInputRef.current) fotoInputRef.current.value = ''; setForm(currentForm => ({ ...currentForm, tampilkanFotoPublik: false })) }} className="rounded-lg px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50">Hapus</button>
                    </div>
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
                    <strong>Tampilkan laporan di peta publik</strong>
                    <span>
                      Lokasi, judul, kategori, dan keterangan langsung dapat dilihat semua pengunjung tanpa login. Foto tetap privat kecuali Anda memberi izin terpisah.
                    </span>
                  </span>
                </label>

                <label className={`public-map-consent ${!form.tampilkanDiPeta ? 'opacity-60' : ''}`}>
                  <input
                    type="checkbox"
                    name="tampilkanFotoPublik"
                    checked={form.tampilkanFotoPublik}
                    disabled={!form.tampilkanDiPeta || !foto}
                    onChange={ubahForm}
                  />
                  <span>
                    <strong>Izinkan foto bukti ditampilkan secara publik (opsional)</strong>
                    <span>
                      Foto tetap privat secara default. Centang ini hanya jika foto tidak memuat wajah, nomor rumah, atau informasi pribadi.
                    </span>
                  </span>
                </label>

                {formFeedback && (
                  <p className={`rounded-xl px-4 py-3 text-sm ${formFeedback.startsWith('Laporan berhasil') ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`} role="status">
                    {formFeedback}
                  </p>
                )}

                <div className="flex flex-wrap gap-3 pt-3">
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="btn-primary text-white px-6 py-3 rounded-xl font-bold disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {reportSubmitting ? 'Mengirim...' : 'Kirim Laporan'}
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
              <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h3 className="font-bold text-lg">Riwayat Laporan Saya</h3>
                  <p className="mt-1 text-sm text-slate-500">Cari laporan, saring berdasarkan status, atau unduh riwayat.</p>
                </div>
                <button type="button" onClick={() => exportMyReportsCsv(filteredMyReports)} disabled={filteredMyReports.length === 0} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Unduh CSV</button>
              </div>
              <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <label className="text-sm font-semibold text-slate-600">Cari laporan
                  <input type="search" value={historySearch} onChange={event => { setHistorySearch(event.target.value); setHistoryPage(1) }} placeholder="Kode, judul, kategori, lokasi, kecamatan" className="mt-1 block w-full rounded-xl border border-slate-200 px-4 py-2.5" />
                </label>
                <label className="text-sm font-semibold text-slate-600">Filter status
                  <select value={historyStatusFilter} onChange={event => { setHistoryStatusFilter(event.target.value); setHistoryPage(1) }} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                    {['Semua status', 'Menunggu', 'Diproses', 'Selesai'].map(status => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <label className="text-sm font-semibold text-slate-600">Filter kecamatan
                  <select value={historyDistrictFilter} onChange={event => { setHistoryDistrictFilter(event.target.value); setHistoryPage(1) }} className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                    <option value="Semua kecamatan">Semua kecamatan</option>
                    {SURABAYA_DISTRICTS.map(district => <option key={district.name} value={district.name}>{district.name}</option>)}
                  </select>
                </label>
              </div>

              {laporan.length === 0 ? (
                <p className="text-slate-500 py-8 text-center">Belum ada laporan.</p>
              ) : filteredMyReports.length === 0 ? (
                <p className="text-slate-500 py-8 text-center">Tidak ada laporan yang cocok dengan pencarian atau filter.</p>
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
                      {paginatedMyReports.map((item) => (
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
                              onClick={() => {
                                const selectionChanged = detail?.dbId !== item.dbId
                                setDetail(item)
                                if (selectionChanged) {
                                  setDetailHistory([])
                                  setDetailHistoryError('')
                                  setDetailHistoryLoading(true)
                                }
                              }}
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
              {filteredMyReports.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-sm text-slate-500">Menampilkan {(safeHistoryPage - 1) * historyPageSize + 1}–{Math.min(safeHistoryPage * historyPageSize, filteredMyReports.length)} dari {filteredMyReports.length} laporan</p>
                  <div className="flex items-center gap-2">
                    <button type="button" disabled={safeHistoryPage <= 1} onClick={() => setHistoryPage(page => Math.max(1, page - 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Sebelumnya</button>
                    <span className="px-2 text-sm font-semibold text-slate-600">{safeHistoryPage} / {historyPageCount}</span>
                    <button type="button" disabled={safeHistoryPage >= historyPageCount} onClick={() => setHistoryPage(page => Math.min(historyPageCount, page + 1))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40">Berikutnya</button>
                  </div>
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
                  {detail.kecamatan && <p className="text-sm mt-2">Kecamatan: {detail.kecamatan}</p>}
                  <p className="text-sm mt-2">Deskripsi: {detail.deskripsi || 'Data contoh'}</p>
                  <p className="text-sm mt-2">Status: {detail.status}</p>
                  <p className="text-xs text-slate-500 mt-2">Tanggal: {detail.tanggal}</p>
                  {detail.adminNote && (
                    <div className="mt-4 rounded-xl border border-teal-100 bg-white p-4">
                      <p className="text-sm font-bold text-teal-800">Catatan admin</p>
                      <p className="mt-1 text-sm text-slate-700">{detail.adminNote}</p>
                    </div>
                  )}
                  <div className="mt-4 rounded-xl border border-teal-100 bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-teal-800">Pengaturan publikasi peta</p>
                        <p className="mt-1 text-sm text-slate-600">Status: <strong>{detail.tampilkanDiPeta ? 'Tampil di peta publik' : 'Tidak ditampilkan'}</strong></p>
                        <p className="mt-1 text-xs text-slate-500">Persetujuan Anda langsung mengatur publikasi lokasi. Laporan Selesai tidak ditampilkan di peta aktif; foto membutuhkan izin terpisah.</p>
                      </div>
                      {detail.tampilkanDiPeta ? (
                        <div className="flex flex-wrap gap-2">
                          <button type="button" disabled={publicationSaving} onClick={() => void changePublicConsent(detail, false, false)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50">{publicationSaving ? 'Menyimpan...' : 'Tarik dari peta'}</button>
                        </div>
                      ) : (
                        <button type="button" disabled={publicationSaving} onClick={() => void changePublicConsent(detail, true, false)} className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{publicationSaving ? 'Menyimpan...' : 'Tampilkan di peta'}</button>
                      )}
                    </div>
                    {detail.tampilkanDiPeta && detail.adaFoto && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-700">Publikasi foto bukti</p>
                          <p className="text-xs text-slate-500">{detail.tampilkanFotoPublik ? 'Foto saat ini diizinkan untuk tampil publik.' : 'Foto tetap privat.'}</p>
                        </div>
                        <button type="button" disabled={publicationSaving} onClick={() => void changePublicConsent(detail, true, !detail.tampilkanFotoPublik)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">{detail.tampilkanFotoPublik ? 'Jadikan foto privat' : 'Ajukan publikasi foto'}</button>
                      </div>
                    )}
                  </div>
                  <div className="mt-5 border-t border-teal-100 pt-4">
                    <h5 className="font-bold">Riwayat penanganan</h5>
                    {detailHistoryLoading ? (
                      <p className="mt-2 text-sm text-slate-500">Memuat riwayat...</p>
                    ) : detailHistoryError ? (
                      <p className="mt-2 text-sm text-amber-700">{detailHistoryError}</p>
                    ) : detailHistory.length === 0 ? (
                      <p className="mt-2 text-sm text-slate-500">Belum ada catatan aktivitas.</p>
                    ) : (
                      <ol className="mt-3 space-y-3">
                        {detailHistory.map(activity => (
                          <li key={activity.id} className="border-l-2 border-teal-200 pl-3">
                            <p className="text-sm font-semibold">{activity.event_type === 'DIBUAT' ? 'Laporan diterima' : activity.event_type === 'STATUS' ? `Status: ${activity.status}` : activity.event_type === 'PUBLIKASI' ? 'Persetujuan publikasi peta' : 'Catatan admin diperbarui'}</p>
                            {activity.note && <p className="mt-1 text-sm text-slate-600">{activity.note}</p>}
                            <time className="mt-1 block text-xs text-slate-400">{new Date(activity.created_at).toLocaleString('id-ID')}</time>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PROFIL */}
          {menu === 'profil' && (
            <div className="dashboard-panel reveal bg-white rounded-2xl p-6 max-w-2xl">
              <div className="flex items-center gap-4 mb-8">
                <div className="avatar w-16 h-16 text-white rounded-full flex items-center justify-center text-2xl font-bold">
                  {(nama || 'W').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-xl">{nama}</h3>
                  <p className="text-sm text-slate-500">{user?.email || 'Akun Warga'}</p>
                </div>
              </div>

              <form
                onSubmit={async event => {
                  event.preventDefault()
                  const normalizedName = profileName.trim()
                  if (normalizedName.length < 3) {
                    setProfileFeedback('Nama minimal 3 karakter.')
                    return
                  }
                  setProfileSaving(true)
                  setProfileFeedback('')
                  const { data, error } = await supabase.auth.updateUser({
                    data: { full_name: normalizedName }
                  })
                  setProfileSaving(false)
                  if (error) {
                    setProfileFeedback(`Gagal menyimpan profil: ${error.message}`)
                    return
                  }
                  setNama(data.user?.user_metadata?.full_name || normalizedName)
                  setProfileFeedback('Profil berhasil disimpan.')
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-semibold mb-2" htmlFor="profile-full-name">Nama Lengkap</label>
                  <input
                    id="profile-full-name"
                    value={profileName}
                    onChange={event => setProfileName(event.target.value)}
                    maxLength={80}
                    required
                    className="w-full border border-slate-200 rounded-xl px-4 py-3"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-2">Email</label>
                  <input value={user?.email ?? ''} readOnly className="w-full border border-slate-200 rounded-xl px-4 py-3 bg-slate-50 text-slate-500" />
                  <p className="mt-1 text-xs text-slate-400">Email akun tidak dapat diubah dari halaman ini.</p>
                </div>
                {profileFeedback && (
                  <p className={`rounded-xl px-4 py-3 text-sm ${profileFeedback.startsWith('Profil berhasil') ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`} role="status">
                    {profileFeedback}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="btn-primary mt-2 text-white px-6 py-3 rounded-xl font-semibold disabled:opacity-60"
                >
                  {profileSaving ? 'Menyimpan...' : 'Simpan Profil'}
                </button>
              </form>
              <div className="mt-8 border-t border-slate-100 pt-6">
                <h4 className="font-bold text-slate-800">Notifikasi perubahan status</h4>
                <p className="mt-1 text-sm text-slate-500">Aktifkan notifikasi browser agar mendapat pemberitahuan saat status laporan berubah, saat halaman tetap terbuka di latar belakang.</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button type="button" disabled={browserNotificationPermission === 'granted' || browserNotificationPermission === 'unsupported'} onClick={() => void enableBrowserNotifications()} className="rounded-xl border border-teal-200 px-4 py-2.5 text-sm font-semibold text-teal-800 disabled:cursor-not-allowed disabled:opacity-50">{browserNotificationPermission === 'granted' ? 'Notifikasi aktif' : browserNotificationPermission === 'unsupported' ? 'Tidak didukung browser' : 'Aktifkan notifikasi browser'}</button>
                  <span className="text-xs text-slate-500">Izin: {browserNotificationPermission}</span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    )
  }

  // BERANDA KOCAK
  return (
    <div className="laporcak-site min-h-screen text-slate-800">
      {progressBar}

      <nav className={`laporcak-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="laporcak-nav-inner">
          <a className="laporcak-brand" href="#beranda" aria-label="KoCAK beranda">
            <img className="laporcak-brand-mark" src="/kocak-logo.png" alt="" />
            <span><strong>KoCAK</strong><small>Komplain Cak</small></span>
          </a>
          <div className="laporcak-nav-links">
            <a href="#beranda">Beranda</a>
            <a href="#layanan">Jenis Kerusakan</a>
            <a href="#peta">Peta Surabaya</a>
            <a href="#cara-kerja">Cara Kerja</a>
            <a href="#statistik">Statistik</a>
          </div>
          <div className="laporcak-nav-actions">
            {user ? (
              <>
                <span className="laporcak-login-status" role="status" aria-label="Status akun: sudah login" title="Anda sudah login">
                  <span aria-hidden="true">✓</span>
                  <span className="laporcak-login-status-label">Sudah login</span>
                </span>
                <button
                  className="laporcak-login"
                  onClick={() => {
                    setMenu('dashboard')
                    setHalaman('dashboard')
                  }}
                >
                  Dashboard
                </button>
              </>
            ) : (
              <button className="laporcak-login" onClick={() => setHalaman('login')}>Login Sekarang</button>
            )}
            <button
              className="laporcak-primary"
              onClick={() => {
                if (user) {
                  setMenu('buat')
                  setHalaman('dashboard')
                } else {
                  setHalaman('register')
                }
              }}
            >
              Buat Laporan <ArrowIcon />
            </button>
          </div>
        </div>
      </nav>

      <main>
        <section id="beranda" className="laporcak-hero">
          <div className="laporcak-hero-grid" aria-hidden="true" />
          <div className="laporcak-hero-ambient" aria-hidden="true"><i /><i /><i /></div>
          <div className="laporcak-hero-inner">
            <div className="laporcak-hero-copy">
              <div className="laporcak-eyebrow">PLATFORM LAPORAN INFRASTRUKTUR KOTA SURABAYA</div>
              <h1>Surabaya lebih baik, <em>dimulai dari laporanmu.</em></h1>
              <p>Jalan berlubang, saluran tersumbat, lampu jalan mati, hingga trotoar rusak—laporkan titik masalah di 31 kecamatan dan pantau tindak lanjutnya secara transparan.</p>
              <div className="laporcak-hero-actions">
                <button
                  className="laporcak-cta"
                  onClick={() => {
                    if (user) {
                      setMenu('buat')
                      setHalaman('dashboard')
                    } else {
                      setHalaman('login')
                    }
                  }}
                >
                  {user ? 'Buat Laporan' : 'Login Sekarang'} <ArrowIcon />
                </button>
                <a className="laporcak-outline" href="#peta">Jelajahi Peta Surabaya</a>
              </div>
              <div className="laporcak-hero-proof"><span className="laporcak-live-pulse" /> Peta dan laporan diperbarui secara berkala</div>
            </div>

            <div className="laporcak-hero-panel">
              <div className="laporcak-panel-top"><span>PETA INTERAKTIF SURABAYA</span><span className="laporcak-live-label">31 KECAMATAN</span></div>
              <div className="laporcak-city-map">
                <Suspense fallback={<div className="laporcak-city-map-loading" role="status">Memuat peta kecamatan…</div>}>
                  <SurabayaMapPreview
                    selectedDistrict={heroDistrictSelected}
                    onDistrictSelect={setHeroDistrictSelected}
                  />
                </Suspense>
              </div>
              <div className="laporcak-panel-stats">
                <div><strong>{reportSummary?.total_count == null ? '—' : <CountUp to={reportSummary.total_count} duration={1200} />}</strong><span>Total laporan</span></div>
                <div><strong>{reportSummary?.processing_count == null ? '—' : <CountUp to={reportSummary.processing_count} duration={1200} />}</strong><span>Sedang ditangani</span></div>
                <div><strong>{reportSummary?.completed_count == null ? '—' : <CountUp to={reportSummary.completed_count} duration={1200} />}</strong><span>Terselesaikan</span></div>
              </div>
              <div className="laporcak-panel-foot">Pembaruan: {summaryLiveStatus === 'live' ? 'Realtime aktif' : summaryLiveStatus === 'error' ? 'Koneksi terputus' : 'Menghubungkan…'}</div>
            </div>
          </div>
          <div className="laporcak-hero-bottom"><span>31 KECAMATAN</span><span>1 KOTA</span><span>1 TUJUAN: INFRASTRUKTUR LEBIH BAIK</span></div>
        </section>

        <section id="layanan" className="laporcak-services section-wrap">
          <div className="laporcak-section-heading reveal" data-reveal="left">
            <span className="laporcak-kicker">APA YANG BISA DILAPORKAN?</span>
            <h2>Masalah infrastruktur, <em>satu pintu.</em></h2>
            <p>Pilih kategori yang paling sesuai dengan kondisi di lapangan.</p>
          </div>
          <div className="laporcak-service-grid" role="region" aria-label="Kategori laporan infrastruktur" tabIndex={0}>
            {[
              ['01', 'Jalan rusak & berlubang', 'Kerusakan aspal, jalan ambles, atau permukaan jalan membahayakan.'],
              ['02', 'Drainase & banjir', 'Saluran tersumbat, genangan, limpasan air, atau gorong-gorong rusak.'],
              ['03', 'Penerangan jalan', 'Lampu PJU mati, tiang rusak, atau penerangan yang tidak memadai.'],
              ['04', 'Trotoar & pedestrian', 'Trotoar pecah, jalur difabel terhalang, atau penutup drainase hilang.'],
              ['05', 'Jembatan & gorong-gorong', 'Kerusakan struktur, pagar pengaman, atau akses penyeberangan.'],
              ['06', 'Rambu & marka jalan', 'Rambu hilang, marka pudar, atau perlengkapan keselamatan rusak.'],
              ['07', 'Fasilitas umum', 'Halte, bangku taman, fasilitas olahraga, dan sarana publik lainnya.'],
              ['08', 'Taman & ruang publik', 'Area hijau, pohon pelindung, dan ruang publik yang perlu perbaikan.']
            ].map(([no, title, description], index) => (
              <article className="laporcak-service-card reveal" data-reveal="zoom" style={{ '--d': `${index * 70}ms` }} key={no}>
                <div className="laporcak-service-card-top"><span>{no}</span></div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="peta" ref={mapSectionRef} className="laporcak-map-section">
          <div className="section-wrap">
            <div className="laporcak-map-heading reveal" data-reveal="left">
              <div>
                <h2>Lihat kondisi <em>Surabaya.</em></h2>
                <p>Setiap kecamatan memiliki warna wilayah sendiri. Pilih kecamatan pada legenda untuk menyaring titik laporan.</p>
              </div>
              <div className="laporcak-map-count"><strong>{selectedDistrictFilter ? mapReports.filter(report => report.district === selectedDistrictFilter).length : mapReports.length}</strong><span>{selectedDistrictFilter ? `laporan di ${selectedDistrictFilter}` : 'laporan publik'}</span></div>
            </div>

            <div className="laporcak-map-card reveal" data-reveal="zoom">
              <div className="laporcak-map-toolbar">
                <div><span className="laporcak-map-indicator" /> Peta administrasi 31 kecamatan</div>
                <div className="laporcak-map-toolbar-right">
                  {selectedDistrictFilter && <button type="button" onClick={() => setSelectedDistrictFilter('')}>Hapus filter: {selectedDistrictFilter} ×</button>}
                  {mapLiveStatus !== 'error' && (
                    <span title={mapLoadError || mapRealtimeError || undefined}>
                      {mapLiveStatus === 'live' ? '● Live' : '◌ Menghubungkan'}
                    </span>
                  )}
                </div>
              </div>
              <div className="laporcak-map-stage">
                <Suspense fallback={null}>
                  <SurabayaMap
                    location={SURABAYA_CENTER}
                    bounds={SURABAYA_BOUNDS}
                    reports={mapReports}
                    focusReportId={mapFocusRequest.reportId}
                    focusRequestVersion={mapFocusRequest.version}
                    selectedDistrict={selectedDistrictFilter}
                    onDistrictSelect={setSelectedDistrictFilter}
                  />
                </Suspense>
              </div>
              <div className="laporcak-map-footer">
                <span>Warna bidang = kecamatan · Pin kuning = Menunggu · Biru = Diproses</span>
              </div>
            </div>

            <div className="laporcak-public-reports-heading reveal" data-reveal="left">
              <div><span className="laporcak-kicker">SELURUH SURABAYA</span><h3>Aktivitas infrastruktur terkini</h3></div>
              <span>{activityReports.length} laporan</span>
            </div>
            {mapPhotoError && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800" role="status">{mapPhotoError}</p>}
            {activityReports.length === 0 ? (
              <div className="laporcak-empty-state">
                Belum ada aktivitas publik di Surabaya. Laporan langsung tampil tanpa menunggu review jika pengirim mengizinkan publikasi, termasuk status Menunggu dan Diproses. Foto memerlukan izin terpisah dan titik lokasi laporan.
                {!user && (
                  <span className="mt-2 block">
                    Sudah mengirim laporan?{' '}
                    <button type="button" className="font-semibold text-teal-700" onClick={() => setHalaman('login')}>
                      Masuk untuk melihat aktivitas akun Anda →
                    </button>
                  </span>
                )}
              </div>
            ) : (
              <div className="laporcak-public-report-grid">
                {activityReports.slice(0, 6).map((report, index) => (
                  <article key={report.key} className="laporcak-public-report reveal" data-reveal="zoom" style={{ '--d': `${index * 70}ms` }}>
                    {report.fotoUrl && <img src={report.fotoUrl} alt={`Foto ${report.judul}`} />}
                    <div>
                      <span>{report.id}</span>
                      <h4>{report.judul}</h4>
                      <p>{report.kategori} · {report.kecamatan || 'Surabaya'}</p>
                      <small>{report.lokasi}</small>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">
                          {report.isOwn ? (report.publicReport ? 'Laporan Anda · Publik' : 'Laporan Anda · Pribadi') : 'Laporan Warga · Publik'}
                        </span>
                        <span className={`rounded-full px-3 py-1 ${statusWarna(report.status)}`}>{report.status}</span>
                      </div>
                      {report.publicReport && (
                        <button type="button" onClick={() => focusPublicReport(report.publicReport)}>Lihat di peta →</button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
            {user && !publicActivityReports.some(report => !report.isOwn) && (
              <p className="mt-4 text-xs text-slate-500">
                Belum ada laporan publik warga lain. Laporan yang diizinkan pemilik tampil langsung, termasuk yang berstatus Menunggu atau Diproses.
              </p>
            )}
          </div>
        </section>

        <section id="cara-kerja" className="laporcak-how section-wrap">
          <div className="laporcak-section-heading reveal" data-reveal="left"><span className="laporcak-kicker">ALUR PELAPORAN</span><h2>Dari temuan menjadi <em>tindakan.</em></h2><p>Alur sederhana untuk membantu laporan sampai kepada pihak yang menangani.</p></div>
          <div className="laporcak-steps">
            {[
              ['01', 'Temukan masalah', 'Tandai titik kerusakan dan pilih kecamatan yang sesuai.'],
              ['02', 'Kirim laporan', 'Tambahkan kategori, deskripsi, dan foto pendukung bila ada.'],
              ['03', 'Pantau proses', 'Lihat status Menunggu, Diproses, hingga Selesai.'],
              ['04', 'Cek hasilnya', 'Pantau pembaruan dan bukti tindak lanjut dari petugas.']
            ].map(([number, title, description], index) => <article className="reveal" data-reveal="zoom" style={{ '--d': `${index * 90}ms` }} key={number}><b>{number}</b><h3>{title}</h3><p>{description}</p></article>)}
          </div>
        </section>

        <section id="statistik" className="laporcak-impact">
          <div className="section-wrap">
            <div className="laporcak-impact-heading reveal" data-reveal="left"><span className="laporcak-kicker">DATA TERBUKA</span><h2>Perkembangan laporan <em>Surabaya.</em></h2><p>Ringkasan laporan yang tercatat di KoCAK.</p></div>
            <div className="laporcak-impact-grid reveal" data-reveal="zoom">
              {[
                [reportSummary?.total_count, 'Laporan masuk'],
                [reportSummary?.pending_count, 'Menunggu penanganan'],
                [reportSummary?.processing_count, 'Sedang diproses'],
                [reportSummary?.completed_count, 'Terselesaikan']
              ].map(([value, label]) => <div key={label}><strong>{value === undefined ? '—' : <CountUp to={value} />}</strong><span>{label}</span></div>)}
            </div>
            {summaryError && <p className="mt-5 text-sm text-white/70">{summaryError}</p>}
          </div>
        </section>

        <section className="laporcak-final-cta section-wrap reveal" data-reveal="zoom">
          <div><span className="laporcak-kicker">KOTA KITA, TANGGUNG JAWAB KITA</span><h2>Melihat kerusakan? <em>Jangan diam.</em></h2><p>Sampaikan laporan dengan lokasi yang jelas agar masalah infrastruktur lebih mudah ditindaklanjuti.</p></div>
          <button
            type="button"
            onClick={() => {
              if (user) {
                setMenu('buat')
                setHalaman('dashboard')
              } else {
                setHalaman('register')
              }
            }}
          >
            Mulai Buat Laporan <ArrowIcon />
          </button>
        </section>
      </main>

      <footer className="laporcak-footer reveal" data-reveal="left">
        <div className="section-wrap">
          <div className="laporcak-footer-main">
            <a className="laporcak-brand" href="#beranda">
              <img className="laporcak-brand-mark" src="/kocak-logo.png" alt="" />
              <span><strong>KoCAK</strong><small>Komplain Cak</small></span>
            </a>
            <p>Platform pelaporan infrastruktur publik untuk Kota Surabaya.</p>
            <div className="laporcak-footer-contact">
              <span>Informasi lebih lanjut</span>
              <a href="mailto:putraardian848@gmail.com">putraardian848@gmail.com</a>
              <a href="tel:+6283846065216">+62 838 4606 5216</a>
            </div>
          </div>
          <small className="laporcak-footer-copyright">© 2026 KoCAK</small>
        </div>
      </footer>
      {user && <SupportChatbot />}
    </div>
  )
}

export default App
