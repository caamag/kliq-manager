/** Cliente HTTP da API do kliq manager. Em dev, o Vite faz proxy de /api para a porta 3000. */
import { t, translateServer } from './i18n'

const BASE = import.meta.env.VITE_API_URL ?? '/api'
const TOKEN_KEY = 'kliq.token'

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export const tokenStore = {
  get: () => {
    try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
  },
  set: (t: string) => {
    try { localStorage.setItem(TOKEN_KEY, t) } catch { /* modo privado */ }
  },
  clear: () => {
    try { localStorage.removeItem(TOKEN_KEY) } catch { /* modo privado */ }
  },
}

let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn }

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = tokenStore.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let body = init.body
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(init.json)
  }

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers, body })
  } catch {
    throw new ApiError(0, t('Sem conexão com o servidor. Verifique se a API está rodando.'))
  }

  if (res.status === 401 && token) onUnauthorized?.()
  if (!res.ok) {
    let msg = t('Algo deu errado. Tente novamente.')
    try {
      const data = await res.json()
      const raw = Array.isArray(data.message) ? data.message[0] : data.message
      if (raw) msg = translateServer(String(raw))
    } catch { /* corpo vazio */ }
    throw new ApiError(res.status, msg)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}
