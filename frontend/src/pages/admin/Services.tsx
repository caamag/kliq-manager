import { useEffect, useState, type FormEvent } from 'react'
import { Clock, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import type { Service } from '../../lib/types'
import { brl, duration } from '../../lib/format'
import { Alert, EmptyState, Modal, PageHeader, Spinner } from '../../components/ui'

const DURATIONS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240]

export default function Services() {
  const [list, setList] = useState<Service[] | null>(null)
  const [editing, setEditing] = useState<Service | 'new' | null>(null)
  const [error, setError] = useState('')

  const load = () => api<Service[]>('/services').then(setList).catch((e) => setError(e.message))
  useEffect(() => {
    load()
  }, [])

  async function remove(s: Service) {
    if (!confirm(`Remover o serviço "${s.name}"?`)) return
    const r = await api<{ deactivated?: boolean }>(`/services/${s.id}`, { method: 'DELETE' })
    if (r.deactivated) alert('Este serviço tem agendamentos no histórico, então ele foi desativado em vez de apagado.')
    load()
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={`Catálogo · ${list?.length ?? 0}`}
        title="Serviços"
        description="O que o seu estabelecimento oferece, com duração e preço. A duração define quanto tempo o profissional fica reservado."
        actions={
          <button type="button" className="btn-primary" onClick={() => setEditing('new')}>
            Novo serviço <span className="btn-dot"><Plus size={16} /></span>
          </button>
        }
      />
      {error && <Alert>{error}</Alert>}
      {!list ? (
        <Spinner />
      ) : !list.length ? (
        <EmptyState title="Nenhum serviço ainda">Cadastre o primeiro serviço para que seus clientes possam agendar.</EmptyState>
      ) : (
        <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <article key={s.id} className={`card flex flex-col gap-3 p-6 ${s.active ? '' : 'opacity-60'}`}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold">{s.name}</h2>
                <span className="font-display text-lg font-bold text-floresta">{brl(s.priceCents)}</span>
              </div>
              {s.description && <p className="text-sm text-ardosia">{s.description}</p>}
              <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-broto px-3 py-1 text-sm font-medium text-floresta">
                  <Clock size={14} /> {duration(s.durationMin)}
                  {!s.active && ' · inativo'}
                </span>
                <div className="flex gap-2">
                  <button type="button" className="btn-icon" aria-label={`Editar ${s.name}`} onClick={() => setEditing(s)}>
                    <Pencil size={16} />
                  </button>
                  <button type="button" className="btn-icon hover:border-red-300 hover:text-red-700" aria-label={`Remover ${s.name}`} onClick={() => remove(s)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={editing !== null} title={editing === 'new' ? 'Novo serviço' : 'Editar serviço'} onClose={() => setEditing(null)}>
        {editing && (
          <ServiceForm
            service={editing === 'new' ? null : editing}
            onSaved={() => {
              setEditing(null)
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function ServiceForm({ service, onSaved }: { service: Service | null; onSaved: () => void }) {
  const [name, setName] = useState(service?.name ?? '')
  const [description, setDescription] = useState(service?.description ?? '')
  const [durationMin, setDurationMin] = useState(service?.durationMin ?? 30)
  const [price, setPrice] = useState(service ? (service.priceCents / 100).toFixed(2).replace('.', ',') : '')
  const [active, setActive] = useState(service?.active ?? true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const priceCents = Math.round(Number(price.replace(/\./g, '').replace(',', '.')) * 100)
    if (!Number.isFinite(priceCents) || priceCents < 0) {
      setError('Informe um preço válido.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const json = { name: name.trim(), description: description.trim() || undefined, durationMin, priceCents, active }
      await api(service ? `/services/${service.id}` : '/services', { method: service ? 'PUT' : 'POST', json })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="field-label">
        Nome
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Corte masculino" required minLength={2} maxLength={80} />
      </label>
      <label className="field-label">
        Descrição <span className="font-normal text-salvia">(opcional)</span>
        <input className="field" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={240} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label">
          Duração
          <select className="field" value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))}>
            {[...new Set([...DURATIONS, durationMin])].sort((a, b) => a - b).map((d) => (
              <option key={d} value={d}>{duration(d)}</option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Preço (R$)
          <input className="field" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="45,00" required />
        </label>
      </div>
      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-floresta" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Disponível para agendamento online
      </label>
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className="btn-primary self-end">
        {busy ? 'Salvando…' : 'Salvar serviço'}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}</span>
      </button>
    </form>
  )
}
