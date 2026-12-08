import { useState, type FormEvent } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { Establishment } from '../../lib/types'
import { maskPhone } from '../../lib/format'
import { Alert, PageHeader } from '../../components/ui'

export default function Settings() {
  const { establishment, setEstablishment } = useAuth()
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

  return (
    <form onSubmit={submit} className="flex max-w-3xl flex-col gap-8">
      <PageHeader eyebrow="Conta" title="Estabelecimento" description="Essas informações aparecem na página de agendamento e no comprovante do cliente." />
      <div className="card grid gap-5 p-7 sm:grid-cols-2">
        <label className="field-label sm:col-span-2">
          Nome do estabelecimento
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
        </label>
        <label className="field-label sm:col-span-2">
          Link de agendamento
          <div className="flex items-center overflow-hidden rounded-xl border border-borda-forte bg-white focus-within:border-floresta focus-within:ring-2 focus-within:ring-lima/40">
            <span className="whitespace-nowrap bg-broto px-3 py-3 text-sm text-ardosia">{window.location.host}/b/</span>
            <input
              className="min-h-[46px] w-full px-3 text-base text-noite outline-none"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-'))}
              required
              maxLength={60}
            />
          </div>
          <span className="text-xs font-normal text-salvia">Se mudar o link, o QR code antigo deixa de funcionar.</span>
        </label>
        <label className="field-label">
          Telefone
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
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <button type="submit" disabled={busy} className="btn-primary self-start">
        {busy ? 'Salvando…' : 'Salvar alterações'}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
      </button>
    </form>
  )
}
