import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import type { Professional, Service, Shift } from '../../lib/types'
import { EMAIL_RE, WEEKDAYS_SHORT, maskPhone, onlyDigits } from '../../lib/format'
import { Alert, Avatar, Modal, PageHeader, Spinner } from '../../components/ui'

const MAX = 5
// Exibição começando na segunda-feira
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export default function Professionals() {
  const [list, setList] = useState<Professional[] | null>(null)
  const [services, setServices] = useState<Service[]>([])
  const [editing, setEditing] = useState<Professional | 'new' | null>(null)
  const [error, setError] = useState('')

  const load = () =>
    Promise.all([api<Professional[]>('/professionals'), api<Service[]>('/services')])
      .then(([p, s]) => {
        setList(p)
        setServices(s)
      })
      .catch((e) => setError(e.message))

  useEffect(() => {
    load()
  }, [])

  async function remove(p: Professional) {
    if (!confirm(`Remover ${p.name}? Os agendamentos deste profissional também serão apagados.`)) return
    await api(`/professionals/${p.id}`, { method: 'DELETE' })
    load()
  }

  const count = list?.length ?? 0
  const serviceName = (id: string) => services.find((s) => s.id === id)?.name ?? '—'

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={`Equipe · ${count} de ${MAX}`}
        title="Profissionais"
        description="Cadastre até 5 profissionais com os serviços que executam e a escala semanal."
        actions={
          <button type="button" className="btn-primary" disabled={count >= MAX} onClick={() => setEditing('new')}>
            Adicionar profissional <span className="btn-dot"><Plus size={16} /></span>
          </button>
        }
      />
      {error && <Alert>{error}</Alert>}
      {!list ? (
        <Spinner />
      ) : (
        <div className="stagger flex flex-col gap-4">
          {!services.length && (
            <Alert tone="success">
              Dica: cadastre os <Link to="/admin/servicos">serviços</Link> primeiro para poder vinculá-los aos profissionais.
            </Alert>
          )}
          {list.map((p) => (
            <article key={p.id} className={`card flex flex-wrap items-start gap-6 p-6 ${p.active ? '' : 'opacity-60'}`}>
              <div className="flex min-w-0 flex-[1_1_240px] items-start gap-3.5">
                <Avatar name={p.name} size={52} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <h2 className="text-xl font-semibold">{p.name}{!p.active && <span className="ml-2 text-sm font-normal text-ardosia">(inativo)</span>}</h2>
                  {p.phone && <span className="inline-flex items-center gap-1.5 text-sm text-ardosia"><Phone size={13} /> {p.phone}</span>}
                  {p.email && <span className="inline-flex items-center gap-1.5 truncate text-sm text-ardosia"><Mail size={13} /> {p.email}</span>}
                </div>
              </div>
              <div className="flex flex-[1_1_200px] flex-col gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ardosia">Serviços</span>
                <div className="flex flex-wrap gap-1.5">
                  {p.serviceIds.length ? (
                    p.serviceIds.map((id) => (
                      <span key={id} className="rounded-full border border-broto-borda bg-broto px-3 py-1 text-[13px] font-medium text-floresta">{serviceName(id)}</span>
                    ))
                  ) : (
                    <span className="text-sm text-salvia">Nenhum serviço</span>
                  )}
                </div>
              </div>
              <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ardosia">Escala semanal</span>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEK_ORDER.map((wd) => {
                    const s = p.shifts.find((x) => x.weekday === wd)
                    return (
                      <div key={wd} className={`flex flex-col items-center gap-0.5 rounded-[10px] border px-1 py-2 ${s ? 'border-broto-borda bg-broto' : 'border-transparent'}`}>
                        <span className={`text-xs font-semibold ${s ? 'text-floresta' : 'text-salvia-clara'}`}>{WEEKDAYS_SHORT[wd]}</span>
                        <span className={`text-center text-[11px] leading-[15px] ${s ? 'text-noite' : 'text-salvia-clara'}`}>
                          {s ? `${s.start.replace(':00', 'h')}–${s.end.replace(':00', 'h')}` : 'Folga'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-icon" aria-label={`Editar ${p.name}`} onClick={() => setEditing(p)}><Pencil size={16} /></button>
                <button type="button" className="btn-icon hover:border-red-300 hover:text-red-700" aria-label={`Remover ${p.name}`} onClick={() => remove(p)}><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
          {count < MAX && (
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: MAX - count }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setEditing('new')}
                  className="flex min-h-[96px] items-center justify-center gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-[#B9CBB3] bg-white/50 font-medium text-ardosia transition hover:border-floresta hover:text-floresta"
                >
                  <Plus size={18} className="text-floresta" /> Vaga {count + i + 1} de {MAX}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={editing !== null} title={editing === 'new' ? 'Novo profissional' : 'Editar profissional'} onClose={() => setEditing(null)}>
        {editing && (
          <ProfessionalForm
            pro={editing === 'new' ? null : editing}
            services={services}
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

type DayRow = { on: boolean; start: string; end: string }

function ProfessionalForm({ pro, services, onSaved }: { pro: Professional | null; services: Service[]; onSaved: () => void }) {
  const [name, setName] = useState(pro?.name ?? '')
  const [phone, setPhone] = useState(pro?.phone ?? '')
  const [email, setEmail] = useState(pro?.email ?? '')
  const [active, setActive] = useState(pro?.active ?? true)
  const [serviceIds, setServiceIds] = useState<string[]>(pro?.serviceIds ?? [])
  const [week, setWeek] = useState<Record<number, DayRow>>(() => {
    const init: Record<number, DayRow> = {}
    for (const wd of WEEK_ORDER) {
      const s = pro?.shifts.find((x) => x.weekday === wd)
      init[wd] = s ? { on: true, start: s.start, end: s.end } : { on: !pro && wd >= 1 && wd <= 5, start: '09:00', end: '18:00' }
    }
    return init
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const toggleService = (id: string) => setServiceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  const setDay = (wd: number, patch: Partial<DayRow>) => setWeek((w) => ({ ...w, [wd]: { ...w[wd], ...patch } }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (email && !EMAIL_RE.test(email.trim())) return setError('Informe um e-mail válido.')
    if (phone && onlyDigits(phone).length < 10) return setError('Informe um telefone válido com DDD.')
    const shifts: Shift[] = WEEK_ORDER.filter((wd) => week[wd].on).map((wd) => ({ weekday: wd, start: week[wd].start, end: week[wd].end }))
    if (shifts.some((s) => s.start >= s.end)) return setError('Em cada dia, o início precisa ser antes do fim.')
    setBusy(true)
    setError('')
    try {
      const json = { name: name.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined, active, serviceIds, shifts }
      await api(pro ? `/professionals/${pro.id}` : '/professionals', { method: pro ? 'PUT' : 'POST', json })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label sm:col-span-2">
          Nome
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
        </label>
        <label className="field-label">
          Telefone
          <input className="field" type="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 90000-0000" />
        </label>
        <label className="field-label">
          E-mail
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      </div>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium text-ardosia">Serviços que executa</legend>
        {services.length ? (
          <div className="flex flex-wrap gap-2">
            {services.map((s) => {
              const on = serviceIds.includes(s.id)
              return (
                <button key={s.id} type="button" aria-pressed={on} onClick={() => toggleService(s.id)} className={`min-h-[40px] rounded-full border-[1.5px] px-4 text-sm font-medium transition ${on ? 'chip-on text-floresta' : 'chip-off'}`}>
                  {s.name}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-salvia">Nenhum serviço cadastrado ainda.</p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2.5 text-sm font-medium text-ardosia">Escala semanal</legend>
        {WEEK_ORDER.map((wd) => {
          const d = week[wd]
          return (
            <div key={wd} className="flex flex-wrap items-center gap-3 rounded-xl border border-borda px-3 py-2">
              <label className="flex w-24 items-center gap-2.5 text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5 accent-floresta" checked={d.on} onChange={(e) => setDay(wd, { on: e.target.checked })} />
                {WEEKDAYS_SHORT[wd]}
              </label>
              {d.on ? (
                <div className="flex items-center gap-2 text-sm text-ardosia">
                  <input aria-label={`Início ${WEEKDAYS_SHORT[wd]}`} type="time" step={1800} className="field min-h-[40px] w-[120px]" value={d.start} onChange={(e) => setDay(wd, { start: e.target.value })} />
                  até
                  <input aria-label={`Fim ${WEEKDAYS_SHORT[wd]}`} type="time" step={1800} className="field min-h-[40px] w-[120px]" value={d.end} onChange={(e) => setDay(wd, { end: e.target.value })} />
                </div>
              ) : (
                <span className="text-sm text-salvia">Folga</span>
              )}
            </div>
          )
        })}
      </fieldset>

      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-floresta" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Ativo (aparece para os clientes)
      </label>

      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className="btn-primary self-end">
        {busy ? 'Salvando…' : 'Salvar profissional'}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}</span>
      </button>
    </form>
  )
}
