import { useState, type FormEvent } from 'react'
import { Check, KeyRound, Loader2, Scissors, UserRound } from 'lucide-react'
import { api, tokenStore } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { Me } from '../../lib/types'
import { EMAIL_RE, weekdayName, brl, duration, maskPhone, onlyDigits } from '../../lib/format'
import { Alert, Avatar, PageHeader, PasswordInput } from '../../components/ui'
import { WEEK_ORDER } from '../../components/forms/ProfessionalForm'
import { useI18n } from '../../lib/i18n'

type ProMe = Extract<Me, { role: 'professional' }>
type Msg = { tone: 'error' | 'success'; text: string } | null

/** Perfil do profissional logado: dados de contato, serviços que executa e senha */
export default function Profile() {
  const { me, setMe } = useAuth()
  const { professional: pro, services } = me as ProMe
  const [name, setName] = useState(pro.name)
  const [email, setEmail] = useState(pro.email ?? '')
  const [phone, setPhone] = useState(pro.phone ?? '')
  const [serviceIds, setServiceIds] = useState<string[]>(pro.serviceIds)
  const [msg, setMsg] = useState<Msg>(null)
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()

  const toggle = (id: string) => setServiceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) return setMsg({ tone: 'error', text: t('Informe o seu nome.') })
    if (!EMAIL_RE.test(email.trim())) return setMsg({ tone: 'error', text: t('Informe um e-mail válido.') })
    if (onlyDigits(phone).length < 10) return setMsg({ tone: 'error', text: t('Informe um telefone válido com DDD.') })
    setBusy(true)
    setMsg(null)
    try {
      const updated = await api<Me>('/me', { method: 'PUT', json: { name: name.trim(), email: email.trim(), phone: phone.trim(), serviceIds } })
      setMe(updated)
      setMsg({ tone: 'success', text: t('Perfil salvo.') })
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : t('Não foi possível salvar.') })
    } finally {
      setBusy(false)
    }
  }

  const saveButton = (
    <button type="submit" form="profile-form" disabled={busy} className="btn-primary">
      {busy ? t('Salvando…') : t('Salvar perfil')}
      <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
    </button>
  )

  return (
    <div className="flex flex-col gap-7">
      <PageHeader eyebrow={t('Meu perfil')} title={pro.name} description={t('Seus dados de contato e os serviços que você executa. A escala é definida pelo administrador.')} actions={saveButton} />

      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <form id="profile-form" onSubmit={submit} noValidate className="stagger flex min-w-0 flex-col gap-5">
          <section className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <h2 className="flex items-center gap-2 text-lg font-semibold sm:col-span-2"><UserRound size={18} className="text-floresta" /> {t('Dados pessoais')}</h2>
            <label className="field-label sm:col-span-2">
              {t('Nome')}
              <input className="field" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
            </label>
            <label className="field-label">
              {t('E-mail (usado para entrar)')}
              <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={120} />
            </label>
            <label className="field-label">
              {t('Telefone')}
              <input className="field" type="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} required placeholder="(11) 90000-0000" />
            </label>
          </section>

          <section className="card flex flex-col gap-4 p-5 sm:p-7">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><Scissors size={18} className="text-floresta" /> {t('Serviços que executo')}</h2>
            {services.length ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label={t('Serviços que executo')}>
                {services.map((s) => {
                  const on = serviceIds.includes(s.id)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(s.id)}
                      className={`flex min-h-[44px] flex-col items-start rounded-2xl border-[1.5px] px-4 py-2 text-left transition ${on ? 'chip-on' : 'chip-off'}`}
                    >
                      <span className="text-sm font-semibold">{s.name}</span>
                      <span className="text-xs opacity-80">{duration(s.durationMin)} · {brl(s.priceCents)}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="text-sm text-ardosia">{t('O estabelecimento ainda não tem serviços ativos.')}</p>
            )}
            <p className="text-xs text-salvia">{t('Os clientes só conseguem agendar com você os serviços marcados aqui.')}</p>
          </section>
          {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
          <div className="sm:hidden">{saveButton}</div>
        </form>

        <aside className="enter-right flex min-w-0 flex-col gap-5">
          <section className="flex flex-col gap-4 rounded-[20px] bg-noite p-6 text-white shadow-[0_24px_48px_-24px_rgba(25,86,9,.55)]">
            <div className="flex items-center gap-3">
              <Avatar name={pro.name} size={48} dark />
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-display text-lg font-semibold">{pro.name}</span>
                <span className="text-sm text-salvia-clara">{pro.active ? t('Recebendo agendamentos') : t('Fora da agenda online')}</span>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 border-t border-borda-escura pt-4">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-lima">{t('Minha escala')}</span>
              <ul className="flex flex-col gap-1 text-sm">
                {WEEK_ORDER.map((wd) => {
                  const s = pro.shifts.find((x) => x.weekday === wd)
                  return (
                    <li key={wd} className="flex justify-between gap-3">
                      <span className="text-salvia-clara">{weekdayName(wd)}</span>
                      <span className={s ? 'font-semibold' : 'text-salvia-clara'}>{s ? `${s.start} – ${s.end}` : t('Folga')}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>
          <PasswordCard />
        </aside>
      </div>
    </div>
  )
}

function PasswordCard() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState<Msg>(null)
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (next.length < 8) return setMsg({ tone: 'error', text: t('A nova senha precisa ter pelo menos 8 caracteres.') })
    setBusy(true)
    setMsg(null)
    try {
      const { token } = await api<{ token: string }>('/me/password', { method: 'POST', json: { currentPassword: current, newPassword: next } })
      // As outras sessões caem; esta continua com o token novo
      tokenStore.set(token)
      setCurrent('')
      setNext('')
      setMsg({ tone: 'success', text: t('Senha alterada. Outros aparelhos conectados precisarão entrar de novo.') })
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : t('Não foi possível alterar a senha.') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card flex flex-col gap-4 p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><KeyRound size={18} className="text-floresta" /> {t('Trocar senha')}</h2>
      <label className="field-label">
        {t('Senha atual')}
        <PasswordInput value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
      </label>
      <label className="field-label">
        {t('Nova senha')}
        <PasswordInput value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} maxLength={100} autoComplete="new-password" />
      </label>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <button type="submit" disabled={busy} className="btn-secondary self-start">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />} {busy ? t('Alterando…') : t('Alterar senha')}
      </button>
    </form>
  )
}
