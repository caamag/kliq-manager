import { useEffect, useRef, type ReactNode } from 'react'
import { Loader2, X } from 'lucide-react'
import { initials } from '../lib/format'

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

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-ardosia">
      <Loader2 size={16} className="animate-spin text-floresta" /> {label}
    </p>
  )
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="w-[min(640px,calc(100vw-32px))] rounded-[24px] border border-borda bg-white p-0 text-noite shadow-lift backdrop:bg-noite/40 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-borda px-6 py-4">
            <h2 className="text-xl font-semibold">{title}</h2>
            <button type="button" onClick={onClose} className="btn-icon h-10 w-10" aria-label="Fechar">
              <X size={18} />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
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
