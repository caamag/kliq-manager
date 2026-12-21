import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarOff, Check, Clock, Pencil, Plus, Scissors, Trash2, UserPlus, Users, Wallet, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useBillingStatus } from '../../lib/billing'
import { EXTRA_PROFESSIONAL_CENTS, INCLUDED_PROFESSIONALS } from '../../lib/plans'
import type { Professional, Service, TimeOff } from '../../lib/types'
import { weekdayShort, addDays, brl, dayParts, duration, longDate, todayLocal, weekdayOf } from '../../lib/format'
import { Alert, Avatar, Modal, PageHeader, Spinner, useConfirm, useMediaQuery } from '../../components/ui'
import ServiceForm from '../../components/forms/ServiceForm'
import { useI18n } from '../../lib/i18n'
import ProfessionalForm, { WEEK_ORDER } from '../../components/forms/ProfessionalForm'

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
  const [limitOpen, setLimitOpen] = useState(false)
  const { t, tr } = useI18n()
  const navigate = useNavigate()
  // Limite da equipe: os incluídos no plano mais as vagas extras pagas
  const billing = useBillingStatus()
  const maxPros = billing?.seats?.limit ?? INCLUDED_PROFESSIONALS
  /** Novo profissional: no limite, explica e oferece aumentar a equipe */
  const addPro = () => (pros.length >= maxPros ? setLimitOpen(true) : setEditing({ kind: 'pro', item: null }))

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
      title: t('Remover serviço?'),
      message: tr('{name} deixa de aparecer na página de agendamento. Se já tiver atendimentos no histórico, ele é só desativado.', { name: <strong className="text-noite">{s.name}</strong> }),
      confirmLabel: t('Remover serviço'),
    })
    if (!ok) return
    const r = await api<{ deactivated?: boolean }>(`/services/${s.id}`, { method: 'DELETE' })
    setNotice(r.deactivated ? t('"{name}" tem agendamentos no histórico, então foi desativado em vez de apagado.', { name: s.name }) : '')
    load()
  }

  async function removePro(p: Professional) {
    const ok = await ask({
      title: t('Remover profissional?'),
      message: tr('{name} sai da equipe, o acesso dele à plataforma é encerrado na hora e todos os agendamentos com esse profissional também são apagados. Não dá para desfazer.', { name: <strong className="text-noite">{p.name}</strong> }),
      confirmLabel: t('Remover profissional'),
    })
    if (!ok) return
    await api(`/professionals/${p.id}`, { method: 'DELETE' })
    load()
  }

  /** Liga/desliga um serviço para um profissional direto na tabela "Quem faz o quê" */
  async function toggle(p: Professional, serviceId: string) {
    // Cadastros antigos sem e-mail/telefone: completa no formulário antes
    if (!p.email || !p.phone) {
      setError(t('Complete o e-mail e o telefone de {name} para continuar.', { name: p.name }))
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
      setError(e instanceof Error ? e.message : t('Não foi possível atualizar.'))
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
        eyebrow={t('Equipe e serviços')}
        title={t('O que você oferece e quem faz')}
        description={t('Catálogo de serviços, profissionais e quem atende cada serviço, tudo numa tela.')}
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditing({ kind: 'service', item: null })}>
              <Plus size={16} /> {t('Novo serviço')}
            </button>
            <button type="button" className="btn-primary" onClick={addPro}>
              {t('Adicionar profissional')} <span className="btn-dot"><UserPlus size={16} /></span>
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
              <span className="text-sm font-medium text-ardosia">{t('Serviços ativos')}</span>
              <span className="tile-value">{active.length}</span>
              <span className="text-xs text-ardosia">{t('{n} inativo(s)', { n: services.length - active.length })}</span>
            </div>
            <div className="tile bg-[#F3F9DC]">
              <span className="tile-icon bg-lima text-noite"><Wallet size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Preço médio')}</span>
              <span className="tile-value">{brl(avgPrice)}</span>
              <span className="text-xs text-ardosia">{t('entre os serviços ativos')}</span>
            </div>
            <div className="tile bg-[#E4EBEA]">
              <span className="tile-icon bg-ardosia text-white"><Users size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Profissionais')}</span>
              <span className="tile-value">
                {pros.length}<span className="font-sans text-base font-normal text-ardosia"> {t('de {total}', { total: maxPros })}</span>
              </span>
              <span className="text-xs text-ardosia">{t('{n} na escala hoje', { n: pros.filter((p) => p.shifts.some((s) => s.weekday === today)).length })}</span>
            </div>
            <div className="tile bg-noite text-white">
              <span className="tile-icon bg-musgo text-lima"><Check size={18} /></span>
              <span className="text-sm font-medium text-salvia-clara">{t('Cobertura')}</span>
              <span className="tile-value text-lima">
                {active.length - uncovered.length}/{active.length}
              </span>
              <span className="text-xs text-salvia-clara">{uncovered.length ? t('{n} serviço(s) sem ninguém', { n: uncovered.length }) : t('todo serviço tem profissional')}</span>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
            {/* Catálogo de serviços */}
            <section className="card flex min-w-0 flex-col p-5 sm:p-6">
              <header className="mb-2 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Scissors size={18} className="text-floresta" /> {t('Serviços')}</h2>
                <button type="button" className="text-sm font-semibold text-floresta hover:text-noite" onClick={() => setEditing({ kind: 'service', item: null })}>
                  + {t('Adicionar')}
                </button>
              </header>
              {services.length === 0 && <p className="py-8 text-center text-sm text-ardosia">{t('Nenhum serviço ainda. Cadastre o primeiro para abrir a agenda.')}</p>}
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
                          {!s.active && <span className="rounded-full bg-ardosia/10 px-2 py-0.5 text-[11px] font-medium text-ardosia">{t('inativo')}</span>}
                        </span>
                        <span className="truncate text-sm text-ardosia">{s.description || t('Sem descrição')}</span>
                      </div>
                      {/* Duração como barra proporcional */}
                      <div className="flex w-[110px] shrink-0 flex-col gap-1.5">
                        <span className="flex items-center gap-1 text-xs font-medium text-ardosia"><Clock size={12} /> {duration(s.durationMin)}</span>
                        <span className="h-2 overflow-hidden rounded-full bg-broto">
                          <span className="block h-full rounded-full bg-folha" style={{ width: `${Math.max(8, (s.durationMin / maxDuration) * 100)}%` }} />
                        </span>
                      </div>
                      <div className="flex -space-x-2" title={who.map((p) => p.name).join(', ') || t('Ninguém atende')}>
                        {who.length ? who.slice(0, 4).map((p) => (
                          <span key={p.id} className="rounded-full ring-2 ring-white"><Avatar name={p.name} size={30} /></span>
                        )) : <span className="text-xs font-medium text-red-700">{t('Sem profissional')}</span>}
                      </div>
                      <span className="w-[72px] shrink-0 text-right font-display text-lg font-bold text-floresta">{brl(s.priceCents)}</span>
                      <div className="flex gap-1.5">
                        <button type="button" className="btn-icon h-9 w-9" aria-label={t('Editar {name}', { name: s.name })} onClick={() => setEditing({ kind: 'service', item: s })}><Pencil size={15} /></button>
                        <button type="button" className="btn-icon h-9 w-9 hover:border-red-300 hover:text-red-700" aria-label={t('Remover {name}', { name: s.name })} onClick={() => removeService(s)}><Trash2 size={15} /></button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>

            {/* Profissionais */}
            <section className="card flex min-w-0 flex-col p-5 sm:p-6">
              <header className="mb-2 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Users size={18} className="text-floresta" /> {t('Profissionais')}</h2>
                <span className="text-sm text-ardosia">{t('{n} de {total}', { n: pros.length, total: maxPros })}</span>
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
                          {p.bookable === false && (
                            <span className="shrink-0 rounded-full bg-red-50 px-2 py-px text-[11px] font-semibold text-red-800" title={t('Sem vaga paga: não aparece para o cliente agendar. Renove as vagas extras na Assinatura.')}>
                              {t('Fora do agendamento')}
                            </span>
                          )}
                          {!p.hasAccess && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-px text-[11px] font-semibold text-amber-900">{t('Sem acesso')}</span>}
                          <span className="truncate">{t('{n} serviço(s)', { n: p.serviceIds.length })}{p.phone ? ` · ${p.phone}` : ''}</span>
                        </span>
                      </div>
                      {offToday.has(p.id) ? (
                        <span className="hidden whitespace-nowrap rounded-full bg-[#F3F9DC] px-2.5 py-1 text-xs font-semibold text-noite sm:inline-flex">{t('De folga hoje')}</span>
                      ) : (
                        <span className={`hidden whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${shift ? 'bg-broto text-floresta' : 'bg-ardosia/10 text-ardosia'}`}>
                          {shift ? `${t('Hoje')} ${shift.start.replace(":00", "h")}–${shift.end.replace(":00", "h")}` : t('Folga hoje')}
                        </span>
                      )}
                      <button type="button" className="btn-icon h-9 w-9" aria-label={t('Editar {name}', { name: p.name })} onClick={() => setEditing({ kind: 'pro', item: p })}><Pencil size={15} /></button>
                      <button type="button" className="btn-icon h-9 w-9 hover:border-red-300 hover:text-red-700" aria-label={t('Remover {name}', { name: p.name })} onClick={() => removePro(p)}><Trash2 size={15} /></button>
                    </li>
                  )
                })}
                {pros.length >= maxPros && (
                  <li className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setLimitOpen(true)}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-[#B9CBB3] text-sm font-medium text-ardosia transition hover:border-floresta hover:text-floresta"
                    >
                      <UserPlus size={16} className="text-floresta" /> {t('Aumentar minha equipe')}
                    </button>
                  </li>
                )}
                {Array.from({ length: Math.max(0, maxPros - pros.length) }, (_, i) => (
                  <li key={`vaga-${i}`} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setEditing({ kind: 'pro', item: null })}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-[#B9CBB3] text-sm font-medium text-ardosia transition hover:border-floresta hover:text-floresta"
                    >
                      <Plus size={16} className="text-floresta" /> {t('Vaga {n} de {total}', { n: pros.length + i + 1, total: maxPros })}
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
      {/* Limite da equipe: oferece aumentar o time (vagas extras, na tela de compra) */}
      <Modal
        open={limitOpen}
        size="sm"
        title={t('Sua equipe está completa')}
        onClose={() => setLimitOpen(false)}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setLimitOpen(false)}>{t('Cancelar')}</button>
            <button type="button" className="btn-primary justify-between" onClick={() => navigate('/admin/assinatura/equipe')}>
              {t('Aumentar time')} <span className="btn-dot"><ArrowRight size={16} /></span>
            </button>
          </>
        }
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-broto text-floresta"><Users size={26} /></span>
          <p className="text-lg font-semibold">{t('Você atingiu o limite de {n} profissionais.', { n: maxPros })}</p>
          <p className="text-sm text-ardosia">
            {t('Para adicionar mais alguém, compre mais espaço na equipe: cada profissional a mais custa {price} por mês, ou 12% a menos pagando o ano.', { price: brl(EXTRA_PROFESSIONAL_CENTS) })}
          </p>
        </div>
      </Modal>
      <Modal
        open={editing !== null}
        title={editing?.kind === 'service' ? (editing.item ? t('Editar serviço') : t('Novo serviço')) : editing?.item ? t('Editar profissional') : t('Novo profissional')}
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
  const { t, tr } = useI18n()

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
      setMsg({ tone: 'success', text: t('Folga marcada para {date}. {name} não aparece na agenda nesse dia.', { date: longDate(date).toLowerCase(), name: pro?.name.split(' ')[0] }) })
      setReason('')
      onChange()
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : t('Não foi possível marcar a folga.') })
    } finally {
      setBusy(false)
    }
  }

  async function remove(off: TimeOff) {
    const ok = await ask({
      title: t('Desmarcar folga?'),
      message: tr('{name} volta a aparecer na agenda em {date}, conforme a escala.', { name: <strong className="text-noite">{off.professionalName}</strong>, date: longDate(off.date).toLowerCase() }),
      confirmLabel: t('Desmarcar folga'),
      tone: 'default',
    })
    if (!ok) return
    await api(`/professionals/time-off/${off.id}`, { method: 'DELETE' })
    onChange()
  }

  return (
    <section className="card grid min-w-0 gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-8">
      <form onSubmit={add} className="flex flex-col gap-4">
        <header className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarOff size={18} className="text-floresta" /> {t('Folgas avulsas')}</h2>
          <p className="text-sm text-ardosia">{t('Um dia específico em que o profissional não vai atender. Não se repete: a escala da semana continua igual.')}</p>
        </header>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field-label">
            {t('Profissional')}
            <select className="field" value={selected} onChange={(e) => setProId(e.target.value)}>
              {pros.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            {t('Dia da folga')}
            <input className="field" type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label className="field-label">
          <span>{t('Motivo')} <span className="text-xs font-normal text-salvia">{t('(opcional, só você vê)')}</span></span>
          <input className="field" maxLength={80} placeholder={t('Ex.: consulta médica, curso, viagem')} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {!worksThatDay && <p className="text-sm text-ardosia">{t('{name} já não trabalha neste dia da semana pela escala.', { name: pro?.name.split(' ')[0] })}</p>}
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <button type="submit" className="btn-primary self-start" disabled={busy || !selected || !date}>
          {busy ? t('Marcando…') : t('Marcar folga')} <span className="btn-dot"><CalendarOff size={16} /></span>
        </button>
      </form>

      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="flex items-center justify-between text-sm font-semibold text-ardosia">
          {t('Próximas folgas')} <span className="font-normal">{list.length}</span>
        </h3>
        {list.length === 0 ? (
          <p className="flex min-h-[120px] items-center justify-center rounded-2xl border-[1.5px] border-dashed border-borda-forte px-4 text-center text-sm text-ardosia">
            {t('Nenhuma folga marcada. Toda a equipe segue a escala da semana.')}
          </p>
        ) : (
          <ul className="stagger flex flex-col gap-2">
            {list.map((off) => {
              const d = dayParts(off.date)
              return (
                <li key={off.id} className="flex items-center gap-3 rounded-2xl bg-nevoa p-2.5 pr-3">
                  <span className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${off.date === today ? 'bg-noite text-lima' : 'bg-white text-noite'}`}>
                    <span className="font-display text-lg font-bold">{d.num}</span>
                    <span className="text-[10px] font-semibold uppercase">{d.month}</span>
                  </span>
                  <Avatar name={off.professionalName} size={32} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold">{off.professionalName}</span>
                    <span className="truncate text-xs text-ardosia">
                      {off.date === today ? t('Hoje') : longDate(off.date)}{off.reason ? ` · ${off.reason}` : ''}
                    </span>
                  </div>
                  <button type="button" className="btn-icon h-9 w-9 hover:border-red-300 hover:text-red-700" aria-label={t('Desmarcar folga de {name} em {date}', { name: off.professionalName, date: off.date })} onClick={() => remove(off)}>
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
  const { t } = useI18n()
  return (
    <section className="card min-w-0 p-5 sm:p-6">
      <header className="mb-4 flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('Quem faz o quê')}</h2>
        <p className="text-sm text-ardosia">
          {wide ? t('Clique num quadrado para ligar ou desligar o serviço daquele profissional.') : t('Toque no nome do profissional para ligar ou desligar o serviço.')}
        </p>
      </header>
      {wide ? (
        <table className="w-full border-separate border-spacing-y-1.5 text-sm">
          <thead>
            <tr>
              <th className="pb-2 text-left font-medium text-ardosia">{t('Serviço')}</th>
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
                        aria-label={t(on ? '{name} faz {service}' : '{name} não faz {service}', { name: p.name, service: s.name })}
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
                  <span className={`shrink-0 text-xs ${count ? 'text-ardosia' : 'font-semibold text-red-700'}`}>{count ? t('{n} de {total}', { n: count, total: pros.length }) : t('ninguém faz')}</span>
                </span>
                <span className="flex flex-wrap gap-2">
                  {pros.map((p) => {
                    const on = p.serviceIds.includes(s.id)
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={on}
                        aria-label={t(on ? '{name} faz {service}' : '{name} não faz {service}', { name: p.name, service: s.name })}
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
  const { t } = useI18n()
  const short = (time: string) => time.replace(':00', 'h')
  return (
    <section className="card min-w-0 p-5 sm:p-6">
      <header className="mb-4 flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('Escala da semana')}</h2>
        <p className="text-sm text-ardosia">{t('Horário de cada profissional por dia. Para mudar, edite o profissional.')}</p>
      </header>
      {wide ? (
        <table className="w-full border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              <th className="pb-1 text-left font-medium text-ardosia">{t('Profissional')}</th>
              {WEEK_ORDER.map((wd) => (
                <th key={wd} className={`pb-1 text-xs font-semibold ${wd === today ? 'text-floresta' : 'text-ardosia'}`}>{weekdayShort(wd)}</th>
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
                        {s ? `${short(s.start)}–${short(s.end)}` : t('Folga')}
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
                      <span className={`text-[11px] font-semibold ${s ? '' : 'text-salvia'}`}>{weekdayShort(wd)}</span>
                      {s ? <><span>{short(s.start)}</span><span>{short(s.end)}</span></> : <span className="py-[3px]">{t('folga')}</span>}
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
