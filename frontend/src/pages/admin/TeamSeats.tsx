import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, FlaskConical, Info, Minus, Plus, UserPlus, Users } from 'lucide-react'
import { checkoutSeats, useBillingStatus } from '../../lib/billing'
import { stripeConfigured, stripeTestMode } from '../../lib/stripe'
import {
  EXTRA_PROFESSIONAL_CENTS, INCLUDED_PROFESSIONALS, MAX_SEATS_PER_PURCHASE, SEAT_ANNUAL_CENTS, seatAnnualSavingsCents, seatChargeCents,
  type BillingPeriod, type PaymentMethod,
} from '../../lib/plans'
import { brl } from '../../lib/format'
import { t, tr, useI18n } from '../../lib/i18n'
import { METHOD_LABEL, PaymentPanel, Steps, type Purchase, type Step } from './Subscription'

/**
 * Aumentar a equipe: vagas extras acima dos profissionais incluídos no plano.
 * Cada vaga custa R$ 8,99 por mês; pagando 12 meses, 12% de desconto. Cobrança única (Pix ou cartão),
 * renovada à mão. Com `?renovar=<pacote>`, renova um pacote já comprado (mesma quantidade).
 */
export default function TeamSeats() {
  const [params] = useSearchParams()
  const renewId = params.get('renovar')
  const billing = useBillingStatus()
  const renewing = renewId ? billing?.seats?.packs.find((p) => p.id === renewId) ?? null : null
  const [step, setStep] = useState<Step>('plan')
  const [quantity, setQuantity] = useState(1)
  const [period, setPeriod] = useState<BillingPeriod>('monthly')
  const [method, setMethod] = useState<PaymentMethod>('pix')
  useI18n()

  const qty = renewing?.quantity ?? quantity
  const payable = stripeConfigured && billing?.enabled !== false
  const limit = billing?.seats?.limit ?? INCLUDED_PROFESSIONALS

  useEffect(() => { window.scrollTo({ top: 0 }) }, [step])

  const purchase: Purchase = {
    key: `seats-${qty}-${period}-${renewing?.id ?? 'new'}`,
    total: seatChargeCents(qty, period),
    recurring: false,
    pixMonthly: false,
    months: period === 'monthly' ? 1 : 12,
    submitLabel: t('Pagar {price}', { price: brl(seatChargeCents(qty, period)) }),
    activation: t('As vagas são liberadas assim que o pagamento for confirmado.'),
    start: (m, paymentMethodId) =>
      checkoutSeats({ ...(renewing ? { packId: renewing.id } : { quantity: qty }), period, method: m, paymentMethodId }),
  }

  const title = step === 'plan'
    ? renewing ? t('Renovar vagas extras') : t('Aumente sua equipe')
    : step === 'payment' ? t('Forma de pagamento') : t('Tudo certo!')

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="eyebrow">{t('Assinatura')}</span>
        <h1 className="text-3xl font-bold leading-tight tracking-[-0.025em] sm:text-4xl">{title}</h1>
        <p className="max-w-xl text-ardosia">
          {step === 'done'
            ? t('Suas vagas extras estão liberadas.')
            : t('Cada profissional a mais custa {price} por mês. Pague um mês ou o ano inteiro com 12% de desconto.', { price: brl(EXTRA_PROFESSIONAL_CENTS) })}
        </p>
        <Steps step={step} first="Vagas" />
      </div>

      {!payable ? (
        <p className="mx-auto flex max-w-2xl items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t('Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.')}
        </p>
      ) : stripeTestMode && step !== 'done' && (
        <p className="mx-auto flex max-w-2xl items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <FlaskConical size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{tr('Modo de teste: nenhuma cobrança real é feita. Use o cartão <b>4242 4242 4242 4242</b>, qualquer validade futura e qualquer CVC.')}</span>
        </p>
      )}

      {step === 'done' ? (
        <Done quantity={qty} limit={limit} method={method} renewed={!!renewing} />
      ) : (
        <div className="mx-auto grid w-full max-w-[980px] items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="card order-2 flex flex-col gap-6 p-5 sm:p-7 lg:order-1">
            {step === 'plan' ? (
              <Choose
                quantity={qty}
                fixed={!!renewing}
                onQuantity={setQuantity}
                period={period}
                onPeriod={setPeriod}
                current={limit}
                onNext={() => setStep('payment')}
              />
            ) : (
              <>
                <button type="button" onClick={() => setStep('plan')} className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-floresta hover:text-noite">
                  <ArrowLeft size={16} /> {t('Mudar quantidade ou período')}
                </button>
                <PaymentPanel purchase={purchase} method={method} payable={payable} onMethod={setMethod} onDone={() => setStep('done')} />
              </>
            )}
          </section>
          <SeatsSummary quantity={qty} period={period} current={limit} renewing={!!renewing} className="order-1 lg:order-2 lg:sticky lg:top-8" />
        </div>
      )}
    </div>
  )
}

function Choose({ quantity, fixed, onQuantity, period, onPeriod, current, onNext }: {
  quantity: number
  fixed: boolean
  onQuantity: (n: number) => void
  period: BillingPeriod
  onPeriod: (p: BillingPeriod) => void
  current: number
  onNext: () => void
}) {
  return (
    <>
      <div className="flex items-start gap-3 rounded-2xl bg-broto p-4">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-noite text-lima"><Users size={18} /></span>
        <p className="text-sm text-ardosia">
          {tr('Hoje sua equipe comporta até <b>{n} profissionais</b>. Os planos incluem {included}.', { n: current, included: INCLUDED_PROFESSIONALS })}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="font-semibold" id="seats-qty">{fixed ? t('Vagas deste pacote') : t('Quantos profissionais a mais?')}</h2>
        <div className="flex items-center gap-4" role="group" aria-labelledby="seats-qty">
          {!fixed && (
            <button type="button" className="btn-icon h-11 w-11" aria-label={t('Menos um')} disabled={quantity <= 1} onClick={() => onQuantity(quantity - 1)}>
              <Minus size={18} />
            </button>
          )}
          <output className="min-w-[3ch] text-center font-display text-4xl font-bold" aria-live="polite">{quantity}</output>
          {!fixed && (
            <button type="button" className="btn-icon h-11 w-11" aria-label={t('Mais um')} disabled={quantity >= MAX_SEATS_PER_PURCHASE} onClick={() => onQuantity(quantity + 1)}>
              <Plus size={18} />
            </button>
          )}
          <span className="text-sm text-ardosia">{quantity === 1 ? t('profissional') : t('profissionais')}</span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('Por quanto tempo?')}</h2>
        <div role="radiogroup" aria-label={t('Período de cobrança')} className="grid gap-3 sm:grid-cols-2">
          {(['monthly', 'annual'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={period === p}
              onClick={() => onPeriod(p)}
              className={`flex flex-col gap-1 rounded-2xl border-2 p-4 text-left transition ${period === p ? 'border-floresta bg-broto' : 'border-borda bg-white hover:border-borda-forte'}`}
            >
              <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-semibold">
                <span className="whitespace-nowrap">{p === 'monthly' ? t('1 mês') : t('1 ano')}</span>
                {p === 'annual' && <span className="whitespace-nowrap rounded-full bg-lima px-2 py-0.5 text-[11px] text-noite">{t('12% de desconto')}</span>}
              </span>
              <span className="text-sm text-ardosia">
                {p === 'monthly'
                  ? t('{price} por profissional', { price: brl(EXTRA_PROFESSIONAL_CENTS) })
                  : t('{price} por profissional no ano', { price: brl(SEAT_ANNUAL_CENTS) })}
              </span>
            </button>
          ))}
        </div>
        <p className="text-sm text-ardosia">{t('Pagamento único, sem renovação automática. Antes de vencer, é só renovar na tela de Assinatura.')}</p>
      </div>

      <button type="button" className="btn-primary justify-between" onClick={onNext}>
        {t('Continuar para o pagamento')} <span className="btn-dot"><ArrowRight size={16} /></span>
      </button>
    </>
  )
}

function SeatsSummary({ quantity, period, current, renewing, className = '' }: { quantity: number; period: BillingPeriod; current: number; renewing: boolean; className?: string }) {
  const total = seatChargeCents(quantity, period)
  return (
    <aside className={`flex flex-col gap-5 rounded-[20px] bg-noite p-6 text-white shadow-[0_24px_48px_-24px_rgba(25,86,9,.55)] ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-lima">{t('Resumo')}</p>
      <div className="flex flex-col gap-0.5">
        <span className="text-xl font-semibold">{quantity === 1 ? t('1 profissional extra') : t('{n} profissionais extras', { n: quantity })}</span>
        <span className="text-sm text-salvia-clara">{period === 'annual' ? t('12 meses') : t('1 mês')} · {t('pagamento único')}</span>
      </div>
      <dl className="flex flex-col gap-2 border-y border-borda-escura py-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-salvia-clara">{t('Valor por profissional')}</dt>
          <dd>{brl(period === 'annual' ? SEAT_ANNUAL_CENTS : EXTRA_PROFESSIONAL_CENTS)}</dd>
        </div>
        {period === 'annual' && (
          <div className="flex justify-between gap-3">
            <dt className="text-salvia-clara">{t('Desconto de 12%')}</dt>
            <dd className="text-lima">− {brl(seatAnnualSavingsCents(quantity))}</dd>
          </div>
        )}
        {!renewing && (
          <div className="flex justify-between gap-3">
            <dt className="text-salvia-clara">{t('Sua equipe passa a ter')}</dt>
            <dd>{t('até {n}', { n: current + quantity })}</dd>
          </div>
        )}
      </dl>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{t('Total')}</span>
        <span className="font-display text-2xl font-bold">{brl(total)}</span>
      </div>
    </aside>
  )
}

function Done({ quantity, limit, method, renewed }: { quantity: number; limit: number; method: PaymentMethod; renewed: boolean }) {
  return (
    <section className="card mx-auto flex w-full max-w-lg flex-col items-center gap-5 p-8 text-center">
      <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-broto text-floresta">
        <CheckCircle2 size={34} />
      </span>
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold">{renewed ? t('Vagas renovadas') : t('Equipe aumentada')}</h2>
        <p className="text-ardosia">
          {quantity === 1 ? t('1 vaga extra paga com {method}.', { method: t(METHOD_LABEL[method]) }) : t('{n} vagas extras pagas com {method}.', { n: quantity, method: t(METHOD_LABEL[method]) })}{' '}
          {t('Agora sua equipe comporta até {n} profissionais.', { n: limit })}
        </p>
      </div>
      <Link to="/admin/equipe" className="btn-primary justify-between self-stretch">
        {t('Adicionar profissional')}
        <span className="btn-dot"><UserPlus size={16} /></span>
      </Link>
    </section>
  )
}
