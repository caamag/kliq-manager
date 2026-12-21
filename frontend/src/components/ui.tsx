import { useCallback, useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { AlertTriangle, Eye, EyeOff, Loader2, X } from 'lucide-react'
import { initials } from '../lib/format'
import { useI18n } from '../lib/i18n'

/** true quando a media query casa (ex.: '(min-width: 768px)'); acompanha o redimensionamento */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const on = () => setMatches(m.matches)
    on()
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [query])
  return matches
}

/**
 * Enquanto `active`, a página por trás não rola: só o conteúdo do modal/menu.
 * Usa um contador para que vários modais abertos (ex.: confirmação sobre um formulário) não destravem antes da hora.
 */
let scrollLocks = 0
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    const html = document.documentElement
    scrollLocks++
    html.classList.add('scroll-lock')
    return () => {
      scrollLocks = Math.max(0, scrollLocks - 1)
      if (scrollLocks === 0) html.classList.remove('scroll-lock')
    }
  }, [active])
}

export function Avatar({ name, size = 40, dark = false }: { name: string; size?: number; dark?: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.34 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold ${
        dark ? 'bg-musgo text-lima' : 'bg-floresta text-lima'
      }`}
    >
      {initials(name)}
    </span>
  )
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col items-start gap-3">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="text-3xl font-bold leading-tight tracking-[-0.025em] sm:text-4xl">{title}</h1>
        {description && <p className="max-w-2xl text-ardosia">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Alert({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'success' }) {
  return (
    <p role="alert" className={`rounded-xl px-4 py-3 text-sm ${tone === 'error' ? 'bg-red-50 text-red-800' : 'bg-broto text-floresta'}`}>
      {children}
    </p>
  )
}

export function Spinner({ label }: { label?: string }) {
  const { t } = useI18n()
  return (
    <p className="flex items-center gap-2 text-sm text-ardosia">
      <Loader2 size={16} className="animate-spin text-floresta" /> {label ?? t('Carregando…')}
    </p>
  )
}

/**
 * Janela por cima da tela (<dialog>).
 * Celular: ocupa a tela inteira, entra de baixo para cima, como uma página nova.
 * Tablet/desktop: modal centralizado convencional.
 */
export function Modal({ open, title, onClose, children, footer, size = 'md' }: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  /** Ações fixas no rodapé (no celular ficam presas embaixo, ao alcance do polegar) */
  footer?: ReactNode
  size?: 'sm' | 'md'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useI18n()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  useScrollLock(open)
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // overflow-hidden: só a área de conteúdo rola (uma barra de rolagem, nunca duas)
      className={`modal m-0 h-[100dvh] max-h-none w-screen max-w-none overflow-hidden overscroll-contain border-0 bg-white p-0 text-noite backdrop:bg-noite/40 backdrop:backdrop-blur-sm sm:m-auto sm:h-fit sm:max-h-[85vh] sm:rounded-[24px] sm:border sm:border-borda sm:shadow-lift ${
        size === 'sm' ? 'sm:w-[min(460px,calc(100vw-32px))]' : 'sm:w-[min(640px,calc(100vw-32px))]'
      }`}
    >
      {open && (
        <div className="flex h-full flex-col sm:max-h-[calc(85vh-2px)]">
          <div className="flex items-center justify-between gap-4 border-b border-borda px-5 pb-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-6 sm:py-4">
            <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
            <button type="button" onClick={onClose} className="btn-icon h-10 w-10 shrink-0" aria-label={t('Fechar')}>
              <X size={18} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>
          {footer && (
            <div className="flex flex-col-reverse gap-2.5 border-t border-borda px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:flex-row sm:justify-end sm:px-6 sm:pb-4">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}

type ConfirmOptions = { title: string; message: ReactNode; confirmLabel: string; tone?: 'danger' | 'default' }

/**
 * Confirmação personalizada no lugar do confirm() do navegador.
 * Uso: const [dialog, ask] = useConfirm(); if (await ask({...})) {...}; e renderizar {dialog}.
 */
export function useConfirm() {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null)
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()

  const ask = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...opts, resolve })),
    [],
  )
  const answer = (ok: boolean) => {
    state?.resolve(ok)
    setState(null)
    setBusy(false)
  }

  const danger = (state?.tone ?? 'danger') === 'danger'
  const dialog = (
    <Modal
      open={state !== null}
      size="sm"
      title={state?.title ?? ''}
      onClose={() => answer(false)}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={() => answer(false)}>{t('Voltar')}</button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              answer(true)
            }}
            className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition sm:min-h-[44px] ${
              danger ? 'bg-red-700 text-white hover:bg-red-800' : 'bg-floresta text-white hover:bg-noite'
            }`}
          >
            {state?.confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex h-full flex-col items-center justify-center gap-4 py-6 text-center sm:items-start sm:justify-start sm:py-0 sm:text-left">
        <span className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl ${danger ? 'bg-red-50 text-red-700' : 'bg-broto text-floresta'}`}>
          <AlertTriangle size={26} />
        </span>
        <div className="max-w-sm text-[15px] leading-relaxed text-ardosia">{state?.message}</div>
      </div>
    </Modal>
  )
  return [dialog, ask] as const
}

/** Campo de senha com botão de olho para mostrar/ocultar o que foi digitado */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [show, setShow] = useState(false)
  const { t } = useI18n()
  return (
    <span className="relative block">
      <input {...props} type={show ? 'text' : 'password'} className={`field pr-14 ${props.className ?? ''}`} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? t('Ocultar senha') : t('Mostrar senha')}
        aria-pressed={show}
        className="absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-salvia-clara transition hover:text-lima focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lima/50"
      >
        {show ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </span>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="max-w-md text-ardosia">{children}</div>}
    </div>
  )
}

/** Aviso das telas que o profissional só pode ver */
export function ReadOnlyNote() {
  const { t } = useI18n()
  return (
    <p role="note" className="flex items-center gap-2 self-start rounded-full bg-nevoa px-4 py-2 text-sm font-medium text-ardosia">
      <Eye size={16} className="shrink-0 text-floresta" aria-hidden="true" />
      {t('Somente visualização. Só o administrador da conta pode alterar.')}
    </p>
  )
}
