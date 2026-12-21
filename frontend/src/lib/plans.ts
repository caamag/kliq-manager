import { useBillingStatus } from './billing'

/**
 * Planos do Kliq e o que cada um libera. Só exibição: o valor cobrado vem do backend
 * (backend/src/billing/plans.ts — mantenha os dois iguais).
 * Enquanto o bloqueio por plano estiver desligado (VITE_BILLING_ENFORCED diferente de "true"),
 * todo mundo continua com acesso completo.
 */

export type PlanId = 'standard' | 'pro'
export type BillingPeriod = 'monthly' | 'annual'
/** Apple Pay e Google Pay são carteiras sobre o cartão: mesma tarifa do cartão no Stripe */
export type PaymentMethod = 'pix' | 'card' | 'apple_pay' | 'google_pay'
/** Telas do admin que dependem de plano */
export type Feature = 'agenda' | 'equipe' | 'funcionamento' | 'estabelecimento' | 'produtos' | 'resultados'

export type Plan = {
  id: PlanId
  name: string
  tagline: string
  /** Centavos por mês no plano mensal */
  monthlyCents: number
  /** Centavos por mês quando assina por um ano */
  annualMonthlyCents: number
  features: Feature[]
  popular?: boolean
}

const STANDARD_FEATURES: Feature[] = ['agenda', 'equipe', 'funcionamento', 'estabelecimento']

export const PLANS: Plan[] = [
  {
    id: 'standard',
    name: 'Standard',
    tagline: 'Para organizar a agenda e receber agendamentos online.',
    monthlyCents: 4499,
    annualMonthlyCents: 3999,
    features: STANDARD_FEATURES,
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Tudo do Standard, com vendas de produtos e resultados do negócio.',
    monthlyCents: 7999,
    annualMonthlyCents: 6999,
    features: [...STANDARD_FEATURES, 'produtos', 'resultados'],
    popular: true,
  },
]

/** O que aparece na lista de cada plano, na ordem */
export const FEATURE_LABELS: { feature: Feature; label: string }[] = [
  { feature: 'agenda', label: 'Agenda completa com calendário' },
  { feature: 'equipe', label: 'Equipe e serviços' },
  { feature: 'funcionamento', label: 'Horário de funcionamento' },
  { feature: 'estabelecimento', label: 'Estabelecimento, link e QR code' },
  { feature: 'produtos', label: 'Produtos e controle de estoque' },
  { feature: 'resultados', label: 'Resultados e faturamento' },
]

/* ---------- Vagas extras na equipe (mantenha igual a backend/src/billing/plans.ts) ---------- */

export const INCLUDED_PROFESSIONALS = 5
/** Cada profissional a mais, por mês */
export const EXTRA_PROFESSIONAL_CENTS = 899
export const SEAT_ANNUAL_DISCOUNT = 0.12
/** Uma vaga por 12 meses, já com o desconto */
export const SEAT_ANNUAL_CENTS = Math.round(EXTRA_PROFESSIONAL_CENTS * 12 * (1 - SEAT_ANNUAL_DISCOUNT))
export const MAX_SEATS_PER_PURCHASE = 20

/** Valor da compra de vagas: 1 mês ou 12 meses */
export const seatChargeCents = (quantity: number, period: BillingPeriod) =>
  quantity * (period === 'monthly' ? EXTRA_PROFESSIONAL_CENTS : SEAT_ANNUAL_CENTS)

/** Quanto se economiza pagando as vagas por um ano */
export const seatAnnualSavingsCents = (quantity: number) => quantity * (EXTRA_PROFESSIONAL_CENTS * 12 - SEAT_ANNUAL_CENTS)

export const getPlan = (id: PlanId) => PLANS.find((p) => p.id === id)!

/** Valor de cada cobrança: o mês no mensal, o ano inteiro no anual */
export function chargeCents(plan: Plan, period: BillingPeriod) {
  return period === 'monthly' ? plan.monthlyCents : plan.annualMonthlyCents * 12
}

/** Quanto se economiza no ano escolhendo o anual */
export function annualSavingsCents(plan: Plan) {
  return (plan.monthlyCents - plan.annualMonthlyCents) * 12
}

export function planAllows(plan: PlanId | null, feature: Feature) {
  return !!plan && getPlan(plan).features.includes(feature)
}

/**
 * O que a conta pode usar. Com o bloqueio ligado, lê a assinatura no backend; enquanto carrega,
 * não bloqueia (evita mandar para a Assinatura por engano). Sem plano ativo, as telas levam para /admin/assinatura.
 */
export function useEntitlements() {
  const enforced = import.meta.env.VITE_BILLING_ENFORCED === 'true'
  const status = useBillingStatus(enforced)
  const plan: PlanId | null = status?.active ? status.plan : null
  return {
    enforced,
    plan,
    can: (feature: Feature) => !enforced || !status || planAllows(plan, feature),
  }
}
