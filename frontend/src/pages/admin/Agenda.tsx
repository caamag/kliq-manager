import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Loader2, Phone, Plus, X } from 'lucide-react'
import { api } from '../../lib/api'
import type { Appointment, Professional, Service } from '../../lib/types'
import { EMAIL_RE, addDays, brl, longDate, maskPhone, onlyDigits, todayLocal, weekdayOf } from '../../lib/format'
import { Alert, Avatar, EmptyState, Modal, PageHeader, Spinner, useConfirm } from '../../components/ui'

export default function Agenda() {
  const [date, setDate] = useState(todayLocal)
  const [appts, setAppts] = useState<Appointment[]>([])
  const [pros, setPros] = useState<Professional[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [confirmDialog, ask] = useConfirm()

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [a, p, s] = await Promise.all([
        api<Appointment[]>(`/appointments?from=${date}&to=${date}`),
        api<Professional[]>('/professionals'),
        api<Service[]>('/services'),
      ])
      setAppts(a)
      setPros(p)
      setServices(s)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar a agenda.')
    } finally {
      setLoading(false)
    }
  }, [date])

  useEffect(() => {
    load()
  }, [load])

  const wd = weekdayOf(date)
  const confirmed = appts.filter((a) => a.status === 'CONFIRMED')
  const revenue = confirmed.reduce((s, a) => s + a.priceCents, 0)
  const working = pros.filter((p) => p.active && p.shifts.some((s) => s.weekday === wd))
  const columns = useMemo(() => {
    const ids = new Set([...working.map((p) => p.id), ...appts.map((a) => a.professional.id)])
    return pros.filter((p) => ids.has(p.id))
  }, [pros, working, appts])

  async function cancel(a: Appointment) {
    const ok = await ask({
      title: 'Cancelar agendamento?',
      message: <>O agendamento de <strong className="text-noite">{a.customerName}</strong> às {a.start} será cancelado e o horário volta a ficar livre.</>,
      confirmLabel: 'Cancelar agendamento',
    })
    if (!ok) return
    await api(`/appointments/${a.id}/cancel`, { method: 'PATCH' })
    load()
  }

  const isToday = date === todayLocal()

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={isToday ? 'Agenda · hoje' : 'Agenda'}
        title={longDate(date)}
        actions={
          <>
            <button type="button" className="btn-icon" aria-label="Dia anterior" onClick={() => setDate((d) => addDays(d, -1))}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" className="btn-secondary" onClick={() => setDate(todayLocal())}>Hoje</button>
            <button type="button" className="btn-icon" aria-label="Próximo dia" onClick={() => setDate((d) => addDays(d, 1))}>
              <ChevronRight size={18} />
            </button>
            <label className="sr-only" htmlFor="agenda-date">Escolher data</label>
            <input id="agenda-date" type="date" className="field min-h-[44px] w-auto rounded-full px-4 text-sm" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <button type="button" className="btn-primary" onClick={() => setCreating(true)} disabled={!services.length || !pros.length}>
              Novo agendamento
              <span className="btn-dot"><Plus size={16} /></span>
            </button>
          </>
        }
      />

      <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Agendamentos" value={String(confirmed.length)} />
        <Stat label="Receita prevista" value={brl(revenue)} dark />
        <Stat label="Cancelados" value={String(appts.length - confirmed.length)} />
        <Stat label="Profissionais na escala" value={String(working.length)} suffix={`de ${pros.length}`} />
      </div>

      {error && <Alert>{error}</Alert>}

      {loading ? (
        <Spinner />
      ) : !pros.length || !services.length ? (
        <EmptyState title="Vamos montar a sua agenda">
          Cadastre seus <Link to="/admin/equipe">serviços e profissionais</Link> para começar a
          receber agendamentos.
        </EmptyState>
      ) : !columns.length ? (
        <EmptyState title="Ninguém na escala neste dia">Nenhum profissional trabalha neste dia da semana.</EmptyState>
      ) : (
        <div key={date} className="stagger grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {columns.map((p) => {
            const shift = p.shifts.find((s) => s.weekday === wd)
            const items = appts.filter((a) => a.professional.id === p.id)
            return (
              <section key={p.id} className="card flex min-w-0 flex-col gap-3 p-5">
                <header className="flex items-center gap-3 border-b border-borda pb-3">
                  <Avatar name={p.name} />
                  <div className="flex flex-col">
                    <h2 className="text-[17px] font-semibold leading-snug">{p.name}</h2>
                    <span className="text-sm text-ardosia">{shift ? `${shift.start} – ${shift.end}` : 'Fora da escala'}</span>
                  </div>
                </header>
                {items.length === 0 && <p className="py-4 text-center text-sm text-salvia">Sem agendamentos.</p>}
                {items.map((a) => (
                  <article key={a.id} className={`flex flex-col gap-1 rounded-xl px-4 py-3.5 ${a.status === 'CANCELLED' ? 'bg-ardosia/[.06] opacity-70' : 'bg-broto'}`}>
                    <div className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                      <span className={`rounded-full px-2.5 py-0.5 ${a.status === 'CANCELLED' ? 'bg-white text-ardosia line-through' : 'bg-lima text-noite'}`}>
                        {a.start} – {a.end}
                      </span>
                      <span className="text-floresta">{a.status === 'CANCELLED' ? (a.cancelledByCustomer ? 'Cancelado pelo cliente' : 'Cancelado') : brl(a.priceCents)}</span>
                    </div>
                    <span className="font-semibold">{a.customerName}</span>
                    <span className="text-sm text-ardosia">{a.service.name} · {a.code}</span>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <a href={`tel:+55${a.customerPhone}`} className="inline-flex items-center gap-1.5 text-sm">
                        <Phone size={14} /> {maskPhone(a.customerPhone)}
                      </a>
                      {a.status === 'CONFIRMED' && (
                        <button type="button" onClick={() => cancel(a)} className="inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 text-xs font-semibold text-ardosia hover:bg-white hover:text-red-700">
                          <X size={14} /> Cancelar
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </section>
            )
          })}
        </div>
      )}

      {confirmDialog}
      <Modal open={creating} title="Novo agendamento" onClose={() => setCreating(false)}>
        {creating && (
          <NewAppointment
            date={date}
            services={services.filter((s) => s.active)}
            pros={pros.filter((p) => p.active)}
            onDone={(d) => {
              setCreating(false)
              setDate(d)
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function Stat({ label, value, suffix, dark }: { label: string; value: string; suffix?: string; dark?: boolean }) {
  return (
    <div className={`flex flex-col gap-1.5 rounded-[20px] p-6 ${dark ? 'bg-noite shadow-[0_16px_36px_-20px_rgba(25,86,9,.55)]' : 'card'}`}>
      <span className={`text-sm ${dark ? 'text-salvia-clara' : 'text-ardosia'}`}>{label}</span>
      <span className={`font-display text-[32px] font-bold leading-[38px] ${dark ? 'text-lima' : ''}`}>
        {value} {suffix && <span className="font-sans text-base font-normal text-ardosia">{suffix}</span>}
      </span>
    </div>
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
      setError(err instanceof Error ? err.message : 'Não foi possível agendar.')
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
          Serviço
          <select className="field" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setProId('') }}>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} — {brl(s.priceCents)}</option>)}
          </select>
        </label>
        <label className="field-label">
          Profissional
          <select className="field" value={proId} onChange={(e) => setProId(e.target.value)}>
            <option value="">Qualquer um</option>
            {eligible.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="field-label">
          Data
          <input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="field-label">
          Horário
          <select className="field" value={time} onChange={(e) => setTime(e.target.value)} required>
            <option value="" disabled>{free.length ? 'Escolha um horário' : 'Sem horários livres'}</option>
            {free.map((s) => <option key={s.time} value={s.time}>{s.time}</option>)}
          </select>
        </label>
        <label className="field-label sm:col-span-2">
          Nome do cliente
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="field-label">
          Telefone
          <input className="field" type="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 90000-0000" required />
        </label>
        <label className="field-label">
          E-mail
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
      </div>
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={!ok || busy} className="btn-primary self-end">
        {busy ? 'Agendando…' : 'Agendar'}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}</span>
      </button>
    </form>
  )
}
