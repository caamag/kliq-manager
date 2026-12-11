import { useState, type FormEvent } from 'react'
import { Check, KeyRound, Loader2 } from 'lucide-react'
import { api } from '../../lib/api'
import type { Professional, Service, Shift } from '../../lib/types'
import { EMAIL_RE, weekdayShort, maskPhone, onlyDigits } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { Alert, PasswordInput } from '../ui'

/** Exibição começando na segunda-feira */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

type DayRow = { on: boolean; start: string; end: string }

export default function ProfessionalForm({ pro, services, onSaved }: { pro: Professional | null; services: Service[]; onSaved: () => void }) {
  const [name, setName] = useState(pro?.name ?? '')
  const [phone, setPhone] = useState(pro?.phone ?? '')
  const [email, setEmail] = useState(pro?.email ?? '')
  const [password, setPassword] = useState('')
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
  const { t } = useI18n()

  const toggleService = (id: string) => setServiceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  const setDay = (wd: number, patch: Partial<DayRow>) => setWeek((w) => ({ ...w, [wd]: { ...w[wd], ...patch } }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return setError(t('Informe o nome do profissional.'))
    if (onlyDigits(phone).length < 10) return setError(t('Informe um telefone válido com DDD.'))
    if (!EMAIL_RE.test(email.trim())) return setError(t('Informe um e-mail válido.'))
    // Ao criar, a senha é obrigatória; ao editar, vazio mantém a atual
    if ((!pro || password) && password.length < 8) return setError(t('A senha de acesso precisa ter pelo menos 8 caracteres.'))
    const shifts: Shift[] = WEEK_ORDER.filter((wd) => week[wd].on).map((wd) => ({ weekday: wd, start: week[wd].start, end: week[wd].end }))
    if (shifts.some((s) => s.start >= s.end)) return setError(t('Em cada dia, o início precisa ser antes do fim.'))
    setBusy(true)
    setError('')
    try {
      const json = { name: name.trim(), phone: phone.trim(), email: email.trim(), password, active, serviceIds, shifts }
      await api(pro ? `/professionals/${pro.id}` : '/professionals', { method: pro ? 'PUT' : 'POST', json })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Não foi possível salvar.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label sm:col-span-2">
          {t('Nome')}
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
        </label>
        <label className="field-label">
          {t('Telefone')}
          <input className="field" type="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 90000-0000" required />
        </label>
        <label className="field-label">
          {t('E-mail')}
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" />
        </label>
      </div>

      {/* Acesso do profissional à plataforma: entra com este e-mail e esta senha */}
      <section className="flex flex-col gap-3 rounded-2xl border border-borda bg-nevoa p-4">
        <div className="flex items-start gap-3">
          <span className="tile-icon h-9 w-9 shrink-0 bg-broto text-floresta"><KeyRound size={16} /></span>
          <div className="flex flex-col">
            <span className="text-sm font-semibold">{t('Acesso à plataforma')}</span>
            <span className="text-xs text-ardosia">
              {pro?.hasAccess
                ? t('O profissional entra com o e-mail acima. Preencha só se quiser definir uma senha nova: as sessões abertas dele serão encerradas.')
                : t('O profissional entra com o e-mail acima e esta senha, e vê só a própria agenda.')}
            </span>
          </div>
        </div>
        <label className="field-label">
          {pro?.hasAccess ? t('Nova senha (opcional)') : t('Senha de acesso')}
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required={!pro?.hasAccess}
            minLength={8}
            maxLength={100}
            autoComplete="new-password"
            placeholder={pro?.hasAccess ? t('Deixe em branco para manter') : t('Mínimo de 8 caracteres')}
          />
        </label>
      </section>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium text-ardosia">{t('Serviços que executa')}</legend>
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
          <p className="text-sm text-salvia">{t('Nenhum serviço cadastrado ainda.')}</p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2.5 text-sm font-medium text-ardosia">{t('Escala semanal')}</legend>
        {WEEK_ORDER.map((wd) => {
          const d = week[wd]
          return (
            <div key={wd} className="flex flex-wrap items-center gap-3 rounded-xl border border-borda px-3 py-2">
              <label className="flex w-24 items-center gap-2.5 text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5 accent-floresta" checked={d.on} onChange={(e) => setDay(wd, { on: e.target.checked })} />
                {weekdayShort(wd)}
              </label>
              {d.on ? (
                <div className="flex items-center gap-2 text-sm text-ardosia">
                  <input aria-label={t('Início {day}', { day: weekdayShort(wd) })} type="time" step={1800} className="field min-h-[40px] w-[120px]" value={d.start} onChange={(e) => setDay(wd, { start: e.target.value })} />
                  {t('até')}
                  <input aria-label={t('Fim {day}', { day: weekdayShort(wd) })} type="time" step={1800} className="field min-h-[40px] w-[120px]" value={d.end} onChange={(e) => setDay(wd, { end: e.target.value })} />
                </div>
              ) : (
                <span className="text-sm text-salvia">{t('Folga')}</span>
              )}
            </div>
          )
        })}
      </fieldset>

      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-floresta" checked={active} onChange={(e) => setActive(e.target.checked)} />
        {t('Ativo (aparece para os clientes)')}
      </label>

      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className="btn-primary self-end">
        {busy ? t('Salvando…') : t('Salvar profissional')}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
      </button>
    </form>
  )
}
