import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const authPersistenceKey = 'laporcak-auth-persistence'
const legacyAuthPersistenceKey = 'laporwarga-auth-persistence'

const authStorage = {
  getItem(key) {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key)
  },
  setItem(key, value) {
    const persistenceMode = localStorage.getItem(authPersistenceKey) ?? localStorage.getItem(legacyAuthPersistenceKey)
    const useSessionStorage = persistenceMode === 'session'
    const targetStorage = useSessionStorage ? sessionStorage : localStorage
    const otherStorage = useSessionStorage ? localStorage : sessionStorage

    otherStorage.removeItem(key)
    targetStorage.setItem(key, value)
  },
  removeItem(key) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  }
}

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Konfigurasi Supabase belum lengkap')
}

export const setAuthSessionPersistence = (rememberMe) => {
  localStorage.setItem(authPersistenceKey, rememberMe ? 'local' : 'session')
  localStorage.removeItem(legacyAuthPersistenceKey)
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: authStorage
  }
})
