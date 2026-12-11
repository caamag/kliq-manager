import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BarChart3, CalendarDays, Check, CheckCircle2, Copy, CreditCard, Info, Loader2, Lock, QrCode, Sparkles, Users, X,
} from 'lucide-react'
import { startCheckout, type PixCharge } from '../../lib/billing'
import {
  annualSavingsCents, chargeCents, EXTRA_PROFESSIONAL_CENTS, FEATURE_LABELS, INCLUDED_PROFESSIONALS, MAX_INSTALLMENTS, PLANS,
  type BillingPeriod, type PaymentMethod, type Plan,
} from '../../lib/plans'
import { brl, brlAmount } from '../../lib/format'
import { locale, t, tr, useI18n } from '../../lib/i18n'
import { Alert } from '../../components/ui'

type Step = 'plan' | 'payment' | 'done'

/**
 * Assinatura: escolha do plano e do pagamento (Pix à vista ou cartão).
 * Telas prontas para o Stripe; por enquanto o pagamento é simulado (lib/billing).
 */
export default function Subscription() {
  const [step, setStep] = useState<Step>('plan')
  const [period, setPeriod] = useState<BillingPeriod>('annual')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('pix')
  useI18n()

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

      <p className="mx-auto flex max-w-2xl items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        {t('Demonstração: os pagamentos ainda não estão ligados. Nenhuma cobrança é feita nesta tela.')}
      </p>

      {step === 'plan' && (
        <PlanPicker
          period={period}
          onPeriod={setPeriod}
          onChoose={(p) => { setPlan(p); setStep('payment') }}
        />
      )}
      {step === 'payment' && plan && (
        <Payment plan={plan} period={period} method={method} onMethod={setMethod} onBack={() => setStep('plan')} onDone={() => setStep('done')} />
      )}
      {step === 'done' && plan && <Done plan={plan} period={period} method={method} />}
    </div>
  )
}

function Steps({ step }: { step: Step }) {
  const items: { id: Step; label: string }[] = [
    { id: 'plan', label: 'Plano' },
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
          <dd className={dark ? 'text-salvia-clara' : 'text-ardosia'}>{period === 'annual' ? t('anual, até {n}x', { n: MAX_INSTALLMENTS }) : t('mensal')}</dd>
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

/* ---------- 2. Pagamento ---------- */

function Payment({ plan, period, method, onMethod, onBack, onDone }: {
  plan: Plan
  period: BillingPeriod
  method: PaymentMethod
  onMethod: (m: PaymentMethod) => void
  onBack: () => void
  onDone: () => void
}) {
  const total = chargeCents(plan, period)

  return (
    <div className="mx-auto grid w-full max-w-[980px] items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
      <section className="card order-2 flex flex-col gap-6 p-5 sm:p-7 lg:order-1">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-floresta hover:text-noite">
          <ArrowLeft size={16} /> {t('Trocar de plano')}
        </button>

        <ExpressCheckout plan={plan} period={period} onPaid={(wallet) => { onMethod(wallet); onDone() }} />

        <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-salvia" aria-hidden="true">
          <span className="h-px flex-1 bg-borda" /> {t('ou pague com')} <span className="h-px flex-1 bg-borda" />
        </div>

        <div role="radiogroup" aria-label={t('Forma de pagamento')} className="grid gap-3 sm:grid-cols-2">
          <MethodOption
            active={method === 'pix'}
            onClick={() => onMethod('pix')}
            icon={QrCode}
            title={t('Pix à vista')}
            text={period === 'annual' ? t('{price} de uma vez', { price: brl(total) }) : t('{price} por mês', { price: brl(total) })}
          />
          <MethodOption
            active={method === 'card'}
            onClick={() => onMethod('card')}
            icon={CreditCard}
            title={t('Cartão de crédito')}
            text={period === 'annual' ? t('Até {n}x de {price} sem juros', { n: MAX_INSTALLMENTS, price: brl(plan.annualMonthlyCents) }) : t('Cobrança automática todo mês')}
          />
        </div>

        {method === 'pix' && <PixForm plan={plan} period={period} onDone={onDone} />}
        {method === 'card' && <CardForm plan={plan} period={period} onDone={onDone} />}
      </section>

      <Summary plan={plan} period={period} className="order-1 lg:order-2 lg:sticky lg:top-8" />
    </div>
  )
}

type Wallet = 'apple_pay' | 'google_pay'

const WALLETS: { id: Wallet; label: string }[] = [
  { id: 'apple_pay', label: 'Apple Pay' },
  { id: 'google_pay', label: 'Google Pay' },
]

/**
 * Pagamento rápido com a carteira do aparelho.
 * Com o Stripe, vira o Express Checkout Element: cada botão só aparece onde a carteira
 * existe (Apple Pay no Safari/iPhone/Mac, Google Pay no Chrome/Android). Na demonstração, os dois ficam visíveis.
 */
function ExpressCheckout({ plan, period, onPaid }: { plan: Plan; period: BillingPeriod; onPaid: (w: Wallet) => void }) {
  const [busy, setBusy] = useState<Wallet | null>(null)
  const total = chargeCents(plan, period)

  async function pay(wallet: Wallet) {
    setBusy(wallet)
    try {
      await startCheckout({ plan: plan.id, period, method: wallet })
      onPaid(wallet)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-semibold">{t('Pagamento rápido')}</h2>
        <p className="text-sm text-ardosia">
          {t('Confirme com a digital, o rosto ou a senha do aparelho.')}{' '}
          {period === 'annual' ? t('Cobrança de {price} à vista.', { price: brl(total) }) : t('Cobrança de {price} todo mês.', { price: brl(total) })}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {WALLETS.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => pay(w.id)}
            disabled={!!busy}
            aria-label={t('Pagar com {name}', { name: w.label })}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-black px-5 text-[15px] font-semibold text-white transition hover:bg-noite disabled:opacity-70"
          >
            {busy === w.id ? <Loader2 size={18} className="animate-spin" /> : <WalletMark wallet={w.id} />}
            <span>{busy === w.id ? t('Confirmando…') : w.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Marca simples para o botão (o Stripe desenha os botões oficiais quando estiver ligado) */
function WalletMark({ wallet }: { wallet: Wallet }) {
  if (wallet === 'apple_pay') {
    return (
      <svg viewBox="0 0 17 20" width="15" height="18" aria-hidden="true" fill="currentColor">
        <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4ZM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.5-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.4Z" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  )
}

const METHOD_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  card: 'cartão de crédito',
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
}

function MethodOption({ active, onClick, icon: Icon, title, text }: { active: boolean; onClick: () => void; icon: typeof QrCode; title: string; text: string }) {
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

function PixForm({ plan, period, onDone }: { plan: Plan; period: BillingPeriod; onDone: () => void }) {
  const [charge, setCharge] = useState<PixCharge | null>(null)
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  async function generate() {
    setBusy(true)
    try {
      const c = await startCheckout({ plan: plan.id, period, method: 'pix' })
      if (c.kind !== 'pix') return
      setCharge(c)
      const QR = await import('qrcode')
      setQr(await QR.toDataURL(c.copyPaste, { margin: 1, width: 360, color: { dark: '#031C04', light: '#FFFFFF' } }))
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    if (!charge) return
    try {
      await navigator.clipboard.writeText(charge.copyPaste)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* sem área de transferência */ }
  }

  if (!charge) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ardosia">
          {t('Ao gerar o Pix, você recebe um QR code e um código copia e cola. A assinatura é ativada assim que o pagamento for confirmado.')}
          {period === 'monthly' && ` ${t('No plano mensal, um novo Pix é gerado a cada mês.')}`}
        </p>
        <button type="button" onClick={generate} disabled={busy} className="btn-primary justify-between">
          {busy ? t('Gerando Pix…') : t('Gerar Pix de {price}', { price: brl(chargeCents(plan, period)) })}
          <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <QrCode size={16} />}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="rounded-2xl border border-borda bg-white p-3">
        {qr ? <img src={qr} alt={t('QR code do Pix (demonstração)')} className="h-48 w-48" /> : <div className="h-48 w-48" />}
      </div>
      <p className="text-sm text-ardosia">
        {tr('Abra o app do seu banco, escolha <b>Pagar com Pix</b> e aponte a câmera. O código vale até {time}.', {
          time: charge.expiresAt.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }),
        })}
      </p>
      <div className="flex w-full flex-wrap items-center gap-2 rounded-2xl border border-borda bg-broto p-2 pl-4 text-left">
        <span className="min-w-0 flex-1 break-all font-mono text-xs text-floresta">{charge.copyPaste}</span>
        <button type="button" className="btn-secondary" onClick={copy}>
          {copied ? <Check size={16} className="text-floresta" /> : <Copy size={16} />} {copied ? t('Copiado') : t('Copiar código')}
        </button>
      </div>
      <button type="button" onClick={onDone} className="btn-primary w-full justify-between">
        {t('Já paguei')}
        <span className="btn-dot"><Check size={16} /></span>
      </button>
    </div>
  )
}

const cardDigits = (v: string) => v.replace(/\D/g, '').slice(0, 16)
const maskCard = (v: string) => cardDigits(v).replace(/(\d{4})(?=\d)/g, '$1 ')
const maskExpiry = (v: string) => v.replace(/\D/g, '').slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2')

function CardForm({ plan, period, onDone }: { plan: Plan; period: BillingPeriod; onDone: () => void }) {
  // Campos de demonstração: com o Stripe, viram o Stripe Elements e o número do cartão nunca passa pelo Kliq
  const [number, setNumber] = useState('')
  const [holder, setHolder] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [installments, setInstallments] = useState(period === 'annual' ? MAX_INSTALLMENTS : 1)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const total = chargeCents(plan, period)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (cardDigits(number).length < 13) return setError(t('Confira o número do cartão.'))
    if (holder.trim().length < 3) return setError(t('Informe o nome como está no cartão.'))
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) return setError(t('Informe a validade no formato MM/AA.'))
    if (!/^\d{3,4}$/.test(cvc)) return setError(t('Confira o código de segurança.'))
    setError('')
    setBusy(true)
    try {
      await startCheckout({ plan: plan.id, period, method: 'card', installments })
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2" autoComplete="off">
      <label className="field-label sm:col-span-2">
        {t('Número do cartão')}
        <input className="field" inputMode="numeric" value={number} onChange={(e) => setNumber(maskCard(e.target.value))} placeholder="0000 0000 0000 0000" />
      </label>
      <label className="field-label sm:col-span-2">
        {t('Nome impresso no cartão')}
        <input className="field" value={holder} onChange={(e) => setHolder(e.target.value.toUpperCase())} placeholder={t('COMO ESTÁ NO CARTÃO')} />
      </label>
      <label className="field-label">
        {t('Validade')}
        <input className="field" inputMode="numeric" value={expiry} onChange={(e) => setExpiry(maskExpiry(e.target.value))} placeholder={t('MM/AA')} />
      </label>
      <label className="field-label">
        {t('Código de segurança')}
        <input className="field" inputMode="numeric" value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="CVV" />
      </label>
      {period === 'annual' ? (
        <label className="field-label sm:col-span-2">
          {t('Parcelas')}
          <select className="field" value={installments} onChange={(e) => setInstallments(Number(e.target.value))}>
            {Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n === 1 ? t('À vista: {price}', { price: brl(total) }) : t('{n}x de {price} sem juros', { n, price: brl(Math.round(total / n)) })}</option>
            ))}
          </select>
        </label>
      ) : (
        <p className="text-sm text-ardosia sm:col-span-2">{t('O valor de {price} é cobrado automaticamente todo mês. Cancele quando quiser.', { price: brl(total) })}</p>
      )}
      {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
      <button type="submit" disabled={busy} className="btn-primary justify-between sm:col-span-2">
        {busy ? t('Processando…') : t('Assinar {name}', { name: plan.name })}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}</span>
      </button>
    </form>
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
          {t('Nesta demonstração, nenhuma cobrança foi feita.')}
        </p>
      </div>
      <Link to="/admin" className="btn-primary justify-between self-stretch">
        {t('Ir para a agenda')}
        <span className="btn-dot"><ArrowRight size={16} /></span>
      </Link>
    </section>
  )
}
