import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarDays, CalendarX2, ChevronLeft, ChevronRight, Clock, Loader2, Phone, Plus, Wallet, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { Appointment, Professional, Service } from '../../lib/types'
import { EMAIL_RE, weekdaysShort, addDays, brl, longDate, maskPhone, monthName, monthRange, onlyDigits, todayLocal, weekdayOf } from '../../lib/format'
import { Alert, Avatar, EmptyState, Modal, PageHeader, Spinner, useConfirm } from '../../components/ui'
import { useI18n } from '../../lib/i18n'

type PeriodKind = 'today' | 'week' | 'month' | 'all'
type Period = { kind: PeriodKind } | { kind: 'day'; date: string }

export const PAGE_SIZE = 10

const PERIODS: { kind: PeriodKind; label: string }[] = [
  { kind: 'today', label: 'Hoje' },
  { kind: 'week', label: 'Esta semana' },
  { kind: 'month', label: 'Este mês' },
  { kind: 'all', label: 'Todos' },
]

/** Intervalo [de, até] de cada filtro. A semana vai de domingo a sábado, como o calendário. */
export function periodRange(p: Period, today: string): [string, string] {
  switch (p.kind) {
    case 'today':
      return [today, today]
    case 'week': {
      const start = addDays(today, -weekdayOf(today))
      return [start, addDays(start, 6)]
    }
    case 'month':
      return monthRange(today)
    case 'all':
      return ['2000-01-01', '2099-12-31']
    case 'day':
      return [p.date, p.date]
  }
}

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

const nowMinutes = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

export default function Agenda() {
  // Profissional: só leitura e só os próprios agendamentos (o servidor já filtra)
  const { isAdmin } = useAuth()
  const { t, tr } = useI18n()
  const today = todayLocal()
  const [period, setPeriod] = useState<Period>({ kind: 'today' })
  const [proFilter, setProFilter] = useState('')
  const [page, setPage] = useState(1)
  const [calOffset, setCalOffset] = useState<0 | 1>(0)
  const [appts, setAppts] = useState<Appointment[]>([])
  const [monthAppts, setMonthAppts] = useState<Appointment[]>([])
  const [pros, setPros] = useState<Professional[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [confirmDialog, ask] = useConfirm()
  const listRef = useRef<HTMLElement>(null)

  const [from, to] = periodRange(period, today)
  const [calFrom, calTo] = monthRange(today, calOffset)

  const load = useCallback(async () => {
    setError('')
    try {
      const [a, m, p, s] = await Promise.all([
        api<Appointment[]>(`/appointments?from=${from}&to=${to}`),
        api<Appointment[]>(`/appointments?from=${calFrom}&to=${calTo}`),
        isAdmin ? api<Professional[]>('/professionals') : Promise.resolve([]),
        isAdmin ? api<Service[]>('/services') : Promise.resolve([]),
      ])
      setAppts(a)
      setMonthAppts(m)
      setPros(p)
      setServices(s)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Erro ao carregar a agenda.'))
    } finally {
      setLoading(false)
    }
  }, [from, to, calFrom, calTo, isAdmin])

  useEffect(() => {
    load()
  }, [load])

  const visible = proFilter ? appts.filter((a) => a.professional.id === proFilter) : appts
  const confirmed = visible.filter((a) => a.status === 'CONFIRMED')
  const cancelled = visible.length - confirmed.length
  const revenue = confirmed.reduce((s, a) => s + a.priceCents, 0)
  const now = nowMinutes()
  const next = confirmed.find((a) => a.date > today || (a.date === today && toMin(a.end) > now))

  // Paginação: 10 por página, contando agendamentos (não dias). Volta à página 1 quando o filtro muda.
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const pageItems = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  useEffect(() => setPage(1), [from, to, proFilter])

  const byDay = useMemo(() => {
    const groups = new Map<string, Appointment[]>()
    for (const a of pageItems) groups.set(a.date, [...(groups.get(a.date) ?? []), a])
    return [...groups.entries()]
  }, [pageItems])

  const label =
    period.kind === 'day'
      ? longDate(period.date)
      : t({ today: 'hoje', week: 'nesta semana', month: 'neste mês', all: 'no total' }[period.kind])

  async function cancel(a: Appointment) {
    const ok = await ask({
      title: t('Cancelar agendamento?'),
      message: tr('O agendamento de {name} em {date}, às {time}, será cancelado e o horário volta a ficar livre.', {
        name: <strong className="text-noite">{a.customerName}</strong>,
        date: longDate(a.date),
        time: a.start,
      }),
      confirmLabel: t('Cancelar agendamento'),
    })
    if (!ok) return
    await api(`/appointments/${a.id}/cancel`, { method: 'PATCH' })
    load()
  }

  const ready = !isAdmin || (pros.length > 0 && services.length > 0)

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        eyebrow={isAdmin ? t('Agenda') : t('Minha agenda')}
        title={isAdmin ? t('Seus agendamentos') : t('Seus atendimentos')}
        description={
          isAdmin
            ? t('Filtre por período ou profissional e use o calendário para ver o mês inteiro e o próximo.')
            : t('Sua agenda completa, inclusive os cancelados. Use o calendário para ver o mês inteiro e o próximo.')
        }
        actions={
          isAdmin && <button type="button" className="btn-primary" onClick={() => setCreating(true)} disabled={!ready}>
            {t('Novo agendamento')}
            <span className="btn-dot"><Plus size={16} /></span>
          </button>
        }
      />

      {error && <Alert>{error}</Alert>}

      {loading ? (
        <Spinner />
      ) : !ready ? (
        <EmptyState title={t('Vamos montar a sua agenda')}>
          {tr('Cadastre seus {link} para começar a receber agendamentos.', { link: <Link to="/admin/equipe">{t('serviços e profissionais')}</Link> })}
        </EmptyState>
      ) : (
        <>
          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label={t('Período')} className="grid w-full grid-cols-4 gap-1 rounded-full border border-borda bg-white p-1 sm:inline-flex sm:w-auto">
              {PERIODS.map((p) => {
                const on = period.kind === p.kind
                return (
                  <button
                    key={p.kind}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPeriod({ kind: p.kind })}
                    className={`min-h-[38px] whitespace-nowrap rounded-full px-1 text-[13px] font-semibold transition sm:px-4 sm:text-sm ${on ? 'bg-floresta text-white' : 'text-ardosia hover:text-noite'}`}
                  >
                    {t(p.label)}
                  </button>
                )
              })}
            </div>
            {period.kind === 'day' && (
              <span className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-lima pl-4 pr-1 text-sm font-semibold">
                {longDate(period.date)}
                <button type="button" aria-label={t('Limpar dia escolhido')} onClick={() => setPeriod({ kind: 'today' })} className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/60">
                  <X size={15} />
                </button>
              </span>
            )}
            {isAdmin && <label className="ml-auto w-full sm:w-auto">
              <span className="sr-only">{t('Profissional')}</span>
              <select className="field min-h-[44px] rounded-full py-0 text-sm sm:w-56" value={proFilter} onChange={(e) => setProFilter(e.target.value)}>
                <option value="">{t('Todos os profissionais')}</option>
                {pros.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>}
          </div>

          {/* Métricas do período */}
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <div className="tile bg-[#E6F2D3]">
              <span className="tile-icon bg-floresta text-lima"><CalendarCheck size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Agendamentos')}</span>
              <span className="tile-value">{confirmed.length}</span>
              <span className="text-xs text-ardosia">{t('confirmados {label}', { label })}</span>
            </div>
            <div className="tile bg-[#F3F9DC]">
              <span className="tile-icon bg-lima text-noite"><Wallet size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Receita prevista')}</span>
              <span className="tile-value">{brl(revenue)}</span>
              <span className="text-xs text-ardosia">{t('pagamento no local')}</span>
            </div>
            <div className="tile bg-[#E4EBEA]">
              <span className="tile-icon bg-ardosia text-white"><CalendarX2 size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Cancelados')}</span>
              <span className="tile-value">{cancelled}</span>
              <span className="text-xs text-ardosia">{t('{n} pelo cliente', { n: visible.filter((a) => a.cancelledByCustomer).length })}</span>
            </div>
            <div className="tile bg-noite text-white">
              <span className="tile-icon bg-musgo text-lima"><Clock size={18} /></span>
              <span className="text-sm font-medium text-salvia-clara">{t('Próximo atendimento')}</span>
              <span className="tile-value text-lima">{next ? next.start : '—'}</span>
              <span className="truncate text-xs text-salvia-clara">
                {next ? `${next.date === today ? t('Hoje') : longDate(next.date)} · ${next.customerName}` : t('nada pendente {label}', { label })}
              </span>
            </div>
          </div>

          <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
            {/* Lista do período, agrupada por dia */}
            <section ref={listRef} className="card flex min-w-0 scroll-mt-24 flex-col p-5 sm:p-6">
              <header className="mb-1 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays size={18} className="text-floresta" /> {t('Agendamentos')}</h2>
                <span className="text-sm text-ardosia">{visible.length} {label}</span>
              </header>

              {byDay.length === 0 ? (
                <p className="py-10 text-center text-sm text-ardosia">{t('Nenhum agendamento {label}.', { label })}</p>
              ) : (
                byDay.map(([date, items]) => (
                  <div key={date} className="flex flex-col">
                    <h3 className="mt-4 flex items-center justify-between gap-2 border-b border-borda pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-ardosia">
                      <span>{date === today ? `${t('Hoje')} · ${longDate(date)}` : longDate(date)}</span>
                      <span className="hidden shrink-0 sm:inline">{t('{n} confirmado(s)', { n: visible.filter((a) => a.date === date && a.status === 'CONFIRMED').length })}</span>
                    </h3>
                    <ul className="flex flex-col divide-y divide-borda">
                      {items.map((a) => <Row key={a.id} a={a} onCancel={isAdmin ? () => cancel(a) : undefined} showPro={isAdmin} />)}
                    </ul>
                  </div>
                ))
              )}

              {pages > 1 && (
                <nav aria-label={t('Paginação dos agendamentos')} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-borda pt-4">
                  <span className="text-sm text-ardosia">
                    {tr('Mostrando {range} de {total}', {
                      range: <strong className="text-noite">{(current - 1) * PAGE_SIZE + 1}–{(current - 1) * PAGE_SIZE + pageItems.length}</strong>,
                      total: visible.length,
                    })}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="btn-icon h-10 w-10 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={t('Página anterior')}
                      disabled={current === 1}
                      onClick={() => { setPage(current - 1); listRef.current?.scrollIntoView?.({ block: 'start' }) }}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <span className="min-w-[96px] text-center text-sm font-semibold" aria-live="polite">{t('Página {n} de {total}', { n: current, total: pages })}</span>
                    <button
                      type="button"
                      className="btn-icon h-10 w-10 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={t('Próxima página')}
                      disabled={current === pages}
                      onClick={() => { setPage(current + 1); listRef.current?.scrollIntoView?.({ block: 'start' }) }}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </nav>
              )}
            </section>

            {/* Calendário: mês atual e o próximo */}
            <MonthCalendar
              today={today}
              offset={calOffset}
              onOffset={setCalOffset}
              appts={proFilter ? monthAppts.filter((a) => a.professional.id === proFilter) : monthAppts}
              selected={period.kind === 'day' ? period.date : null}
              onPick={(date) => {
                setPeriod({ kind: 'day', date })
                // No celular o calendário fica abaixo da lista: volta para a lista do dia escolhido
                if (!window.matchMedia('(min-width: 1280px)').matches) listRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
              }}
            />
          </div>
        </>
      )}

      {confirmDialog}
      <Modal open={creating} title={t('Novo agendamento')} onClose={() => setCreating(false)}>
        {creating && (
          <NewAppointment
            date={period.kind === 'day' && period.date >= today ? period.date : today}
            services={services.filter((s) => s.active)}
            pros={pros.filter((p) => p.active)}
            onDone={(d) => {
              setCreating(false)
              setPeriod({ kind: 'day', date: d })
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function Row({ a, onCancel, showPro }: { a: Appointment; onCancel?: () => void; showPro: boolean }) {
  const { t } = useI18n()
  const off = a.status === 'CANCELLED'
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-2 py-3.5 sm:flex-nowrap ${off ? 'opacity-60' : ''}`}>
      <span className={`flex w-[60px] shrink-0 flex-col items-center rounded-xl py-1.5 leading-tight ${off ? 'bg-nevoa' : 'bg-broto'}`}>
        <span className={`font-display text-base font-bold ${off ? 'text-ardosia line-through' : 'text-floresta'}`}>{a.start}</span>
        <span className="text-[11px] text-ardosia">{t('até {time}', { time: a.end })}</span>
      </span>
      <div className="flex min-w-0 flex-[1_1_150px] flex-col">
        <span className="truncate font-semibold">{a.customerName}</span>
        <span className="truncate text-sm text-ardosia">{a.service.name} · {a.code}</span>
      </div>
      {showPro && (
        <span className="flex min-w-0 items-center gap-2 text-sm sm:w-[150px] sm:shrink-0">
          <Avatar name={a.professional.name} size={28} />
          <span className="truncate">{a.professional.name}</span>
        </span>
      )}
      <span
        className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
          off ? 'bg-ardosia/10 text-ardosia' : 'bg-lima/40 text-noite'
        }`}
      >
        {off ? (a.cancelledByCustomer ? t('Cancelado pelo cliente') : t('Cancelado')) : brl(a.priceCents)}
      </span>
      <div className="ml-auto flex shrink-0 gap-1.5">
        <a href={`tel:+55${a.customerPhone}`} className="btn-icon h-9 w-9" aria-label={t('Ligar para {name}', { name: a.customerName })} title={maskPhone(a.customerPhone)}>
          <Phone size={15} />
        </a>
        {!off && onCancel && (
          <button type="button" onClick={onCancel} className="btn-icon h-9 w-9 hover:border-red-300 hover:text-red-700" aria-label={t('Cancelar agendamento de {name}', { name: a.customerName })}>
            <X size={15} />
          </button>
        )}
      </div>
    </li>
  )
}

function MonthCalendar({ today, offset, onOffset, appts, selected, onPick }: {
  today: string
  offset: 0 | 1
  onOffset: (o: 0 | 1) => void
  appts: Appointment[]
  selected: string | null
  onPick: (date: string) => void
}) {
  const { t, tr } = useI18n()
  const [first, last] = monthRange(today, offset)
  const days = Number(last.slice(8))
  const lead = weekdayOf(first)
  const counts = new Map<string, number>()
  for (const a of appts) if (a.status === 'CONFIRMED') counts.set(a.date, (counts.get(a.date) ?? 0) + 1)
  const total = [...counts.values()].reduce((s, n) => s + n, 0)

  return (
    <section className="card flex min-w-0 flex-col gap-4 p-5 sm:p-6 xl:sticky xl:top-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays size={18} className="text-floresta" /> {monthName(first)}</h2>
        <div role="group" aria-label={t('Mês do calendário')} className="flex gap-1 rounded-full bg-nevoa p-1">
          {([0, 1] as const).map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={offset === o}
              onClick={() => onOffset(o)}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold transition ${offset === o ? 'bg-white text-noite shadow-card' : 'text-ardosia hover:text-noite'}`}
            >
              {o === 0 ? t('Este mês') : t('Próximo mês')}
            </button>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdaysShort().map((d) => (
          <span key={d} className="pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ardosia">{d}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = addDays(first, i)
          const n = counts.get(date) ?? 0
          const isToday = date === today
          const isSel = date === selected
          const past = date < today
          return (
            <button
              key={date}
              type="button"
              onClick={() => onPick(date)}
              aria-pressed={isSel}
              aria-label={`${longDate(date)}: ${t('{n} agendamento(s)', { n })}`}
              className={`relative flex aspect-square min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-semibold transition ${
                isSel ? 'bg-floresta text-white' : n ? 'bg-broto text-noite hover:bg-[#E6F2D3]' : 'text-noite hover:bg-nevoa'
              } ${past && !isSel ? 'opacity-50' : ''} ${isToday && !isSel ? 'ring-2 ring-inset ring-folha' : ''}`}
            >
              {i + 1}
              {n > 0 && (
                <span className={`rounded-full px-1.5 text-[10px] leading-4 ${isSel ? 'bg-lima text-noite' : 'bg-floresta text-white'}`}>{n}</span>
              )}
            </button>
          )
        })}
      </div>

      <p className="text-sm text-ardosia">
        {tr('{total} agendamento(s) confirmado(s) em {month}. Toque em um dia para ver a lista.', {
          total: <strong className="text-noite">{total}</strong>,
          month: monthName(first).toLowerCase(),
        })}
      </p>
    </section>
  )
}

function NewAppointment({ date: initialDate, services, pros, onDone }: { date: string; services: Service[]; pros: Professional[]; onDone: (date: string) => void }) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '')
  const [proId, setProId] = useState('')
  const [date, setDate] = useState(initialDate)
  const [time, setTime] = useState('')
  const [slots, setSlots] = useState<{ time: string; available: boolean }[]>([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()

  const eligible = pros.filter((p) => p.serviceIds.includes(serviceId))

  useEffect(() => {
    if (!serviceId || !date) return
    setTime('')
    const qs = new URLSearchParams({ serviceId, date, ...(proId ? { professionalId: proId } : {}) })
    api<{ time: string; available: boolean }[]>(`/appointments/slots?${qs}`).then(setSlots).catch(() => setSlots([]))
  }, [serviceId, proId, date])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/appointments', {
        method: 'POST',
        json: { serviceId, professionalId: proId || null, date, time, customerName: name, customerPhone: onlyDigits(phone), customerEmail: email.trim() },
      })
      onDone(date)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Não foi possível agendar.'))
    } finally {
      setBusy(false)
    }
  }

  const free = slots.filter((s) => s.available)
  const ok = serviceId && date && time && name.trim().length >= 2 && onlyDigits(phone).length >= 10 && EMAIL_RE.test(email.trim())

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label">
          {t('Serviço')}
          <select className="field" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setProId('') }}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} — {brl(s.priceCents)}</option>)}
          </select>
        </label>
        <label className="field-label">
          {t('Profissional')}
          <select className="field" value={proId} onChange={(e) => setProId(e.target.value)}>
            <option value="">{t('Qualquer um')}</option>
            {eligible.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="field-label">
          {t('Data')}
          <input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="field-label">
          {t('Horário')}
          <select className="field" value={time} onChange={(e) => setTime(e.target.value)} required>
            <option value="" disabled>{free.length ? t('Escolha um horário') : t('Sem horários livres')}</option>
            {free.map((s) => <option key={s.time} value={s.time}>{s.time}</option>)}
          </select>
        </label>
        <label className="field-label sm:col-span-2">
          {t('Nome do cliente')}
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="field-label">
          {t('Telefone')}
          <input className="field" type="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 90000-0000" required />
        </label>
        <label className="field-label">
          {t('E-mail')}
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
      </div>
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={!ok || busy} className="btn-primary self-end">
        {busy ? t('Agendando…') : t('Agendar')}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}</span>
      </button>
    </form>
  )
}
