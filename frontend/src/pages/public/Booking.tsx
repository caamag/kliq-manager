import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CalendarCheck, Check, Download, Loader2, Phone } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import type { Appointment, PublicInfo, Slot } from '../../lib/types'
import { EMAIL_RE, weekdaysShort, addDays, brl, duration, initials, longDate, maskPhone, monthName, monthRange, onlyDigits, weekdayOf } from '../../lib/format'
import { Alert, Avatar, Spinner } from '../../components/ui'
import NotFound from '../NotFound'
import LanguageSwitcher from '../../components/LanguageSwitcher'
import { useI18n } from '../../lib/i18n'

const ANY = ''

function Step({ n, title, children, hint }: { n: number; title: string; children: ReactNode; hint?: string }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      <legend className="mb-4 flex items-center gap-3 font-display text-xl font-semibold">
        <span className="step-num">{n}</span>
        {title}
      </legend>
      {children}
      {hint && <p className="text-sm text-ardosia">{hint}</p>}
    </fieldset>
  )
}

export default function Booking() {
  const { slug = '' } = useParams()
  const { lang, t, tr } = useI18n()
  const [info, setInfo] = useState<PublicInfo | null>(null)
  const [loadError, setLoadError] = useState<{ notFound: boolean; message: string } | null>(null)

  const [serviceId, setServiceId] = useState('')
  const [proId, setProId] = useState(ANY)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')

  const [slots, setSlots] = useState<Slot[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [slotsKey, setSlotsKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState<Appointment | null>(null)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    api<PublicInfo>(`/public/${encodeURIComponent(slug)}`)
      .then(setInfo)
      .catch((e) => setLoadError({ notFound: e instanceof ApiError && e.status === 404, message: e.message }))
  }, [slug])

  // Título da aba acompanha o idioma
  useEffect(() => {
    if (info) document.title = `${t('Agendar')} · ${info.name}`
  }, [info, lang, t])

  const service = info?.services.find((s) => s.id === serviceId)
  const pros = useMemo(() => (info?.professionals ?? []).filter((p) => !serviceId || p.serviceIds.includes(serviceId)), [info, serviceId])
  const pro = pros.find((p) => p.id === proId)

  // Dias de hoje até o fim do próximo mês: aberto no estabelecimento e com alguém da escala que faz o serviço
  const days = useMemo(() => {
    if (!info) return []
    const last = monthRange(info.today, 1)[1]
    const out: { date: string; closed: boolean }[] = []
    for (let d = info.today; d <= last; d = addDays(d, 1)) {
      const wd = weekdayOf(d)
      const open = info.hours.find((h) => h.weekday === wd)?.isOpen ?? false
      const staffed = (pro ? [pro] : pros).some((p) => p.weekdays.includes(wd))
      out.push({ date: d, closed: !open || !staffed })
    }
    return out
  }, [info, pros, pro])
  const [calOffset, setCalOffset] = useState<0 | 1>(0)
  // Se a data escolhida automaticamente cair no próximo mês, mostra esse mês
  useEffect(() => {
    if (info && date) setCalOffset(date > monthRange(info.today)[1] ? 1 : 0)
  }, [date, info])

  // Mantém a data válida quando muda serviço/profissional
  useEffect(() => {
    if (!days.length) return
    if (!date || days.find((d) => d.date === date)?.closed) {
      setDate(days.find((d) => !d.closed)?.date ?? '')
      setTime('')
    }
  }, [days]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!serviceId || !date) {
      setSlots([])
      return
    }
    let cancelled = false
    setLoadingSlots(true)
    const qs = new URLSearchParams({ serviceId, date, ...(proId ? { professionalId: proId } : {}) })
    api<Slot[]>(`/public/${encodeURIComponent(slug)}/slots?${qs}`)
      .then((s) => !cancelled && setSlots(s))
      .catch(() => !cancelled && setSlots([]))
      .finally(() => !cancelled && setLoadingSlots(false))
    return () => {
      cancelled = true
    }
  }, [slug, serviceId, proId, date, slotsKey])

  const nameOk = name.trim().length >= 2
  const phoneOk = onlyDigits(phone).length >= 10
  const emailOk = EMAIL_RE.test(email.trim())
  const canSubmit = Boolean(serviceId && date && time && nameOk && phoneOk && emailOk) && !submitting

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    setError('')
    try {
      const appt = await api<Appointment>(`/public/${encodeURIComponent(slug)}/appointments`, {
        method: 'POST',
        json: {
          serviceId,
          professionalId: proId || null,
          date,
          time,
          customerName: name.trim(),
          customerPhone: onlyDigits(phone),
          customerEmail: email.trim(),
        },
      })
      setConfirmed(appt)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Não foi possível concluir o agendamento.'))
      if (err instanceof ApiError && err.status === 409) {
        setTime('')
        setSlotsKey((k) => k + 1)
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDownload() {
    if (!confirmed) return
    setDownloading(true)
    try {
      const { downloadReceipt } = await import('../../lib/pdf')
      await downloadReceipt(confirmed, window.location.origin)
    } finally {
      setDownloading(false)
    }
  }

  function reset() {
    setConfirmed(null)
    setTime('')
    setSlotsKey((k) => k + 1)
  }

  if (loadError) {
    return loadError.notFound ? (
      <NotFound message={t('Não encontramos este estabelecimento. Confira o link que você recebeu.')} />
    ) : (
      <main className="bg-kliq flex min-h-svh items-center justify-center p-6">
        <Alert>{loadError.message}</Alert>
      </main>
    )
  }
  if (!info) {
    return (
      <main className="bg-kliq flex min-h-svh items-center justify-center">
        <Spinner />
      </main>
    )
  }

  const openDays = info.hours.filter((h) => h.isOpen)
  const subtitle = [info.address, openDays.length ? t('{n} dias por semana', { n: openDays.length }) : null].filter(Boolean).join(' · ')

  return (
    <div className="bg-kliq flex min-h-svh flex-col">
      <header className="enter-down border-b border-borda bg-white/60 backdrop-blur">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div className="flex items-center gap-3.5">
            <Avatar name={info.name} size={48} />
            <div className="flex flex-col">
              <span className="font-display text-lg font-semibold leading-6">{info.name}</span>
              {subtitle && <span className="text-sm text-ardosia">{subtitle}</span>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {info.phone && (
              <a href={`tel:+55${onlyDigits(info.phone)}`} className="btn-secondary">
                <Phone size={16} className="text-floresta" /> {info.phone}
              </a>
            )}
            <LanguageSwitcher tone="light" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-24 pt-12 sm:px-6 sm:pt-14">
        {confirmed ? (
          <section className="animate-fade-up mx-auto flex max-w-xl flex-col items-center gap-4 rounded-[28px] border border-borda bg-white p-6 text-center shadow-lift sm:p-10">
            <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-lima shadow-[0_0_0_8px_rgba(178,227,42,.2)]">
              <Check size={34} strokeWidth={3} />
            </span>
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-floresta">{t('Clique! Tudo encaixado')}</span>
            <h1 className="text-3xl font-bold tracking-[-0.025em] sm:text-4xl">{t('Horário reservado')}</h1>
            <p className="text-ardosia">{t('Tudo certo, {name}. Te esperamos no dia e horário abaixo.', { name: confirmed.customerName.split(' ')[0] })}</p>

            <dl className="mt-4 grid w-full gap-5 rounded-2xl bg-broto p-6 text-left sm:grid-cols-2">
              {[
                [t('Serviço'), confirmed.service.name],
                [t('Profissional'), confirmed.professional.name],
                [t('Data'), longDate(confirmed.date)],
                [t('Horário'), `${confirmed.start} – ${confirmed.end}`],
                [t('Valor'), `${brl(confirmed.priceCents)} · ${t('no local')}`],
                [t('Código'), confirmed.code],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-ardosia">{k}</dt>
                  <dd className="mt-1 font-semibold">{v}</dd>
                </div>
              ))}
              {confirmed.establishment.address && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-ardosia">{t('Local')}</dt>
                  <dd className="mt-1 font-semibold">{confirmed.establishment.address}</dd>
                </div>
              )}
            </dl>

            <div role="note" className="mt-4 flex w-full gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-left text-sm text-amber-900">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
              <p>
                <strong className="font-semibold">{t('Importante: baixe o comprovante em PDF.')}</strong>{' '}
                {t('Ele traz o código do agendamento e o link para cancelar, se precisar. Sem ele, só o estabelecimento consegue cancelar.')}
              </p>
            </div>

            <button type="button" onClick={handleDownload} disabled={downloading} className="btn-primary w-full justify-between">
              {downloading ? t('Gerando PDF…') : t('Baixar comprovante em PDF')}
              <span className="btn-dot">{downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}</span>
            </button>
            <button type="button" onClick={reset} className="btn-secondary w-full">
              {t('Fazer outro agendamento')}
            </button>
          </section>
        ) : (
          <>
            <div className="stagger flex max-w-2xl flex-col items-start gap-4">
              <span className="eyebrow">{t('Agendamento online')}</span>
              <h1 className="text-4xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-5xl">
                {tr('Reserve o seu {horario}', { horario: <span className="text-floresta">{t('horário')}</span> })}
              </h1>
              <p className="text-lg text-ardosia">{t('Escolha o serviço, o profissional, o dia e o horário. Leva menos de um minuto.')}</p>
            </div>

            {info.services.length === 0 ? (
              <div className="mt-12">
                <Alert>{t('Este estabelecimento ainda não liberou serviços para agendamento online.')}</Alert>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-12 flex flex-wrap items-start gap-8">
                <div className="stagger flex min-w-0 flex-[999_1_560px] flex-col gap-11" style={{ ["--stagger-base" as string]: ".25s" }}>
                  <Step n={1} title={t('Serviço')}>
                    <div className="stagger grid gap-3 sm:grid-cols-2" style={{ ["--stagger-base" as string]: ".35s" }}>
                      {info.services.map((s) => {
                        const on = s.id === serviceId
                        return (
                          <button
                            key={s.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => {
                              setServiceId(s.id)
                              setTime('')
                              if (proId && !info.professionals.find((p) => p.id === proId)?.serviceIds.includes(s.id)) setProId(ANY)
                            }}
                            className={`flex flex-col gap-1.5 rounded-2xl border-[1.5px] px-5 py-4 text-left shadow-[0_10px_28px_-18px_rgba(25,86,9,.35)] transition ${on ? 'chip-on' : 'chip-off'}`}
                          >
                            <span className="flex justify-between gap-3 font-semibold">
                              {s.name}
                              <span className="font-display text-floresta">{brl(s.priceCents)}</span>
                            </span>
                            <span className="text-sm text-ardosia">{s.description || duration(s.durationMin)}</span>
                            {s.description && <span className="text-xs text-salvia">{duration(s.durationMin)}</span>}
                          </button>
                        )
                      })}
                    </div>
                  </Step>

                  <Step n={2} title={t('Profissional')} hint={t('Em "Qualquer um", o sistema escolhe um profissional livre no horário.')}>
                    <div className="flex flex-wrap gap-2.5">
                      {[{ id: ANY, name: t('Qualquer um') }, ...pros].map((p) => {
                        const on = p.id === proId
                        return (
                          <button
                            key={p.id || 'any'}
                            type="button"
                            aria-pressed={on}
                            onClick={() => {
                              setProId(p.id)
                              setTime('')
                            }}
                            className={`inline-flex min-h-[48px] items-center gap-2.5 rounded-full border-[1.5px] py-1.5 pl-1.5 pr-5 text-[15px] font-medium transition ${on ? 'chip-on' : 'chip-off'}`}
                          >
                            {p.id ? (
                              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-broto font-display text-[13px] font-semibold text-floresta">
                                {initials(p.name)}
                              </span>
                            ) : (
                              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-lima font-display text-[13px] font-semibold">?</span>
                            )}
                            {p.name}
                          </button>
                        )
                      })}
                    </div>
                  </Step>

                  <Step n={3} title={t('Data')}>
                    <DateCalendar
                      today={info.today}
                      offset={calOffset}
                      onOffset={setCalOffset}
                      days={days}
                      selected={date}
                      onPick={(d) => {
                        setDate(d)
                        setTime('')
                      }}
                    />
                  </Step>

                  <Step n={4} title={t('Horário')} hint={slots.some((s) => !s.available) ? t('Horários riscados já estão reservados ou fora da escala.') : undefined}>
                    {!serviceId ? (
                      <p className="text-sm text-ardosia">{t('Escolha um serviço para ver os horários.')}</p>
                    ) : loadingSlots ? (
                      <Spinner label={t('Carregando horários…')} />
                    ) : !slots.some((s) => s.available) ? (
                      <p className="text-sm text-ardosia">{t('Nenhum horário livre neste dia. Escolha outra data ou profissional.')}</p>
                    ) : (
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">
                        {slots.map((s) => {
                          const on = s.time === time
                          return (
                            <button
                              key={s.time}
                              type="button"
                              disabled={!s.available}
                              aria-pressed={on}
                              onClick={() => setTime(s.time)}
                              className={`min-h-[44px] rounded-xl border-[1.5px] text-[15px] font-semibold transition ${
                                on
                                  ? 'border-floresta bg-floresta text-white'
                                  : s.available
                                    ? 'border-borda bg-white hover:border-folha'
                                    : 'cursor-not-allowed border-transparent bg-ardosia/[.07] text-salvia-clara line-through'
                              }`}
                            >
                              {s.time}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </Step>

                  <Step n={5} title={t('Seus dados')}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="field-label">
                        {t('Nome completo')}
                        <input className="field" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Seu nome completo')} required />
                      </label>
                      <label className="field-label">
                        {t('Telefone / WhatsApp')}
                        <input className="field" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 90000-0000" required />
                      </label>
                      <label className="field-label sm:col-span-2">
                        {t('E-mail')}
                        <input
                          className="field aria-[invalid=true]:border-red-400"
                          type="email"
                          autoComplete="email"
                          maxLength={120}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={t('voce@email.com')}
                          aria-invalid={email.length > 0 && !emailOk}
                          required
                        />
                      </label>
                    </div>
                  </Step>
                </div>

                <aside className="enter-right flex flex-[1_1_320px] flex-col gap-5 rounded-[20px] border border-borda bg-white p-7 shadow-lift lg:sticky lg:top-6">
                  <h2 className="flex items-center gap-2.5 text-xl font-semibold">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-noite">
                      <CalendarCheck size={18} className="text-lima" />
                    </span>
                    {t('Resumo')}
                  </h2>
                  <dl className="flex flex-col gap-3.5 text-[15px]">
                    {[
                      [t('Serviço'), service?.name ?? '—'],
                      [t('Profissional'), pro?.name ?? t('Qualquer um')],
                      [t('Data'), date ? longDate(date) : '—'],
                      [t('Horário'), time || '—'],
                      [t('Duração'), service ? duration(service.durationMin) : '—'],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4">
                        <dt className="text-ardosia">{k}</dt>
                        <dd className="text-right font-semibold">{v}</dd>
                      </div>
                    ))}
                    <div className="flex items-baseline justify-between gap-4 border-t border-borda pt-4">
                      <dt className="text-ardosia">{t('Valor')}</dt>
                      <dd className="font-display text-[26px] font-bold text-floresta">{service ? brl(service.priceCents) : '—'}</dd>
                    </div>
                  </dl>
                  <p className="-mt-2 text-right text-xs text-ardosia">{t('Pagamento no local.')}</p>

                  {error && <Alert>{error}</Alert>}

                  <button type="submit" disabled={!canSubmit} className="btn-primary w-full justify-between">
                    {submitting ? t('Reservando…') : t('Confirmar agendamento')}
                    <span className="btn-dot">{submitting ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}</span>
                  </button>
                  <p className="text-center text-xs text-ardosia">
                    {!serviceId
                      ? t('Escolha um serviço')
                      : !time
                        ? t('Escolha um horário')
                        : !nameOk
                          ? t('Informe seu nome completo')
                          : !phoneOk
                            ? t('Informe um telefone válido')
                            : !emailOk
                              ? t('Informe um e-mail válido')
                              : t('Você recebe um PDF com todos os dados.')}
                  </p>
                </aside>
              </form>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-borda">
        <div className="mx-auto flex max-w-[1120px] items-center justify-center gap-2.5 px-4 py-6 text-xs text-ardosia">
          <img src="/logos/kliq-icone-app.svg" alt="" className="h-[22px] w-[22px]" />
          {t('Agendamento por kliq manager')}
        </div>
      </footer>
    </div>
  )
}

/** Calendário do mês (este ou o próximo) para o cliente escolher o dia */
function DateCalendar({ today, offset, onOffset, days, selected, onPick }: {
  today: string
  offset: 0 | 1
  onOffset: (o: 0 | 1) => void
  days: { date: string; closed: boolean }[]
  selected: string
  onPick: (date: string) => void
}) {
  const { t } = useI18n()
  const [first, last] = monthRange(today, offset)
  const closed = new Map(days.map((d) => [d.date, d.closed]))
  const count = Number(last.slice(8, 10))
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-display text-lg font-semibold" aria-live="polite">{monthName(first)}</span>
        <div role="group" aria-label={t('Mês do calendário')} className="flex gap-1 rounded-full bg-nevoa p-1">
          {([0, 1] as const).map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={offset === o}
              onClick={() => onOffset(o)}
              className={`min-h-[36px] rounded-full px-4 text-[13px] font-semibold transition ${offset === o ? 'bg-white text-noite shadow-card' : 'text-ardosia hover:text-noite'}`}
            >
              {o === 0 ? t('Este mês') : t('Próximo mês')}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {weekdaysShort().map((d) => (
          <span key={d} className="pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ardosia">{d}</span>
        ))}
        {Array.from({ length: weekdayOf(first) }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const date = addDays(first, i)
          // Dias passados não estão na lista; dias fechados ou sem escala ficam indisponíveis
          const off = closed.get(date) ?? true
          const on = date === selected
          return (
            <button
              key={date}
              type="button"
              disabled={off}
              aria-pressed={on}
              aria-label={`${longDate(date)}${off ? ` (${t('indisponível')})` : ''}`}
              onClick={() => onPick(date)}
              className={`flex aspect-square min-h-[40px] items-center justify-center rounded-xl text-[15px] font-semibold transition ${
                on
                  ? 'bg-floresta text-white'
                  : off
                    ? 'cursor-not-allowed text-salvia-clara line-through decoration-1'
                    : 'border-[1.5px] border-borda bg-white text-noite hover:border-folha'
              } ${date === today && !on ? 'ring-2 ring-inset ring-folha' : ''}`}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-ardosia">{t('Dias riscados estão fechados ou sem profissional disponível.')}</p>
    </div>
  )
}
