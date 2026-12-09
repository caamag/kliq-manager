import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler, tokenStore } from './api'
import type { Establishment, Me } from './types'

type AuthState = {
  establishment: Establishment | null
  /** admin ou profissional (com o próprio perfil) */
  me: Me | null
  isAdmin: boolean
  setMe: (m: Me) => void
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: { name: string; email: string; password: string }) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
  setEstablishment: (e: Establishment) => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [establishment, setEstablishment] = useState<Establishment | null>(null)
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(Boolean(tokenStore.get()))

  const logout = useCallback(() => {
    tokenStore.clear()
    setEstablishment(null)
    setMe(null)
  }, [])

  const loadSession = useCallback(async () => {
    const [est, who] = await Promise.all([api<Establishment>('/establishment'), api<Me>('/me')])
    setMe(who)
    setEstablishment(est)
  }, [])

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) return
    try {
      await loadSession()
    } catch {
      logout()
    } finally {
      setLoading(false)
    }
  }, [logout, loadSession])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    refresh()
  }, [logout, refresh])

  const start = async (token: string) => {
    tokenStore.set(token)
    try { sessionStorage.removeItem('kliq.intro') } catch { /* sem storage */ }
    await loadSession()
  }

  const login = async (email: string, password: string) => {
    const { token } = await api<{ token: string }>('/auth/login', { method: 'POST', json: { email, password } })
    await start(token)
  }

  const register = async (data: { name: string; email: string; password: string }) => {
    const { token } = await api<{ token: string }>('/auth/register', { method: 'POST', json: data })
    await start(token)
  }

  return (
    <AuthContext.Provider value={{ establishment, me, isAdmin: me?.role === 'admin', setMe, loading, login, register, logout, refresh, setEstablishment }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}
