import { useSyncExternalStore } from 'react'

/**
 * Instalação do Kliq como app (PWA).
 * Nenhum navegador deixa o site instalar sozinho: no Chrome/Edge (computador e Android)
 * guardamos o evento `beforeinstallprompt` e abrimos a janela de instalação do navegador
 * quando a pessoa toca em "Baixar Kliq". Nos demais (Safari, Firefox) mostramos o passo a passo.
 */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallGuide = 'ios' | 'android' | 'safari-mac' | 'firefox' | 'chromium'

type State = { canPrompt: boolean; installed: boolean }

let deferred: InstallPromptEvent | null = null
let state: State = { canPrompt: false, installed: false }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

/** Aberto como app instalado (janela própria), e não numa aba do navegador */
export function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches
}

/** Qual passo a passo mostrar quando o navegador não oferece a janela de instalação */
export function installGuide(ua = navigator.userAgent, touch = navigator.maxTouchPoints): InstallGuide {
  // iPadOS se apresenta como Mac; a tela de toque denuncia
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && touch > 1)) return 'ios'
  if (/android/i.test(ua)) return 'android'
  if (/firefox|fxios/i.test(ua)) return 'firefox'
  if (/safari/i.test(ua) && !/chrome|chromium|crios|edg/i.test(ua)) return 'safari-mac'
  return 'chromium'
}

if (typeof window !== 'undefined') {
  state = { canPrompt: false, installed: isStandalone() }
  window.addEventListener('beforeinstallprompt', (e) => {
    // Sem a barrinha automática do Chrome no celular: a instalação parte do botão
    e.preventDefault()
    deferred = e as InstallPromptEvent
    set({ canPrompt: true })
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    set({ canPrompt: false, installed: true })
  })
}

/** Abre a janela de instalação do navegador. false quando não há janela disponível. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred
  if (!e) return false
  // O evento só serve uma vez; o navegador manda outro se a pessoa recusar
  deferred = null
  set({ canPrompt: false })
  await e.prompt()
  const { outcome } = await e.userChoice
  if (outcome === 'accepted') set({ installed: true })
  return true
}

export function useInstall() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

/** Só para testes: volta ao estado inicial */
export function resetInstallState() {
  deferred = null
  set({ canPrompt: false, installed: isStandalone() })
}
