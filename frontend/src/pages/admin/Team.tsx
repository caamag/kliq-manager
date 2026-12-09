import { useEffect, useMemo, useState } from 'react'
import { CalendarOff, Check, Clock, Pencil, Plus, Scissors, Trash2, UserPlus, Users, Wallet, X } from 'lucide-react'
import { api } from '../../lib/api'
import type { Professional, Service, TimeOff } from '../../lib/types'
import { WEEKDAYS_SHORT, addDays, brl, dayParts, duration, longDate, todayLocal, weekdayOf } from '../../lib/format'
import { Alert, Avatar, Modal, PageHeader, Spinner, useConfirm, useMediaQuery } from '../../components/ui'
import ServiceForm from '../../components/forms/ServiceForm'
import ProfessionalForm, { WEEK_ORDER } from '../../components/forms/ProfessionalForm'

const MAX_PROS = 5
// Tons claros da paleta para os ícones dos serviços (seguem a ordem do catálogo)
const TINTS = ['bg-[#F3F9DC] text-floresta', 'bg-[#E6F2D3] text-floresta', 'bg-[#E4EBEA] text-ardosia', 'bg-broto text-folha-simbolo']

type Editing = { kind: 'service'; item: Service | null } | { kind: 'pro'; item: Professional | null } | null

export default function Team() {
  const [services, setServices] = useState<Service[] | null>(null)
  const [pros, setPros] = useState<Professional[]>([])
  const [timeOff, setTimeOff] = useState<TimeOff[]>([])
  const [editing, setEditing] = useState<Editing>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmDialog, ask] = useConfirm()

  const load = () =>
    Promise.all([api<Service[]>('/services'), api<Professional[]>('/professionals'), api<TimeOff[]>('/professionals/time-off')])
      .then(([s, p, t]) => {
        setServices(s)
        setPros(p)
        setTimeOff(t)
      })
      .catch((e) => setError(e.message))

  useEffect(() => {
    load()
  }, [])

  const active = services?.filter((s) => s.active) ?? []
  const avgPrice = active.length ? Math.round(active.reduce((s, x) => s + x.priceCents, 0) / active.length) : 0
  const maxDuration = Math.max(60, ...(services ?? []).map((s) => s.durationMin))
  const uncovered = active.filter((s) => !pros.some((p) => p.active && p.serviceIds.includes(s.id)))
  const todayDate = todayLocal()
  const today = weekdayOf(todayDate)
  const offToday = new Set(timeOff.filter((t) => t.date === todayDate).map((t) => t.professionalId))
  const prosByService = useMemo(() => {
    const m = new Map<string, Professional[]>()
    for (const s of services ?? []) m.set(s.id, pros.filter((p) => p.serviceIds.includes(s.id)))
    return m
  }, [services, pros])

  async function removeService(s: Service) {
    const ok = await ask({
      title: 'Remover serviço?',
      message: <><strong className="text-noite">{s.name}</strong> deixa de aparecer na página de agendamento. Se já tiver atendimentos no histórico, ele é só desativado.</>,
      confirmLabel: 'Remover serviço',
    })
    if (!ok) return
    const r = await api<{ deactivated?: boolean }>(`/services/${s.id}`, { method: 'DELETE' })
    setNotice(r.deactivated ? `"${s.name}" tem agendamentos no histórico, então foi desativado em vez de apagado.` : '')
    load()
  }

  async function removePro(p: Professional) {
    const ok = await ask({
      title: 'Remover profissional?',
      message: <><strong className="text-noite">{p.name}</strong> sai da equipe, o acesso dele à plataforma é encerrado na hora e todos os agendamentos com esse profissional também são apagados. Não dá para desfazer.</>,
      confirmLabel: 'Remover profissional',
    })
    if (!ok) return
    await api(`/professionals/${p.id}`, { method: 'DELETE' })
    load()
  }

  /** Liga/desliga um serviço para um profissional direto na tabela "Quem faz o quê" */
  async function toggle(p: Professional, serviceId: string) {
    // Cadastros antigos sem e-mail/telefone: completa no formulário antes
    if (!p.email || !p.phone) {
      setError(`Complete o e-mail e o telefone de ${p.name} para continuar.`)
      setEditing({ kind: 'pro', item: p })
      return
    }
    const serviceIds = p.serviceIds.includes(serviceId) ? p.serviceIds.filter((x) => x !== serviceId) : [...p.serviceIds, serviceId]
    setPros((list) => list.map((x) => (x.id === p.id ? { ...x, serviceIds } : x)))
    try {
      await api(`/professionals/${p.id}`, {
        method: 'PUT',
        json: { name: p.name, phone: p.phone, email: p.email, active: p.active, serviceIds, shifts: p.shifts },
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
      {notice && <Alert tone="success">{notice}</Alert>}

      {!services ? (
        <Spinner />
      ) : (
        <>
          {/* Métricas */}
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <div className="tile bg-[#E6F2D3]">
              <span className="tile-icon bg-floresta text-lima"><Scissors size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Serviços ativos</span>
              <span className="tile-value">{active.length}</span>
              <span className="text-xs text-ardosia">{services.length - active.length} inativo(s)</span>
            </div>
            <div className="tile bg-[#F3F9DC]">
              <span className="tile-icon bg-lima text-noite"><Wallet size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Preço médio</span>
              <span className="tile-value">{brl(avgPrice)}</span>
              <span className="text-xs text-ardosia">entre os serviços ativos</span>
            </div>
            <div className="tile bg-[#E4EBEA]">
              <span className="tile-icon bg-ardosia text-white"><Users size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Profissionais</span>
              <span className="tile-value">
                {pros.length}<span className="font-sans text-base font-normal text-ardosia"> de {MAX_PROS}</span>
              </span>
              <span className="text-xs text-ardosia">{pros.filter((p) => p.shifts.some((s) => s.weekday === today)).length} na escala hoje</span>
            </div>
            <div className="tile bg-noite text-white">
              <span className="tile-icon bg-musgo text-lima"><Check size={18} /></span>
              <span className="text-sm font-medium text-salvia-clara">Cobertura</span>
              <span className="tile-value text-lima">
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
                        <span className="flex min-w-0 items-center gap-1.5 text-sm text-ardosia">
                          {!p.hasAccess && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-px text-[11px] font-semibold text-amber-900">Sem acesso</span>}
                          <span className="truncate">{p.serviceIds.length} serviço(s){p.phone ? ` · ${p.phone}` : ''}</span>
                        </span>
                      </div>
                      {offToday.has(p.id) ? (
                        <span className="hidden whitespace-nowrap rounded-full bg-[#F3F9DC] px-2.5 py-1 text-xs font-semibold text-noite sm:inline-flex">De folga hoje</span>
                      ) : (
                        <span className={`hidden whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${shift ? 'bg-broto text-floresta' : 'bg-ardosia/10 text-ardosia'}`}>
                          {shift ? `Hoje ${shift.start.replace(":00", "h")}–${shift.end.replace(":00", "h")}` : "Folga hoje"}
                        </span>
                      )}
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

          {pros.length > 0 && <TimeOffCard pros={pros} list={timeOff} onChange={load} ask={ask} />}

          {pros.length > 0 && services.length > 0 && (
            <div className="grid gap-5 2xl:grid-cols-2">
              <WhoDoesWhat services={services} pros={pros} onToggle={toggle} />
              <WeekSchedule pros={pros} today={today} />
            </div>
          )}
        </>
      )}

      {confirmDialog}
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

/** Folgas avulsas: um dia específico em que o profissional não atende (sem recorrência) */
function TimeOffCard({ pros, list, onChange, ask }: { pros: Professional[]; list: TimeOff[]; onChange: () => void; ask: ReturnType<typeof useConfirm>[1] }) {
  const today = todayLocal()
  const [proId, setProId] = useState(pros[0]?.id ?? '')
  const [date, setDate] = useState(addDays(today, 1))
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  // se o profissional escolhido for removido, volta para o primeiro
  const selected = pros.some((p) => p.id === proId) ? proId : pros[0]?.id ?? ''
  const pro = pros.find((p) => p.id === selected)
  const worksThatDay = !pro || !date || pro.shifts.some((s) => s.weekday === weekdayOf(date))

  async function add(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      await api('/professionals/time-off', { method: 'POST', json: { professionalId: selected, date, reason: reason.trim() || undefined } })
      setMsg({ tone: 'success', text: `Folga marcada para ${longDate(date).toLowerCase()}. ${pro?.name.split(' ')[0]} não aparece na agenda nesse dia.` })
      setReason('')
      onChange()
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Não foi possível marcar a folga.' })
    } finally {
      setBusy(false)
    }
  }

  async function remove(t: TimeOff) {
    const ok = await ask({
      title: 'Desmarcar folga?',
      message: <><strong className="text-noite">{t.professionalName}</strong> volta a aparecer na agenda em {longDate(t.date).toLowerCase()}, conforme a escala.</>,
      confirmLabel: 'Desmarcar folga',
      tone: 'default',
    })
    if (!ok) return
    await api(`/professionals/time-off/${t.id}`, { method: 'DELETE' })
    onChange()
  }

  return (
    <section className="card grid min-w-0 gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-8">
      <form onSubmit={add} className="flex flex-col gap-4">
        <header className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarOff size={18} className="text-floresta" /> Folgas avulsas</h2>
          <p className="text-sm text-ardosia">Um dia específico em que o profissional não vai atender. Não se repete: a escala da semana continua igual.</p>
        </header>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field-label">
            Profissional
            <select className="field" value={selected} onChange={(e) => setProId(e.target.value)}>
              {pros.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            Dia da folga
            <input className="field" type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label className="field-label">
          <span>Motivo <span className="text-xs font-normal text-salvia">(opcional, só você vê)</span></span>
          <input className="field" maxLength={80} placeholder="Ex.: consulta médica, curso, viagem" value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {!worksThatDay && <p className="text-sm text-ardosia">{pro?.name.split(' ')[0]} já não trabalha neste dia da semana pela escala.</p>}
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <button type="submit" className="btn-primary self-start" disabled={busy || !selected || !date}>
          {busy ? 'Marcando…' : 'Marcar folga'} <span className="btn-dot"><CalendarOff size={16} /></span>
        </button>
      </form>

      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="flex items-center justify-between text-sm font-semibold text-ardosia">
          Próximas folgas <span className="font-normal">{list.length}</span>
        </h3>
        {list.length === 0 ? (
          <p className="flex min-h-[120px] items-center justify-center rounded-2xl border-[1.5px] border-dashed border-borda-forte px-4 text-center text-sm text-ardosia">
            Nenhuma folga marcada. Toda a equipe segue a escala da semana.
          </p>
        ) : (
          <ul className="stagger flex flex-col gap-2">
            {list.map((t) => {
              const d = dayParts(t.date)
              return (
                <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-nevoa p-2.5 pr-3">
                  <span className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${t.date === today ? 'bg-noite text-lima' : 'bg-white text-noite'}`}>
                    <span className="font-display text-lg font-bold">{d.num}</span>
                    <span className="text-[10px] font-semibold uppercase">{d.month}</span>
                  </span>
                  <Avatar name={t.professionalName} size={32} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold">{t.professionalName}</span>
                    <span className="truncate text-xs text-ardosia">
                      {t.date === today ? 'Hoje' : longDate(t.date)}{t.reason ? ` · ${t.reason}` : ''}
                    </span>
                  </div>
                  <button type="button" className="btn-icon h-9 w-9 hover:border-red-300 hover:text-red-700" aria-label={`Desmarcar folga de ${t.professionalName} em ${t.date}`} onClick={() => remove(t)}>
                    <X size={15} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

/**
 * "Quem faz o quê".
 * Desktop: matriz serviço × profissional. Celular: um bloco por serviço com os profissionais
 * em botões que quebram linha — tudo visível sem rolar para o lado.
 */
function WhoDoesWhat({ services, pros, onToggle }: { services: Service[]; pros: Professional[]; onToggle: (p: Professional, serviceId: string) => void }) {
  const wide = useMediaQuery('(min-width: 768px)')
  return (
    <section className="card min-w-0 p-5 sm:p-6">
      <header className="mb-4 flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Quem faz o quê</h2>
        <p className="text-sm text-ardosia">
          {wide ? 'Clique num quadrado para ligar ou desligar o serviço daquele profissional.' : 'Toque no nome do profissional para ligar ou desligar o serviço.'}
        </p>
      </header>
      {wide ? (
        <table className="w-full border-separate border-spacing-y-1.5 text-sm">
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
                        onClick={() => onToggle(p, s.id)}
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
      ) : (
        <ul className="flex flex-col gap-3">
          {services.map((s) => {
            const count = pros.filter((p) => p.serviceIds.includes(s.id)).length
            return (
              <li key={s.id} className={`flex flex-col gap-2.5 rounded-2xl bg-nevoa p-3.5 ${s.active ? '' : 'opacity-55'}`}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{s.name}</span>
                  <span className={`shrink-0 text-xs ${count ? 'text-ardosia' : 'font-semibold text-red-700'}`}>{count ? `${count} de ${pros.length}` : 'ninguém faz'}</span>
                </span>
                <span className="flex flex-wrap gap-2">
                  {pros.map((p) => {
                    const on = p.serviceIds.includes(s.id)
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${p.name} ${on ? 'faz' : 'não faz'} ${s.name}`}
                        onClick={() => onToggle(p, s.id)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border-[1.5px] py-1 pl-1.5 pr-3 text-sm font-semibold transition active:scale-[.97] ${
                          on ? 'border-floresta bg-floresta text-white' : 'border-dashed border-borda-forte bg-white text-ardosia'
                        }`}
                      >
                        <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${on ? 'bg-lima text-noite' : 'border-[1.5px] border-borda-forte'}`}>
                          {on ? <Check size={13} strokeWidth={3.2} /> : <Plus size={13} />}
                        </span>
                        {p.name.split(' ')[0]}
                      </button>
                    )
                  })}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** Escala da semana. Desktop: tabela; celular: um cartão por profissional com os 7 dias numa grade compacta. */
function WeekSchedule({ pros, today }: { pros: Professional[]; today: number }) {
  const wide = useMediaQuery('(min-width: 768px)')
  const short = (t: string) => t.replace(':00', 'h')
  return (
    <section className="card min-w-0 p-5 sm:p-6">
      <header className="mb-4 flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Escala da semana</h2>
        <p className="text-sm text-ardosia">Horário de cada profissional por dia. Para mudar, edite o profissional.</p>
      </header>
      {wide ? (
        <table className="w-full border-separate border-spacing-1 text-sm">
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
                        {s ? `${short(s.start)}–${short(s.end)}` : 'Folga'}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ul className="flex flex-col gap-4">
          {pros.map((p) => (
            <li key={p.id} className="flex flex-col gap-2">
              <span className="flex items-center gap-2 text-sm font-semibold"><Avatar name={p.name} size={26} /> {p.name}</span>
              <span className="grid grid-cols-7 gap-1">
                {WEEK_ORDER.map((wd) => {
                  const s = p.shifts.find((x) => x.weekday === wd)
                  return (
                    <span
                      key={wd}
                      className={`flex flex-col items-center gap-0.5 rounded-lg px-0.5 py-1.5 text-center text-[10px] leading-tight ${
                        s ? (wd === today ? 'bg-floresta text-white' : 'bg-broto text-floresta') : 'bg-nevoa text-salvia-clara'
                      }`}
                    >
                      <span className={`text-[11px] font-semibold ${s ? '' : 'text-salvia'}`}>{WEEKDAYS_SHORT[wd]}</span>
                      {s ? <><span>{short(s.start)}</span><span>{short(s.end)}</span></> : <span className="py-[3px]">folga</span>}
                    </span>
                  )
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
