import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BadgeCheck, BarChart3, CalendarDays, Check, CheckCircle2, Copy, CreditCard, ExternalLink, FlaskConical, Info, Loader2, Lock,
  QrCode, RefreshCw, Sparkles, UserPlus, Users, X,
} from 'lucide-react'
import { Elements, ExpressCheckoutElement, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import type { StripeElementLocale, StripeExpressCheckoutElementConfirmEvent } from '@stripe/stripe-js'
import {
  checkout, setAutoRenew, syncPayment, useBillingStatus,
  type BillingStatus, type CheckoutResult, type PixCharge,
} from '../../lib/billing'
import { getStripe, stripeConfigured, stripeTestMode } from '../../lib/stripe'
import {
  annualSavingsCents, chargeCents, EXTRA_PROFESSIONAL_CENTS, FEATURE_LABELS, getPlan, INCLUDED_PROFESSIONALS, PLANS,
  type BillingPeriod, type PaymentMethod, type Plan,
} from '../../lib/plans'
import { brl, brlAmount } from '../../lib/format'
import { locale, t, tr, useI18n, type Lang } from '../../lib/i18n'
import { ApiError } from '../../lib/api'
import { Alert } from '../../components/ui'

export type Step = 'plan' | 'payment' | 'done'

/**
 * Assinatura: escolha do plano e do pagamento (Pix, cartão, Apple Pay ou Google Pay), com a Stripe.
 * O valor é calculado no backend; aqui só se escolhe plano, período e forma de pagamento.
 */
export default function Subscription() {
  const [step, setStep] = useState<Step>('plan')
  const [period, setPeriod] = useState<BillingPeriod>('annual')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('pix')
  const billing = useBillingStatus()
  useI18n()
  // Pagamentos precisam da chave publicável no navegador e da secreta no servidor
  const payable = stripeConfigured && billing?.enabled !== false

  // Chaves: em navegadores novos o scrollTo devolve uma Promise, que o React trataria como limpeza
  useEffect(() => { window.scrollTo({ top: 0 }) }, [step])

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="eyebrow">{t('Assinatura')}</span>
        <h1 className="text-3xl font-bold leading-tight tracking-[-0.025em] sm:text-4xl">
          {step === 'plan' ? t('Escolha o seu plano') : step === 'payment' ? t('Forma de pagamento') : t('Tudo certo!')}
        </h1>
        <p className="max-w-xl text-ardosia">
          {step === 'plan'
            ? t('Comece com o essencial ou leve o Kliq completo. Você pode mudar de plano quando quiser.')
            : step === 'payment'
              ? t('Pague com Apple Pay, Google Pay, Pix à vista ou cartão de crédito.')
              : t('Sua assinatura está ativa.')}
        </p>
        <Steps step={step} />
      </div>

      {!payable ? (
        <p className="mx-auto flex max-w-2xl items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t('Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.')}
        </p>
      ) : stripeTestMode && step !== 'done' && (
        <p className="mx-auto flex max-w-2xl items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <FlaskConical size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {/* span: o <b> no meio não pode virar item do flex */}
          <span>{tr('Modo de teste: nenhuma cobrança real é feita. Use o cartão <b>4242 4242 4242 4242</b>, qualquer validade futura e qualquer CVC.')}</span>
        </p>
      )}

      {step === 'plan' && billing && <CurrentPlan billing={billing} />}
      {step === 'plan' && billing && <TeamSeatsCard billing={billing} />}

      {step === 'plan' && (
        <PlanPicker
          period={period}
          onPeriod={setPeriod}
          onChoose={(p) => { setPlan(p); setStep('payment') }}
        />
      )}
      {step === 'payment' && plan && (
        <Payment plan={plan} period={period} method={method} payable={payable} onMethod={setMethod} onBack={() => setStep('plan')} onDone={() => setStep('done')} />
      )}
      {step === 'done' && plan && <Done plan={plan} period={period} method={method} />}
    </div>
  )
}

export function Steps({ step, first = 'Plano' }: { step: Step; first?: string }) {
  const items: { id: Step; label: string }[] = [
    { id: 'plan', label: first },
    { id: 'payment', label: 'Pagamento' },
    { id: 'done', label: 'Confirmação' },
  ]
  const current = items.findIndex((s) => s.id === step)
  return (
    <ol className="mt-2 flex max-w-full items-center gap-1.5 text-xs sm:gap-2 sm:text-sm" aria-label={t('Etapas')}>
      {items.map((s, i) => (
        <li key={s.id} className="flex items-center gap-1.5 sm:gap-2" aria-current={i === current ? 'step' : undefined}>
          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
            i < current ? 'bg-floresta text-white' : i === current ? 'bg-noite text-lima' : 'bg-broto text-ardosia'
          }`}>
            {i < current ? <Check size={14} /> : i + 1}
          </span>
          <span className={i === current ? 'font-semibold' : 'text-ardosia'}>{t(s.label)}</span>
          {i < items.length - 1 && <span className="mx-0.5 h-px w-4 bg-borda-forte sm:mx-1 sm:w-10" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  )
}

/* ---------- 1. Plano ---------- */

function PlanPicker({ period, onPeriod, onChoose }: { period: BillingPeriod; onPeriod: (p: BillingPeriod) => void; onChoose: (p: Plan) => void }) {
  return (
    <div className="flex flex-col items-center gap-8">
      <div role="radiogroup" aria-label={t('Período de cobrança')} className="inline-flex rounded-full border border-borda bg-white p-1 shadow-card">
        {(['monthly', 'annual'] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={period === p}
            onClick={() => onPeriod(p)}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-sm font-semibold transition ${
              period === p ? 'bg-noite text-white' : 'text-ardosia hover:text-noite'
            }`}
          >
            {p === 'monthly' ? t('Mensal') : t('Anual')}
            {p === 'annual' && <span className={`rounded-full px-2 py-0.5 text-[11px] ${period === p ? 'bg-lima text-noite' : 'bg-broto text-floresta'}`}>{t('economize até 12%')}</span>}
          </button>
        ))}
      </div>

      <div className="grid w-full max-w-[860px] items-center gap-6 md:grid-cols-2">
        {PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} period={period} onChoose={() => onChoose(plan)} />)}
      </div>

      <p className="flex max-w-2xl items-start gap-2 text-sm text-ardosia">
        <Users size={16} className="mt-0.5 shrink-0 text-floresta" aria-hidden="true" />
        {t('Os dois planos incluem até {n} profissionais. Cada profissional a mais custa {price} por mês.', { n: INCLUDED_PROFESSIONALS, price: brl(EXTRA_PROFESSIONAL_CENTS) })}
      </p>
    </div>
  )
}

function PlanCard({ plan, period, onChoose }: { plan: Plan; period: BillingPeriod; onChoose: () => void }) {
  const dark = !!plan.popular
  const monthly = period === 'monthly' ? plan.monthlyCents : plan.annualMonthlyCents
  const Icon = plan.id === 'pro' ? BarChart3 : CalendarDays

  return (
    <article
      aria-label={t('Plano {name}', { name: plan.name })}
      className={`relative flex flex-col overflow-hidden rounded-[24px] border ${
        dark
          ? 'border-noite bg-noite text-white shadow-[0_40px_80px_-32px_rgba(25,86,9,.7)] md:-my-4 md:py-4'
          : 'border-borda bg-white shadow-card'
      }`}
    >
      {dark && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 rounded-b-xl bg-lima px-4 py-1 text-xs font-semibold text-noite">{t('Mais popular')}</span>
      )}

      <div className="flex flex-col items-center gap-4 px-6 pb-6 pt-9 text-center">
        <h2 className="text-lg font-semibold">{plan.name}</h2>
        {/* Ilustração: bolhas da marca em volta do ícone do plano */}
        <div className="relative flex h-28 w-40 items-center justify-center" aria-hidden="true">
          <div className={`absolute h-28 w-28 rounded-full ${dark ? 'bg-floresta/60' : 'bg-[#E6F2D3]'}`} />
          <div className={`absolute h-[4.5rem] w-[4.5rem] rounded-full ${dark ? 'bg-musgo' : 'bg-white'}`} />
          <div className={`absolute right-3 top-2 h-4 w-4 rounded-full ${dark ? 'bg-lima/80' : 'bg-lima/70'}`} />
          <div className={`absolute bottom-3 left-4 h-2.5 w-2.5 rounded-full ${dark ? 'bg-white/30' : 'bg-folha/50'}`} />
          <Icon size={34} className={`relative ${dark ? 'text-lima' : 'text-floresta'}`} />
          {plan.id === 'pro' && <Sparkles size={16} className="absolute right-8 top-6 text-lima" />}
        </div>
        <p className={`max-w-[260px] text-sm ${dark ? 'text-salvia-clara' : 'text-ardosia'}`}>{t(plan.tagline)}</p>
        <div className="flex flex-col items-center">
          <span className={`text-xs ${dark ? 'text-salvia-clara' : 'text-ardosia'}`}>{period === 'annual' ? t('Por mês, no plano anual') : t('Por mês')}</span>
          <span className="font-display text-[40px] font-bold leading-tight tracking-[-0.03em]">
            <span className="mr-1 align-top text-lg font-semibold">R$</span>{brlAmount(monthly)}
          </span>
          <span className={`min-h-[20px] text-xs ${dark ? 'text-lima' : 'text-floresta'}`}>
            {period === 'annual'
              ? t('{total} por ano · economize {savings}', { total: brl(chargeCents(plan, 'annual')), savings: brl(annualSavingsCents(plan)) })
              : t('ou {price}/mês no anual', { price: brl(plan.annualMonthlyCents) })}
          </span>
        </div>
      </div>

      {/* Faixa com os limites, como uma tabela de detalhes */}
      <dl className={`grid gap-2 px-6 py-4 text-sm ${dark ? 'bg-white/[.06]' : 'bg-broto'}`}>
        <div className="flex justify-between gap-3">
          <dt className="font-semibold">{t('Profissionais incluídos')}</dt>
          <dd>{t('até {n}', { n: INCLUDED_PROFESSIONALS })}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="font-semibold">{t('Profissional extra')}</dt>
          <dd className={dark ? 'text-salvia-clara' : 'text-ardosia'}>+ {t('{price}/mês', { price: brl(EXTRA_PROFESSIONAL_CENTS) })}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="font-semibold">{t('Cobrança')}</dt>
          <dd className={dark ? 'text-salvia-clara' : 'text-ardosia'}>{period === 'annual' ? t('anual') : t('mensal')}</dd>
        </div>
      </dl>

      <ul className="flex flex-1 flex-col gap-2.5 px-6 py-6 text-sm">
        {FEATURE_LABELS.map(({ feature, label }) => {
          const included = plan.features.includes(feature)
          return (
            <li key={feature} className={`flex items-center gap-2.5 ${included ? '' : dark ? 'text-white/35' : 'text-salvia'}`}>
              {included
                ? <Check size={16} className={dark ? 'text-lima' : 'text-floresta'} aria-hidden="true" />
                : <X size={16} aria-hidden="true" />}
              <span className={included ? 'font-medium' : 'line-through decoration-1'}>{t(label)}</span>
              <span className="sr-only">{included ? t('(incluído)') : t('(não incluído)')}</span>
            </li>
          )
        })}
      </ul>

      <div className="px-6 pb-7">
        <button
          type="button"
          onClick={onChoose}
          className={`inline-flex min-h-[48px] w-full items-center justify-between gap-3 rounded-full py-1.5 pl-5 pr-1.5 text-sm font-semibold transition ${
            dark ? 'bg-lima text-noite hover:bg-[#c3ee45]' : 'bg-noite text-white hover:bg-floresta'
          }`}
        >
          {t('Escolher {name}', { name: plan.name })}
          <span className={`inline-flex h-[34px] w-[34px] items-center justify-center rounded-full ${dark ? 'bg-noite text-lima' : 'bg-lima text-noite'}`}>
            <ArrowRight size={16} />
          </span>
        </button>
      </div>
    </article>
  )
}

/* ---------- Plano atual ---------- */

function CurrentPlan({ billing }: { billing: BillingStatus }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!billing.plan || !billing.expiresAt) return null

  const plan = getPlan(billing.plan)
  const date = new Date(billing.expiresAt).toLocaleDateString(locale(), { day: '2-digit', month: 'long', year: 'numeric' })
  const text = !billing.active
    ? t('Venceu em {date}. Escolha um plano para continuar.', { date })
    : billing.inGrace
      ? t('Venceu em {date}. Renove para não perder o acesso.', { date })
      : billing.autoRenew
        ? t('Renova automaticamente em {date}.', { date })
        : t('Ativo até {date}.', { date })

  async function toggle(on: boolean) {
    setBusy(true)
    setError('')
    try {
      await setAutoRenew(on)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('Algo deu errado. Tente novamente.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label={t('Seu plano')} className="card mx-auto flex w-full max-w-[860px] flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${billing.active ? 'bg-broto text-floresta' : 'bg-amber-50 text-amber-800'}`}>
          <BadgeCheck size={20} />
        </span>
        <div className="flex flex-col gap-0.5">
          <p className="font-semibold">
            {t('Seu plano: {name}', { name: plan.name })}
            <span className="ml-2 text-sm font-normal text-ardosia">{billing.period === 'annual' ? t('Anual') : t('Mensal')}</span>
          </p>
          <p className="text-sm text-ardosia">{text}</p>
          {error && <div className="mt-2"><Alert>{error}</Alert></div>}
        </div>
      </div>
      {billing.active && billing.subscription && (
        <button type="button" className="btn-secondary shrink-0" disabled={busy} onClick={() => toggle(!billing.autoRenew)}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          {billing.autoRenew ? t('Cancelar renovação') : t('Retomar renovação')}
        </button>
      )}
    </section>
  )
}

/* ---------- Equipe: vagas extras ---------- */

/** Tamanho da equipe, pacotes de vagas extras (com renovação) e o botão para aumentar */
function TeamSeatsCard({ billing }: { billing: BillingStatus }) {
  const seats = billing.seats
  if (!seats) return null
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'long', year: 'numeric' })
  return (
    <section aria-label={t('Sua equipe')} className="card mx-auto flex w-full max-w-[860px] flex-col gap-4 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-broto text-floresta">
            <Users size={20} />
          </span>
          <div className="flex flex-col gap-0.5">
            <p className="font-semibold">{t('Sua equipe: até {n} profissionais', { n: seats.limit })}</p>
            <p className="text-sm text-ardosia">
              {seats.extra
                ? t('{included} incluídos no plano + {extra} vaga(s) extra(s).', { included: seats.included, extra: seats.extra })
                : t('{included} incluídos no plano. Cada profissional a mais custa {price} por mês.', { included: seats.included, price: brl(EXTRA_PROFESSIONAL_CENTS) })}
            </p>
          </div>
        </div>
        <Link to="/admin/assinatura/equipe" className="btn-primary shrink-0 justify-between">
          {t('Aumentar minha equipe')} <span className="btn-dot"><UserPlus size={16} /></span>
        </Link>
      </div>
      {seats.packs.length > 0 && (
        <ul className="flex flex-col divide-y divide-borda border-t border-borda">
          {seats.packs.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 pt-3">
              <div className="flex flex-col">
                <span className="text-sm font-semibold">{p.quantity === 1 ? t('1 vaga extra') : t('{n} vagas extras', { n: p.quantity })}</span>
                <span className={`text-sm ${p.active && !p.inGrace ? 'text-ardosia' : 'text-red-800'}`}>
                  {!p.active
                    ? t('Venceu em {date}. Os profissionais além do limite saíram do agendamento.', { date: fmt(p.expiresAt) })
                    : p.inGrace
                      ? t('Venceu em {date}. Renove para não perder as vagas.', { date: fmt(p.expiresAt) })
                      : t('Válido até {date}.', { date: fmt(p.expiresAt) })}
                </span>
              </div>
              <Link to={`/admin/assinatura/equipe?renovar=${p.id}`} className="btn-secondary">
                <RefreshCw size={16} /> {t('Renovar')}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* ---------- 2. Pagamento ---------- */

const STRIPE_LOCALE: Record<Lang, StripeElementLocale> = { pt: 'pt-BR', en: 'en', es: 'es' }

/** Visual dos campos da Stripe no padrão do Kliq */
const APPEARANCE = {
  theme: 'stripe' as const,
  variables: {
    colorPrimary: '#195609',
    colorText: '#031C04',
    colorTextSecondary: '#435559',
    colorDanger: '#B42318',
    fontFamily: 'Inter, system-ui, sans-serif',
    borderRadius: '12px',
  },
}

/**
 * O que está sendo pago. O plano e as vagas extras da equipe usam as mesmas formas de pagamento;
 * muda o valor, se renova sozinho no cartão e quem cobra no backend.
 */
export type Purchase = {
  /** Muda quando valor ou modo mudam: a Stripe não troca o modo de um Elements já montado */
  key: string
  total: number
  /** Mensal no cartão com cobrança automática (só o plano mensal) */
  recurring: boolean
  /** Pix pago todo mês (plano mensal); senão, Pix de uma vez */
  pixMonthly: boolean
  /** Quanto tempo uma cobrança única libera */
  months: 1 | 12
  submitLabel: string
  /** Frase do Pix e do pagamento em processamento: o que acontece quando o pagamento cair */
  activation: string
  start: (method: PaymentMethod, paymentMethodId?: string) => Promise<CheckoutResult>
}

export const planPurchase = (plan: Plan, period: BillingPeriod): Purchase => ({
  key: `${plan.id}-${period}`,
  total: chargeCents(plan, period),
  recurring: period === 'monthly',
  pixMonthly: period === 'monthly',
  months: period === 'monthly' ? 1 : 12,
  submitLabel: t('Assinar {name}', { name: plan.name }),
  activation: t('A assinatura é ativada assim que o pagamento for confirmado.'),
  start: (method, paymentMethodId) => checkout({ plan: plan.id, period, method, paymentMethodId }),
})

/** Formas de pagamento (carteiras, Pix e cartão) de uma compra, dentro dos campos da Stripe */
export function PaymentPanel({ purchase, method, payable, onMethod, onDone }: {
  purchase: Purchase
  method: PaymentMethod
  payable: boolean
  onMethod: (m: PaymentMethod) => void
  onDone: () => void
}) {
  const { lang } = useI18n()
  if (!payable) return <Alert>{t('Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.')}</Alert>
  return (
    <Elements
      key={`${purchase.key}-${lang}`}
      stripe={getStripe()}
      options={{
        mode: purchase.recurring ? 'subscription' : 'payment',
        amount: purchase.total,
        currency: 'brl',
        paymentMethodCreation: 'manual',
        allowedPaymentMethodTypes: ['card'],
        locale: STRIPE_LOCALE[lang],
        appearance: APPEARANCE,
      }}
    >
      <PaymentOptions purchase={purchase} method={method} onMethod={onMethod} onDone={onDone} />
    </Elements>
  )
}

function Payment({ plan, period, method, payable, onMethod, onBack, onDone }: {
  plan: Plan
  period: BillingPeriod
  method: PaymentMethod
  payable: boolean
  onMethod: (m: PaymentMethod) => void
  onBack: () => void
  onDone: () => void
}) {
  useI18n()
  const purchase = planPurchase(plan, period)

  return (
    <div className="mx-auto grid w-full max-w-[980px] items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
      <section className="card order-2 flex flex-col gap-6 p-5 sm:p-7 lg:order-1">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-floresta hover:text-noite">
          <ArrowLeft size={16} /> {t('Trocar de plano')}
        </button>
        <PaymentPanel purchase={purchase} method={method} payable={payable} onMethod={onMethod} onDone={onDone} />
      </section>

      <Summary plan={plan} period={period} className="order-1 lg:order-2 lg:sticky lg:top-8" />
    </div>
  )
}

const errorText = (e: unknown) => (e instanceof ApiError || e instanceof Error) && e.message ? e.message : t('Algo deu errado. Tente novamente.')

/**
 * Cobra no backend com o cartão (PaymentMethod do Elements) e trata o 3D Secure.
 * Devolve true quando pagou; 'pending' quando o banco ainda está processando.
 */
function useCardPayment(purchase: Purchase) {
  const stripe = useStripe()
  const elements = useElements()

  return async (method: Exclude<PaymentMethod, 'pix'>): Promise<true | 'pending'> => {
    if (!stripe || !elements) throw new Error(t('O pagamento ainda está carregando. Tente de novo em instantes.'))
    const { error: invalid } = await elements.submit()
    if (invalid) throw new Error(invalid.message)
    const { error, paymentMethod } = await stripe.createPaymentMethod({ elements })
    if (error) throw new Error(error.message)

    const res: CheckoutResult = await purchase.start(method, paymentMethod.id)
    if (res.status === 'paid') {
      await syncPayment(res.id).catch(() => undefined)
      return true
    }
    if (res.status === 'requires_action') {
      const { error: authError } = await stripe.handleNextAction({ clientSecret: res.clientSecret })
      if (authError) throw new Error(authError.message)
    }
    const synced = await syncPayment(res.id)
    if (synced.status === 'paid') return true
    if (synced.status === 'pending') return 'pending'
    throw new Error(t('O pagamento foi recusado. Confira os dados ou use outro cartão.'))
  }
}

function PaymentOptions({ purchase, method, onMethod, onDone }: {
  purchase: Purchase
  method: PaymentMethod
  onMethod: (m: PaymentMethod) => void
  onDone: () => void
}) {
  const { total, recurring } = purchase
  const pay = useCardPayment(purchase)
  const [wallets, setWallets] = useState(false)
  const [walletError, setWalletError] = useState('')
  const [pending, setPending] = useState(false)

  async function onWallet(event: StripeExpressCheckoutElementConfirmEvent) {
    const wallet = event.expressPaymentType === 'apple_pay' ? 'apple_pay' : 'google_pay'
    setWalletError('')
    try {
      const result = await pay(wallet)
      onMethod(wallet)
      if (result === 'pending') setPending(true)
      else onDone()
    } catch (e) {
      event.paymentFailed({ reason: 'fail' })
      setWalletError(errorText(e))
    }
  }

  if (pending) return <PendingNotice text={purchase.activation} />

  return (
    <>
      {/* Apple Pay / Google Pay: a Stripe só mostra o botão onde a carteira existe no aparelho */}
      <div className={wallets ? 'flex flex-col gap-3' : 'hidden'}>
        <div className="flex flex-col gap-0.5">
          <h2 className="font-semibold">{t('Pagamento rápido')}</h2>
          <p className="text-sm text-ardosia">
            {t('Confirme com a digital, o rosto ou a senha do aparelho.')}{' '}
            {recurring ? t('Cobrança de {price} todo mês.', { price: brl(total) }) : t('Cobrança de {price} à vista.', { price: brl(total) })}
          </p>
        </div>
        <ExpressCheckoutElement
          options={{
            buttonHeight: 48,
            buttonType: { applePay: recurring ? 'subscribe' : 'buy', googlePay: recurring ? 'subscribe' : 'buy' },
            paymentMethods: { applePay: 'auto', googlePay: 'auto', link: 'never', amazonPay: 'never', paypal: 'never', klarna: 'never' },
          }}
          onReady={({ availablePaymentMethods: m }) => setWallets(!!m && (m.applePay || m.googlePay))}
          onConfirm={onWallet}
        />
        {walletError && <Alert>{walletError}</Alert>}
      </div>

      {wallets && (
        <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-salvia" aria-hidden="true">
          <span className="h-px flex-1 bg-borda" /> {t('ou pague com')} <span className="h-px flex-1 bg-borda" />
        </div>
      )}

      <div role="radiogroup" aria-label={t('Forma de pagamento')} className="grid gap-3 sm:grid-cols-2">
        <MethodOption
          active={method === 'pix'}
          onClick={() => onMethod('pix')}
          icon={QrCode}
          title={t('Pix à vista')}
          text={purchase.pixMonthly ? t('{price} por mês', { price: brl(total) }) : t('{price} de uma vez', { price: brl(total) })}
        />
        <MethodOption
          active={method === 'card'}
          onClick={() => onMethod('card')}
          icon={CreditCard}
          title={t('Cartão de crédito')}
          text={recurring ? t('Cobrança automática todo mês') : t('{price} de uma vez', { price: brl(total) })}
        />
      </div>

      {method === 'pix' && <PixForm purchase={purchase} onDone={onDone} />}
      {method === 'card' && <CardForm purchase={purchase} pay={pay} onDone={onDone} onPending={() => setPending(true)} />}
    </>
  )
}

function PendingNotice({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <Loader2 size={28} className="animate-spin text-floresta" />
      <p className="font-semibold">{t('Pagamento em processamento')}</p>
      <p className="max-w-sm text-sm text-ardosia">{t('O banco ainda está confirmando.')} {text}</p>
    </div>
  )
}

const POLL_MS = 4000

function PixForm({ purchase, onDone }: { purchase: Purchase; onDone: () => void }) {
  const [charge, setCharge] = useState<{ id: string; pix: PixCharge } | null>(null)
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [expired, setExpired] = useState(false)
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  async function generate() {
    setBusy(true)
    setError('')
    setExpired(false)
    try {
      const res = await purchase.start('pix')
      if (!('pix' in res) || !res.pix) throw new Error(t('Não foi possível gerar o Pix. Tente novamente.'))
      setCharge({ id: res.id, pix: res.pix })
      const QR = await import('qrcode')
      setQr(await QR.toDataURL(res.pix.copyPaste, { margin: 1, width: 360, color: { dark: '#031C04', light: '#FFFFFF' } }))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  // Confere de tempos em tempos se o Pix caiu
  useEffect(() => {
    if (!charge || expired) return
    let stop = false
    const timer = setInterval(async () => {
      try {
        const res = await syncPayment(charge.id)
        if (stop) return
        if (res.status === 'paid') doneRef.current()
        else if (res.status === 'failed') setExpired(true)
      } catch { /* tenta de novo no próximo ciclo */ }
    }, POLL_MS)
    return () => { stop = true; clearInterval(timer) }
  }, [charge, expired])

  async function checkNow() {
    if (!charge) return
    setChecking(true)
    setNote('')
    try {
      const res = await syncPayment(charge.id)
      if (res.status === 'paid') return onDone()
      if (res.status === 'failed') return setExpired(true)
      setNote(t('Ainda não recebemos o pagamento. Pode levar alguns segundos depois de pagar.'))
    } catch (e) {
      setNote(errorText(e))
    } finally {
      setChecking(false)
    }
  }

  async function copy() {
    if (!charge) return
    try {
      await navigator.clipboard.writeText(charge.pix.copyPaste)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* sem área de transferência */ }
  }

  if (!charge || expired) {
    return (
      <div className="flex flex-col gap-4">
        {expired
          ? <Alert>{t('Este Pix expirou ou não foi aprovado. Gere um novo código.')}</Alert>
          : (
            <p className="text-sm text-ardosia">
              {t('Ao gerar o Pix, você recebe um QR code e um código copia e cola.')} {purchase.activation}
              {purchase.pixMonthly && ` ${t('No plano mensal, um novo Pix é gerado a cada mês.')}`}
            </p>
          )}
        {error && <Alert>{error}</Alert>}
        <button type="button" onClick={generate} disabled={busy} className="btn-primary justify-between">
          {busy ? t('Gerando Pix…') : t('Gerar Pix de {price}', { price: brl(purchase.total) })}
          <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <QrCode size={16} />}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="rounded-2xl border border-borda bg-white p-3">
        {qr ? <img src={qr} alt={t('QR code do Pix')} className="h-48 w-48" /> : <div className="h-48 w-48" />}
      </div>
      <p className="text-sm text-ardosia">
        {tr('Abra o app do seu banco, escolha <b>Pagar com Pix</b> e aponte a câmera. O código vale até {time}.', {
          time: new Date(charge.pix.expiresAt).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }),
        })}
      </p>
      <div className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-borda bg-broto p-2 pl-4 text-left">
        <span className="min-w-0 flex-1 break-all font-mono text-xs text-floresta">{charge.pix.copyPaste}</span>
        <button type="button" className="btn-secondary" onClick={copy}>
          {copied ? <Check size={16} className="text-floresta" /> : <Copy size={16} />} {copied ? t('Copiado') : t('Copiar código')}
        </button>
      </div>
      <p className="flex items-center gap-2 text-sm text-ardosia" role="status">
        <Loader2 size={14} className="animate-spin" aria-hidden="true" /> {t('Aguardando o pagamento…')}
      </p>
      {charge.pix.testUrl && (
        <a href={charge.pix.testUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-floresta hover:text-noite">
          <FlaskConical size={14} /> {t('Simular o pagamento (modo de teste)')} <ExternalLink size={14} />
        </a>
      )}
      {note && <p className="text-sm text-ardosia">{note}</p>}
      <button type="button" onClick={checkNow} disabled={checking} className="btn-primary w-full justify-between">
        {checking ? t('Conferindo…') : t('Já paguei')}
        <span className="btn-dot">{checking ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
      </button>
    </div>
  )
}

function CardForm({ purchase, pay, onDone, onPending }: {
  purchase: Purchase
  pay: ReturnType<typeof useCardPayment>
  onDone: () => void
  onPending: () => void
}) {
  // Campos da Stripe (iframe): o número do cartão nunca passa pelo Kliq
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const total = purchase.total

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await pay('card')
      if (result === 'pending') onPending()
      else onDone()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {!ready && (
        <p className="flex items-center gap-2 py-6 text-sm text-ardosia" role="status">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" /> {t('Carregando o formulário do cartão…')}
        </p>
      )}
      <PaymentElement
        options={{ layout: 'tabs', wallets: { applePay: 'never', googlePay: 'never' } }}
        onReady={() => setReady(true)}
      />
      <p className="text-sm text-ardosia">
        {purchase.recurring
          ? t('O valor de {price} é cobrado automaticamente todo mês. Cancele quando quiser.', { price: brl(total) })
          : purchase.months === 12
            ? t('Cobrança única de {price}, válida por 12 meses.', { price: brl(total) })
            : t('Cobrança única de {price}, válida por 1 mês.', { price: brl(total) })}
      </p>
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy || !ready} className="btn-primary justify-between">
        {busy ? t('Processando…') : purchase.submitLabel}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}</span>
      </button>
    </form>
  )
}

export function MethodOption({ active, onClick, icon: Icon, title, text }: { active: boolean; onClick: () => void; icon: typeof QrCode; title: string; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${
        active ? 'border-floresta bg-broto' : 'border-borda bg-white hover:border-borda-forte'
      }`}
    >
      <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-noite text-lima' : 'bg-broto text-floresta'}`}>
        <Icon size={18} />
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-ardosia">{text}</span>
      </span>
    </button>
  )
}

function Summary({ plan, period, className = '' }: { plan: Plan; period: BillingPeriod; className?: string }) {
  const total = chargeCents(plan, period)
  return (
    <aside className={`flex flex-col gap-5 rounded-[20px] bg-noite p-6 text-white shadow-[0_24px_48px_-24px_rgba(25,86,9,.55)] ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-lima">{t('Resumo')}</p>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xl font-semibold">{t('Plano {name}', { name: plan.name })}</span>
        <span className="text-sm text-salvia-clara">{period === 'annual' ? t('Anual') : t('Mensal')}</span>
      </div>
      <dl className="flex flex-col gap-2 border-y border-borda-escura py-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-salvia-clara">{t('Valor mensal')}</dt>
          <dd>{brl(period === 'annual' ? plan.annualMonthlyCents : plan.monthlyCents)}</dd>
        </div>
        {period === 'annual' && (
          <div className="flex justify-between gap-3">
            <dt className="text-salvia-clara">{t('Economia no ano')}</dt>
            <dd className="text-lima">− {brl(annualSavingsCents(plan))}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-salvia-clara">{t('Profissionais incluídos')}</dt>
          <dd>{t('até {n}', { n: INCLUDED_PROFESSIONALS })}</dd>
        </div>
      </dl>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{period === 'annual' ? t('Total no ano') : t('Total por mês')}</span>
        <span className="font-display text-2xl font-bold">{brl(total)}</span>
      </div>
      <p className="text-xs text-salvia-clara">
        {t('Profissional extra: + {price} por mês cada, acima de {n}.', { price: brl(EXTRA_PROFESSIONAL_CENTS), n: INCLUDED_PROFESSIONALS })}
      </p>
    </aside>
  )
}

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  card: 'cartão de crédito',
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
}

/* ---------- 3. Confirmação ---------- */

function Done({ plan, period, method }: { plan: Plan; period: BillingPeriod; method: PaymentMethod }) {
  return (
    <section className="card mx-auto flex w-full max-w-lg flex-col items-center gap-5 p-8 text-center">
      <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-broto text-floresta">
        <CheckCircle2 size={34} />
      </span>
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold">{t('Plano {name} ativado', { name: plan.name })}</h2>
        <p className="text-ardosia">
          {t(period === 'annual' ? 'Assinatura anual paga com {method}.' : 'Assinatura mensal paga com {method}.', { method: t(METHOD_LABEL[method]) })}{' '}
          {period === 'monthly' && method !== 'pix' && t('A renovação é automática; cancele quando quiser nesta tela.')}
        </p>
      </div>
      <Link to="/admin" className="btn-primary justify-between self-stretch">
        {t('Ir para a agenda')}
        <span className="btn-dot"><ArrowRight size={16} /></span>
      </Link>
    </section>
  )
}
