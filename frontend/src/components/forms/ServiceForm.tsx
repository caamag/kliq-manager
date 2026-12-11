import { useState, type FormEvent } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { api } from '../../lib/api'
import type { Service } from '../../lib/types'
import { duration } from '../../lib/format'
import { Alert } from '../ui'
import { useI18n } from '../../lib/i18n'

const DURATIONS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240]

export default function ServiceForm({ service, onSaved }: { service: Service | null; onSaved: () => void }) {
  const [name, setName] = useState(service?.name ?? '')
  const [description, setDescription] = useState(service?.description ?? '')
  const [durationMin, setDurationMin] = useState(service?.durationMin ?? 30)
  const [price, setPrice] = useState(service ? (service.priceCents / 100).toFixed(2).replace('.', ',') : '')
  const [active, setActive] = useState(service?.active ?? true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()

  async function submit(e: FormEvent) {
    e.preventDefault()
    const priceCents = Math.round(Number(price.replace(/\./g, '').replace(',', '.')) * 100)
    if (!price || !Number.isFinite(priceCents) || priceCents < 0) return setError(t('Informe um preço válido.'))
    setBusy(true)
    setError('')
    try {
      const json = { name: name.trim(), description: description.trim() || undefined, durationMin, priceCents, active }
      await api(service ? `/services/${service.id}` : '/services', { method: service ? 'PUT' : 'POST', json })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Não foi possível salvar.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="field-label">
        {t('Nome')}
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Ex.: Corte masculino')} required minLength={2} maxLength={80} />
      </label>
      <label className="field-label">
        <span>{t('Descrição')} <span className="font-normal text-salvia">{t('(opcional)')}</span></span>
        <input className="field" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={240} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label">
          {t('Duração')}
          <select className="field" value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))}>
            {[...new Set([...DURATIONS, durationMin])].sort((a, b) => a - b).map((d) => (
              <option key={d} value={d}>{duration(d)}</option>
            ))}
          </select>
        </label>
        <label className="field-label">
          {t('Preço (R$)')}
          <input className="field" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="45,00" required />
        </label>
      </div>
      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-floresta" checked={active} onChange={(e) => setActive(e.target.checked)} />
        {t('Disponível para agendamento online')}
      </label>
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className="btn-primary self-end">
        {busy ? t('Salvando…') : t('Salvar serviço')}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
      </button>
    </form>
  )
}
