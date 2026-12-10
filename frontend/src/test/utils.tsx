import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../lib/auth'
import { todayLocal } from '../lib/format'

export type Call = { method: string; path: string; body: unknown }
type Reply = unknown | { __status: number; body: unknown }
type Handler = { method?: string; path: string | RegExp; reply: (call: Call) => Reply }

/** Resposta com status específico (erro, 204…) */
export const status = (code: number, body: unknown = {}) => ({ __status: code, body })

/**
 * Substitui o fetch global por um roteador de respostas falsas.
 * O primeiro handler que casar com método + caminho responde. Retorna a lista de chamadas feitas.
 */
export function mockApi(handlers: Handler[]) {
  const calls: Call[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input)
    const path = url.replace(/^.*?\/api/, '')
    const method = (init.method ?? 'GET').toUpperCase()
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    const call = { method, path, body }
    calls.push(call)
    const h = handlers.find((x) => (x.method ?? 'GET') === method && (typeof x.path === 'string' ? path === x.path || path.startsWith(`${x.path}?`) : x.path.test(path)))
    if (!h) return new Response(JSON.stringify({ message: `Sem mock para ${method} ${path}` }), { status: 500 })
    const r = h.reply(call) as { __status?: number; body?: unknown }
    if (r && typeof r === 'object' && '__status' in r) {
      return new Response(r.__status === 204 ? null : JSON.stringify(r.body), { status: r.__status })
    }
    return new Response(JSON.stringify(r ?? {}), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock }
}

/**
 * Renderiza o app inteiro numa rota. Com `loggedIn`, já entra autenticado e sem a abertura.
 * O tutorial de primeiro acesso só aparece com `onboarding: true`.
 */
export function renderApp(route: string, { loggedIn = true, onboarding = false } = {}) {
  if (!onboarding) {
    localStorage.setItem('kliq.onboarding.admin.est-1', '1')
    for (const id of ['pro-1', 'pro-2']) localStorage.setItem(`kliq.onboarding.professional.${id}`, '1')
  }
  if (loggedIn) {
    localStorage.setItem('kliq.token', 'token-teste')
    sessionStorage.setItem('kliq.intro', '1')
  }
  const user = userEvent.setup()
  const utils = render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
  return { user, ...utils }
}

/** Simula tela larga (tablet/desktop): as media queries de largura mínima passam a casar */
export function wideScreen() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: /min-width/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }) as unknown as MediaQueryList,
  )
}

/** Responde à confirmação personalizada (useConfirm) clicando no botão de confirmar */
export async function confirmDialog(user: { click: (el: Element) => Promise<void> }, label: string | RegExp) {
  const { screen, within } = await import('@testing-library/react')
  const dialog = within(await screen.findByRole('dialog'))
  await user.click(dialog.getByRole('button', { name: label }))
}

// ===== Dados de exemplo =====
export const today = todayLocal()

export const establishment = {
  id: 'est-1',
  name: 'Barbearia Centro',
  slug: 'barbearia-centro',
  email: 'dono@exemplo.com',
  phone: '(11) 90000-0000',
  address: 'Rua das Flores, 120',
  hours: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, isOpen: weekday !== 0, open: '09:00', close: '19:00' })),
}

export const services = [
  { id: 'svc-1', name: 'Corte masculino', description: null, durationMin: 45, priceCents: 4500, active: true },
  { id: 'svc-2', name: 'Barba', description: 'Toalha quente', durationMin: 30, priceCents: 3500, active: true },
  { id: 'svc-3', name: 'Pigmentação', description: null, durationMin: 60, priceCents: 8000, active: false },
]

const allWeek = (start = '09:00', end = '18:00') => [1, 2, 3, 4, 5, 6, 0].map((weekday) => ({ weekday, start, end }))

export const professionals = [
  { id: 'pro-1', name: 'Rafael Oliveira', phone: '(11) 91234-5678', email: 'rafael@exemplo.com', active: true, hasAccess: true, serviceIds: ['svc-1', 'svc-2'], shifts: allWeek() },
  { id: 'pro-2', name: 'Diego Santos', phone: '(11) 93333-2222', email: 'diego@exemplo.com', active: true, hasAccess: false, serviceIds: ['svc-1'], shifts: allWeek('10:00', '19:00').slice(0, 3) },
]

export const appointment = (over: Record<string, unknown> = {}) => ({
  id: 'appt-1',
  code: 'KQ-ABCDE',
  status: 'CONFIRMED',
  cancelledByCustomer: false,
  date: today,
  start: '10:00',
  end: '10:45',
  priceCents: 4500,
  customerName: 'Lucas Martins',
  customerPhone: '11987654321',
  customerEmail: 'lucas@exemplo.com',
  service: { id: 'svc-1', name: 'Corte masculino', durationMin: 45 },
  professional: { id: 'pro-1', name: 'Rafael Oliveira' },
  establishment: { name: 'Barbearia Centro', slug: 'barbearia-centro', address: 'Rua das Flores, 120', phone: '(11) 90000-0000' },
  ...over,
})

export const authHandlers = [
  { path: '/establishment', reply: () => establishment },
  { path: '/me', reply: () => ({ role: 'admin' }) },
]

/** Sessão de um profissional (Rafael), com os serviços que pode escolher no perfil */
export const proMe = () => ({
  role: 'professional' as const,
  professional: professionals[0],
  services: services.filter((s) => s.active).map(({ id, name, durationMin, priceCents }) => ({ id, name, durationMin, priceCents })),
})
export const proHandlers = [
  { path: '/establishment', reply: () => establishment },
  { path: '/me', reply: () => proMe() },
]
