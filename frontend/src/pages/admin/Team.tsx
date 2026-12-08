import { useEffect, useMemo, useState } from 'react'
import { Check, Clock, Pencil, Plus, Scissors, Trash2, UserPlus, Users, Wallet } from 'lucide-react'
import { api } from '../../lib/api'
import type { Professional, Service } from '../../lib/types'
import { WEEKDAYS_SHORT, brl, duration, todayLocal, weekdayOf } from '../../lib/format'
import { Alert, Avatar, Modal, PageHeader, Spinner } from '../../components/ui'
import ServiceForm from '../../components/forms/ServiceForm'
import ProfessionalForm, { WEEK_ORDER } from '../../components/forms/ProfessionalForm'

const MAX_PROS = 5
// Tons claros da paleta para os ícones dos serviços (seguem a ordem do catálogo)
const TINTS = ['bg-[#F3F9DC] text-floresta', 'bg-[#E6F2D3] text-floresta', 'bg-[#E4EBEA] text-ardosia', 'bg-broto text-folha-simbolo']

type Editing = { kind: 'service'; item: Service | null } | { kind: 'pro'; item: Professional | null } | null

export default function Team() {
  const [services, setServices] = useState<Service[] | null>(null)
  const [pros, setPros] = useState<Professional[]>([])
  const [editing, setEditing] = useState<Editing>(null)
  const [error, setError] = useState('')

  const load = () =>
    Promise.all([api<Service[]>('/services'), api<Professional[]>('/professionals')])
      .then(([s, p]) => {
        setServices(s)
        setPros(p)
      })
      .catch((e) => setError(e.message))

  useEffect(() => {
    load()
  }, [])

  const active = services?.filter((s) => s.active) ?? []
  const avgPrice = active.length ? Math.round(active.reduce((s, x) => s + x.priceCents, 0) / active.length) : 0
  const maxDuration = Math.max(60, ...(services ?? []).map((s) => s.durationMin))
  const uncovered = active.filter((s) => !pros.some((p) => p.active && p.serviceIds.includes(s.id)))
  const today = weekdayOf(todayLocal())
  const prosByService = useMemo(() => {
    const m = new Map<string, Professional[]>()
    for (const s of services ?? []) m.set(s.id, pros.filter((p) => p.serviceIds.includes(s.id)))
    return m
  }, [services, pros])

  async function removeService(s: Service) {
    if (!confirm(`Remover o serviço "${s.name}"?`)) return
    const r = await api<{ deactivated?: boolean }>(`/services/${s.id}`, { method: 'DELETE' })
    if (r.deactivated) alert('Este serviço tem agendamentos no histórico, então ele foi desativado em vez de apagado.')
    load()
  }

  async function removePro(p: Professional) {
    if (!confirm(`Remover ${p.name}? Os agendamentos deste profissional também serão apagados.`)) return
    await api(`/professionals/${p.id}`, { method: 'DELETE' })
    load()
  }

  /** Liga/desliga um serviço para um profissional direto na tabela "Quem faz o quê" */
  async function toggle(p: Professional, serviceId: string) {
    const serviceIds = p.serviceIds.includes(serviceId) ? p.serviceIds.filter((x) => x !== serviceId) : [...p.serviceIds, serviceId]
    setPros((list) => list.map((x) => (x.id === p.id ? { ...x, serviceIds } : x)))
    try {
      await api(`/professionals/${p.id}`, {
        method: 'PUT',
        json: { name: p.name, phone: p.phone || undefined, email: p.email || undefined, active: p.active, serviceIds, shifts: p.shifts },
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível atualizar.')
      load()
    }
  }

  const closeAndReload = () => {
    setEditing(null)
    load()
  }

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        eyebrow="Equipe e serviços"
        title="O que você oferece e quem faz"
        description="Catálogo de serviços, profissionais (até 5) e quem atende cada serviço, tudo numa tela."
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditing({ kind: 'service', item: null })}>
              <Plus size={16} /> Novo serviço
            </button>
            <button type="button" className="btn-primary" disabled={pros.length >= MAX_PROS} onClick={() => setEditing({ kind: 'pro', item: null })}>
              Adicionar profissional <span className="btn-dot"><UserPlus size={16} /></span>
            </button>
          </>
        }
      />

      {error && <Alert>{error}</Alert>}

      {!services ? (
        <Spinner />
      ) : (
        <>
          {/* Métricas */}
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <div className="tile bg-[#E6F2D3]">
              <span className="tile-icon bg-floresta text-lima"><Scissors size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Serviços ativos</span>
              <span className="font-display text-3xl font-bold">{active.length}</span>
              <span className="text-xs text-ardosia">{services.length - active.length} inativo(s)</span>
            </div>
            <div className="tile bg-[#F3F9DC]">
              <span className="tile-icon bg-lima text-noite"><Wallet size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Preço médio</span>
              <span className="font-display text-3xl font-bold">{brl(avgPrice)}</span>
              <span className="text-xs text-ardosia">entre os serviços ativos</span>
            </div>
            <div className="tile bg-[#E4EBEA]">
              <span className="tile-icon bg-ardosia text-white"><Users size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Profissionais</span>
              <span className="font-display text-3xl font-bold">
                {pros.length}<span className="font-sans text-base font-normal text-ardosia"> de {MAX_PROS}</span>
              </span>
              <span className="text-xs text-ardosia">{pros.filter((p) => p.shifts.some((s) => s.weekday === today)).length} na escala hoje</span>
            </div>
            <div className="tile bg-noite text-white">
              <span className="tile-icon bg-musgo text-lima"><Check size={18} /></span>
              <span className="text-sm font-medium text-salvia-clara">Cobertura</span>
              <span className="font-display text-3xl font-bold text-lima">
                {active.length - uncovered.length}/{active.length}
              </span>
              <span className="text-xs text-salvia-clara">{uncovered.length ? `${uncovered.length} serviço(s) sem ninguém` : 'todo serviço tem profissional'}</span>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
            {/* Catálogo de serviços */}
            <section className="card flex min-w-0 flex-col p-5 sm:p-6">
              <header className="mb-2 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Scissors size={18} className="text-floresta" /> Serviços</h2>
                <button type="button" className="text-sm font-semibold text-floresta hover:text-noite" onClick={() => setEditing({ kind: 'service', item: null })}>
                  + Adicionar
                </button>
              </header>
              {services.length === 0 && <p className="py-8 text-center text-sm text-ardosia">Nenhum serviço ainda. Cadastre o primeiro para abrir a agenda.</p>}
              <ul className="stagger flex flex-col divide-y divide-borda">
                {services.map((s, i) => {
                  const who = prosByService.get(s.id) ?? []
                  return (
                    <li key={s.id} className={`group flex flex-wrap items-center gap-x-3 gap-y-3 py-4 sm:flex-nowrap ${s.active ? '' : 'opacity-55'}`}>
                      <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TINTS[i % TINTS.length]}`}>
                        <Scissors size={18} />
                      </span>
                      <div className="flex min-w-0 flex-[1_1_140px] flex-col">
                        <span className="flex items-center gap-2 font-semibold">
                          {s.name}
                          {!s.active && <span className="rounded-full bg-ardosia/10 px-2 py-0.5 text-[11px] font-medium text-ardosia">inativo</span>}
                        </span>
                        <span className="truncate text-sm text-ardosia">{s.description || 'Sem descrição'}</span>
                      </div>
                      {/* Duração como barra proporcional */}
                      <div className="flex w-[110px] shrink-0 flex-col gap-1.5">
                        <span className="flex items-center gap-1 text-xs font-medium text-ardosia"><Clock size={12} /> {duration(s.durationMin)}</span>
                        <span className="h-2 overflow-hidden rounded-full bg-broto">
                          <span className="block h-full rounded-full bg-folha" style={{ width: `${Math.max(8, (s.durationMin / maxDuration) * 100)}%` }} />
                        </span>
                      </div>
                      <div className="flex -space-x-2" title={who.map((p) => p.name).join(', ') || 'Ninguém atende'}>
                        {who.length ? who.slice(0, 4).map((p) => (
                          <span key={p.id} className="rounded-full ring-2 ring-white"><Avatar name={p.name} size={30} /></span>
                        )) : <span className="text-xs font-medium text-red-700">Sem profissional</span>}
                      </div>
                      <span className="w-[72px] shrink-0 text-right font-display text-lg font-bold text-floresta">{brl(s.priceCents)}</span>
                      <div className="flex gap-1.5">
                        <button type="button" className="btn-icon h-9 w-9" aria-label={`Editar ${s.name}`} onClick={() => setEditing({ kind: 'service', item: s })}><Pencil size={15} /></button>
                        <button type="button" className="btn-icon h-9 w-9 hover:border-red-300 hover:text-red-700" aria-label={`Remover ${s.name}`} onClick={() => removeService(s)}><Trash2 size={15} /></button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>

            {/* Profissionais */}
            <section className="card flex min-w-0 flex-col p-5 sm:p-6">
              <header className="mb-2 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Users size={18} className="text-floresta" /> Profissionais</h2>
                <span className="text-sm text-ardosia">{pros.length} de {MAX_PROS}</span>
              </header>
              <ul className="stagger flex flex-col divide-y divide-borda">
                {pros.map((p) => {
                  const shift = p.shifts.find((s) => s.weekday === today)
                  return (
                    <li key={p.id} className={`flex items-center gap-3 py-3.5 ${p.active ? '' : 'opacity-55'}`}>
                      <Avatar name={p.name} size={44} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold">{p.name}</span>
                        <span className="truncate text-sm text-ardosia">{p.serviceIds.length} serviço(s){p.phone ? ` · ${p.phone}` : ''}</span>
                      </div>
                      <span className={`hidden whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${shift ? 'bg-broto text-floresta' : 'bg-ardosia/10 text-ardosia'}`}>
                        {shift ? `Hoje ${shift.start.replace(":00", "h")}–${shift.end.replace(":00", "h")}` : "Folga hoje"}
                      </span>
                      <button type="button" className="btn-icon h-9 w-9" aria-label={`Editar ${p.name}`} onClick={() => setEditing({ kind: 'pro', item: p })}><Pencil size={15} /></button>
                      <button type="button" className="btn-icon h-9 w-9 hover:border-red-300 hover:text-red-700" aria-label={`Remover ${p.name}`} onClick={() => removePro(p)}><Trash2 size={15} /></button>
                    </li>
                  )
                })}
                {Array.from({ length: MAX_PROS - pros.length }, (_, i) => (
                  <li key={`vaga-${i}`} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setEditing({ kind: 'pro', item: null })}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-[#B9CBB3] text-sm font-medium text-ardosia transition hover:border-floresta hover:text-floresta"
                    >
                      <Plus size={16} className="text-floresta" /> Vaga {pros.length + i + 1} de {MAX_PROS}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {pros.length > 0 && services.length > 0 && (
            <div className="grid gap-5 2xl:grid-cols-2">
              {/* De-para serviço × profissional */}
              <section className="card min-w-0 p-5 sm:p-6">
                <header className="mb-4 flex flex-col gap-1">
                  <h2 className="text-lg font-semibold">Quem faz o quê</h2>
                  <p className="text-sm text-ardosia">Toque num quadrado para ligar ou desligar o serviço daquele profissional.</p>
                </header>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] border-separate border-spacing-y-1.5 text-sm">
                    <thead>
                      <tr>
                        <th className="pb-2 text-left font-medium text-ardosia">Serviço</th>
                        {pros.map((p) => (
                          <th key={p.id} className="pb-2 font-medium text-ardosia">
                            <span className="flex flex-col items-center gap-1">
                              <Avatar name={p.name} size={30} />
                              <span className="max-w-[90px] truncate text-xs">{p.name.split(' ')[0]}</span>
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {services.map((s) => (
                        <tr key={s.id} className={s.active ? '' : 'opacity-55'}>
                          <td className="rounded-l-xl bg-nevoa py-2.5 pl-3 pr-2 font-medium">{s.name}</td>
                          {pros.map((p, j) => {
                            const on = p.serviceIds.includes(s.id)
                            return (
                              <td key={p.id} className={`bg-nevoa text-center ${j === pros.length - 1 ? 'rounded-r-xl' : ''}`}>
                                <button
                                  type="button"
                                  aria-pressed={on}
                                  aria-label={`${p.name} ${on ? 'faz' : 'não faz'} ${s.name}`}
                                  onClick={() => toggle(p, s.id)}
                                  className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border-[1.5px] transition ${
                                    on ? 'border-floresta bg-floresta text-lima' : 'border-borda-forte bg-white text-transparent hover:border-folha hover:text-folha'
                                  }`}
                                >
                                  <Check size={16} strokeWidth={3} />
                                </button>
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Escala da semana */}
              <section className="card min-w-0 p-5 sm:p-6">
                <header className="mb-4 flex flex-col gap-1">
                  <h2 className="text-lg font-semibold">Escala da semana</h2>
                  <p className="text-sm text-ardosia">Horário de cada profissional por dia. Para mudar, edite o profissional.</p>
                </header>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-separate border-spacing-1 text-sm">
                    <thead>
                      <tr>
                        <th className="pb-1 text-left font-medium text-ardosia">Profissional</th>
                        {WEEK_ORDER.map((wd) => (
                          <th key={wd} className={`pb-1 text-xs font-semibold ${wd === today ? 'text-floresta' : 'text-ardosia'}`}>{WEEKDAYS_SHORT[wd]}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pros.map((p) => (
                        <tr key={p.id}>
                          <td className="whitespace-nowrap py-1 pr-2 font-medium">{p.name.split(' ')[0]}</td>
                          {WEEK_ORDER.map((wd) => {
                            const s = p.shifts.find((x) => x.weekday === wd)
                            return (
                              <td key={wd} className="text-center">
                                <span className={`block rounded-lg px-1 py-2 text-[11px] leading-tight ${s ? (wd === today ? 'bg-floresta font-semibold text-white' : 'bg-broto text-floresta') : 'text-salvia-clara'}`}>
                                  {s ? `${s.start.replace(':00', 'h')}–${s.end.replace(':00', 'h')}` : 'Folga'}
                                </span>
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </>
      )}

      <Modal
        open={editing !== null}
        title={editing?.kind === 'service' ? (editing.item ? 'Editar serviço' : 'Novo serviço') : editing?.item ? 'Editar profissional' : 'Novo profissional'}
        onClose={() => setEditing(null)}
      >
        {editing?.kind === 'service' && <ServiceForm service={editing.item} onSaved={closeAndReload} />}
        {editing?.kind === 'pro' && <ProfessionalForm pro={editing.item} services={services ?? []} onSaved={closeAndReload} />}
      </Modal>
    </div>
  )
}
