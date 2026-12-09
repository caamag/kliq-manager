import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, Building2, CalendarDays, Clock, LogOut, Menu, Package, QrCode, UserRound, Users, X } from 'lucide-react'
import { useAuth } from '../lib/auth'
import BrandIntro from './brand/BrandIntro'
import InstallApp from './InstallApp'
import { Avatar, Spinner, useScrollLock } from './ui'

const NAV = [
  { to: '/admin', label: 'Agenda', icon: CalendarDays, end: true },
  { to: '/admin/equipe', label: 'Equipe e serviços', icon: Users },
  { to: '/admin/produtos', label: 'Produtos', icon: Package },
  { to: '/admin/resultados', label: 'Resultados', icon: BarChart3 },
  { to: '/admin/funcionamento', label: 'Funcionamento', icon: Clock },
  { to: '/admin/link', label: 'Link e QR code', icon: QrCode },
  { to: '/admin/estabelecimento', label: 'Estabelecimento', icon: Building2 },
]

/** Menu do profissional: a própria agenda, telas só de leitura e o perfil */
const PRO_NAV = [
  { to: '/admin', label: 'Minha agenda', icon: CalendarDays, end: true },
  { to: '/admin/funcionamento', label: 'Funcionamento', icon: Clock },
  { to: '/admin/link', label: 'Link e QR code', icon: QrCode },
  { to: '/admin/estabelecimento', label: 'Estabelecimento', icon: Building2 },
  { to: '/admin/perfil', label: 'Meu perfil', icon: UserRound },
]

const INTRO_KEY = 'kliq.intro'
const introSeen = () => {
  try { return sessionStorage.getItem(INTRO_KEY) === '1' } catch { return false }
}

export default function AdminLayout() {
  const { establishment, me, loading, logout } = useAuth()
  const pro = me?.role === 'professional' ? me.professional : null
  const nav = pro ? PRO_NAV : NAV
  const [showIntro, setShowIntro] = useState(() => !introSeen())
  // A página só anima depois que a cortina da abertura começa a subir
  const [ready, setReady] = useState(() => introSeen())
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  useEffect(() => setMenuOpen(false), [location.pathname])
  // Menu aberto no celular: trava a rolagem do documento inteiro por trás e fecha com Esc
  useScrollLock(menuOpen)
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  if (!loading && !establishment) return <Navigate to="/admin/login" replace />

  const finishIntro = () => {
    try { sessionStorage.setItem(INTRO_KEY, '1') } catch { /* sem storage */ }
    setShowIntro(false)
  }

  return (
    <>
      {showIntro && <BrandIntro product="manager" onReveal={() => setReady(true)} onDone={finishIntro} />}
      <div className="bg-kliq flex min-h-svh flex-col lg:flex-row">
        {/* Barra superior no celular */}
        <div className="sticky top-0 z-40 flex h-[68px] items-center justify-between bg-noite px-4 lg:hidden">
          <img src="/logos/kliq-manager-sem-fundo-para-fundos-escuros.svg" alt="kliq manager" className="h-8 w-auto" />
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-expanded={menuOpen}
            aria-controls="admin-nav"
            aria-label="Abrir menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-borda-escura text-white"
          >
            <Menu size={20} />
          </button>
        </div>

        <nav
          id="admin-nav"
          aria-label="Menu principal"
          className={`${menuOpen ? 'flex' : 'hidden'} flex-col gap-8 bg-noite px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:h-[100dvh] max-lg:overflow-y-auto max-lg:overscroll-contain lg:sticky lg:top-0 lg:flex lg:h-svh lg:w-[272px] lg:shrink-0 lg:pt-7`}
        >
          {/* Celular: o menu é uma tela cheia, com o próprio topo e o botão de fechar sempre visíveis */}
          <div className="sticky top-0 z-10 -mx-4 flex h-[68px] shrink-0 items-center justify-between bg-noite px-4 lg:hidden">
            <img src="/logos/kliq-manager-sem-fundo-para-fundos-escuros.svg" alt="kliq manager" className="h-8 w-auto" />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Fechar menu"
              autoFocus
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-borda-escura text-white"
            >
              <X size={20} />
            </button>
          </div>
          <img
            src="/logos/kliq-manager-sem-fundo-para-fundos-escuros.svg"
            alt="kliq manager"
            className="ml-2 hidden h-auto w-[200px] lg:block"
          />
          <ul className={`nav-enter flex flex-col gap-1 ${ready ? 'is-ready' : ''}`}>
            {nav.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-[15px] transition ${
                      isActive ? 'bg-musgo font-semibold text-white [&_svg]:text-lima' : 'font-medium text-salvia-clara hover:bg-musgo/50 hover:text-white'
                    }`
                  }
                >
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-auto flex flex-col gap-3">
            <InstallApp />
            {establishment && (
              <div className="flex items-center gap-3 rounded-2xl border border-borda-escura p-3.5">
                <Avatar name={pro ? pro.name : establishment.name} dark />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold">{pro ? pro.name : establishment.name}</span>
                  <span className="truncate text-xs text-salvia-clara">{pro ? `Profissional · ${establishment.name}` : establishment.email}</span>
                </div>
                <button type="button" onClick={logout} aria-label="Sair" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-salvia-clara hover:bg-musgo hover:text-white">
                  <LogOut size={18} />
                </button>
              </div>
            )}
          </div>
        </nav>

        <main className="min-w-0 flex-1 px-4 pb-16 pt-8 sm:px-8 lg:px-12 lg:pt-10">
          {loading || !establishment || !me ? (
            <Spinner />
          ) : (
            // key = rota: cada troca de tela refaz a animação de entrada
            <div key={location.pathname} className={`page-enter ${ready ? 'is-ready' : ''}`}>
              <Outlet />
            </div>
          )}
        </main>
      </div>
    </>
  )
}
