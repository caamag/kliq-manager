import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Check, KeyRound, Loader2, Phone } from 'lucide-react'
import { api } from '../../lib/api'
import type { CustomerAppointment } from '../../lib/types'
import { brl, longDate, onlyDigits } from '../../lib/format'
import { Alert, Avatar, useConfirm } from '../../components/ui'

/**
 * Página do link de cancelamento que vai no comprovante em PDF.
 * O id do agendamento vem na URL; o código do agendamento é a senha e só vai no corpo das requisições.
 */
export default function CancelBooking() {
  const { slug = '', id = '' } = useParams()
  const [code, setCode] = useState('')
  const [appt, setAppt] = useState<CustomerAppointment | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [justCancelled, setJustCancelled] = useState(false)
  const [confirmDialog, ask] = useConfirm()
  const base = `/public/${encodeURIComponent(slug)}/appointments/${encodeURIComponent(id)}`

  async function lookup(e: FormEvent) {
    e.preventDefault()
    if (!code.trim()) return setError('Digite o código do agendamento.')
    setBusy(true)
    setError('')
    try {
      setAppt(await api<CustomerAppointment>(`${base}/lookup`, { method: 'POST', json: { code } }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível consultar o agendamento.')
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (!appt) return
    const ok = await ask({
      title: 'Cancelar agendamento?',
      message: <>O horário de <strong className="text-noite">{longDate(appt.date)}, às {appt.start}</strong> será liberado. Isso não pode ser desfeito.</>,
      confirmLabel: 'Cancelar agendamento',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      setAppt(await api<CustomerAppointment>(`${base}/cancel`, { method: 'POST', json: { code } }))
      setJustCancelled(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível cancelar o agendamento.')
    } finally {
      setBusy(false)
    }
  }

  const est = appt?.establishment
  const phone = est?.phone && (
    <a href={`tel:+55${onlyDigits(est.phone)}`} className="btn-secondary w-full">
      <Phone size={16} className="text-floresta" /> Falar com o estabelecimento
    </a>
  )

  return (
    <main className="bg-kliq flex min-h-svh flex-col items-center justify-center px-4 py-10">
      {confirmDialog}
      <section className="animate-fade-up flex w-full max-w-md flex-col gap-5 rounded-[28px] border border-borda bg-white p-6 shadow-lift sm:p-8">
        {est ? (
          <div className="flex items-center gap-3">
            <Avatar name={est.name} size={44} />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-display text-lg font-semibold">{est.name}</span>
              {est.address && <span className="truncate text-sm text-ardosia">{est.address}</span>}
            </div>
          </div>
        ) : (
          <img src="/logos/kliq-manager-sem-fundo-colorido.svg" alt="kliq manager" className="h-8 w-auto self-start" />
        )}

        {!appt ? (
          <form onSubmit={lookup} className="flex flex-col gap-5" noValidate>
            <div className="flex flex-col gap-2">
              <h1 className="text-2xl font-bold tracking-[-0.02em]">Cancelar agendamento</h1>
              <p className="text-ardosia">Digite o código do agendamento que está no seu comprovante em PDF, por exemplo KQ-7H2PX.</p>
            </div>
            <label className="field-label">
              Código do agendamento
              <span className="relative">
                <KeyRound size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-salvia" aria-hidden="true" />
                <input
                  className="field pl-11 font-semibold uppercase tracking-[0.08em]"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="KQ-XXXXX"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={20}
                  autoFocus
                />
              </span>
            </label>
            {error && <Alert>{error}</Alert>}
            <button type="submit" disabled={busy} className="btn-primary w-full justify-between">
              {busy ? 'Conferindo…' : 'Continuar'}
              <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}</span>
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-5">
            {justCancelled ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-lima">
                  <Check size={28} strokeWidth={3} />
                </span>
                <h1 className="text-2xl font-bold tracking-[-0.02em]">Agendamento cancelado</h1>
                <p className="text-ardosia">Pronto, {appt.customerFirstName}. O horário foi liberado e o estabelecimento já vê o cancelamento.</p>
              </div>
            ) : (
              <h1 className="text-2xl font-bold tracking-[-0.02em]">Seu agendamento</h1>
            )}

            <dl className={`grid grid-cols-2 gap-4 rounded-2xl p-5 ${appt.status === 'CANCELLED' ? 'bg-ardosia/[.06]' : 'bg-broto'}`}>
              {[
                ['Serviço', appt.service.name],
                ['Profissional', appt.professional.name],
                ['Data', longDate(appt.date)],
                ['Horário', `${appt.start} – ${appt.end}`],
                ['Valor', brl(appt.priceCents)],
                ['Situação', appt.status === 'CANCELLED' ? 'Cancelado' : 'Confirmado'],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-ardosia">{k}</dt>
                  <dd className="mt-1 break-words font-semibold">{v}</dd>
                </div>
              ))}
            </dl>

            {error && <Alert>{error}</Alert>}

            {appt.status === 'CANCELLED' ? (
              <>
                {!justCancelled && <Alert tone="success">Este agendamento já foi cancelado.</Alert>}
                <Link to={`/b/${est!.slug}`} className="btn-primary w-full justify-between">
                  Fazer um novo agendamento
                  <span className="btn-dot"><ArrowRight size={16} /></span>
                </Link>
              </>
            ) : appt.canCancel ? (
              <button type="button" onClick={cancel} disabled={busy} className="btn-danger w-full">
                {busy && <Loader2 size={16} className="animate-spin" />}
                Cancelar agendamento
              </button>
            ) : (
              <>
                <Alert>Este horário já passou e não pode mais ser cancelado por aqui.</Alert>
                {phone}
              </>
            )}
          </div>
        )}
      </section>
      <p className="mt-6 text-xs text-ardosia">Agendamento feito pelo kliq manager</p>
    </main>
  )
}
