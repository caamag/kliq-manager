import { useState, type FormEvent } from 'react'
import { Check, ExternalLink, Loader2, Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { Establishment } from '../../lib/types'
import { maskPhone } from '../../lib/format'
import { Alert, Avatar, PageHeader, ReadOnlyNote } from '../../components/ui'

export default function Settings() {
  const { establishment, setEstablishment, isAdmin } = useAuth()
  const est = establishment!
  const [name, setName] = useState(est.name)
  const [slug, setSlug] = useState(est.slug)
  const [phone, setPhone] = useState(est.phone ?? '')
  const [address, setAddress] = useState(est.address ?? '')
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const updated = await api<Establishment>('/establishment', {
        method: 'PATCH',
        json: { name: name.trim(), slug, phone: phone.trim(), address: address.trim() },
      })
      setEstablishment(updated)
      setMsg({ tone: 'success', text: 'Dados salvos.' })
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Não foi possível salvar.' })
    } finally {
      setBusy(false)
    }
  }

  const saveButton = (
    <button type="submit" disabled={busy} className="btn-primary">
      {busy ? 'Salvando…' : 'Salvar alterações'}
      <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
    </button>
  )
  const openDays = est.hours.filter((h) => h.isOpen).length

  return (
    <form onSubmit={submit} className="flex flex-col gap-7">
      {/* Profissional: tudo desativado, só para ver */}
      <fieldset disabled={!isAdmin} className="contents">
      <PageHeader eyebrow="Conta" title="Estabelecimento" description="Essas informações aparecem na página de agendamento e no comprovante do cliente." actions={isAdmin ? saveButton : undefined} />
      {!isAdmin && <ReadOnlyNote />}

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="stagger flex min-w-0 flex-col gap-5">
          <section className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <h2 className="text-lg font-semibold sm:col-span-2">Identidade</h2>
            <label className="field-label sm:col-span-2">
              Nome do estabelecimento
              <input className="field" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
            </label>
            <label className="field-label sm:col-span-2">
              Link de agendamento
              <div className="flex items-center overflow-hidden rounded-xl border border-borda-forte bg-white focus-within:border-floresta focus-within:ring-2 focus-within:ring-lima/40">
                <span className="whitespace-nowrap bg-broto px-3 py-3 text-sm text-ardosia">{window.location.host}/b/</span>
                <input
                  className="min-h-[46px] w-full min-w-0 px-3 text-base text-noite outline-none"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-'))}
                  required
                  maxLength={60}
                />
              </div>
              <span className="text-xs font-normal text-salvia">Se mudar o link, o QR code antigo deixa de funcionar.</span>
            </label>
          </section>

          <section className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <h2 className="text-lg font-semibold sm:col-span-2">Contato e endereço</h2>
            <label className="field-label">
              Telefone / WhatsApp
              <input className="field" type="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 90000-0000" />
            </label>
            <label className="field-label">
              E-mail da conta
              <input className="field bg-broto text-ardosia" value={est.email} disabled />
            </label>
            <label className="field-label sm:col-span-2">
              Endereço
              <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160} placeholder="Rua, número — bairro, cidade" />
            </label>
          </section>
          {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        </div>

        {/* Prévia de como o cliente vê */}
        <aside className="enter-right flex min-w-0 flex-col gap-5">
          <section className="overflow-hidden rounded-[20px] bg-noite text-white shadow-[0_24px_48px_-24px_rgba(25,86,9,.55)]">
            <p className="px-6 pt-5 text-xs font-semibold uppercase tracking-[0.14em] text-lima">Como o seu cliente vê</p>
            <div className="m-4 rounded-2xl bg-kliq p-5 text-noite">
              <div className="flex items-center gap-3">
                <Avatar name={name || 'Estabelecimento'} size={48} />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-display text-lg font-semibold">{name || 'Nome do estabelecimento'}</span>
                  <span className="truncate text-sm text-ardosia">{openDays} dias por semana</span>
                </div>
              </div>
              <ul className="mt-4 flex flex-col gap-2 text-sm text-ardosia">
                <li className="flex items-start gap-2"><MapPin size={15} className="mt-0.5 shrink-0 text-floresta" /> {address || 'Endereço não informado'}</li>
                <li className="flex items-center gap-2"><Phone size={15} className="shrink-0 text-floresta" /> {phone || 'Telefone não informado'}</li>
                <li className="flex items-center gap-2"><Mail size={15} className="shrink-0 text-floresta" /> Comprovante em PDF após agendar</li>
              </ul>
              <span className="mt-4 flex min-h-[44px] items-center justify-center rounded-full bg-floresta text-sm font-semibold text-white">Reserve o seu horário</span>
            </div>
            <a href={`/b/${est.slug}`} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 border-t border-borda-escura px-6 py-4 text-sm font-semibold text-lima hover:text-white">
              Abrir página de agendamento <ExternalLink size={15} />
            </a>
          </section>
          <section className="card flex flex-col gap-2 p-6">
            <h2 className="text-lg font-semibold">Divulgação</h2>
            <p className="text-sm text-ardosia">Gere o QR code para imprimir ou envie o link pelo WhatsApp.</p>
            <Link to="/admin/link" className="btn-secondary mt-2 self-start">Ir para Link e QR code</Link>
          </section>
        </aside>
      </div>
      {isAdmin && <div className="sm:hidden">{saveButton}</div>}
      </fieldset>
    </form>
  )
}
