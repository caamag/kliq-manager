/**
 * Planos do Kliq e o que cada um libera.
 *
 * Estrutura pronta para o Stripe: cada combinação plano + período vira um Price no Stripe
 * (ex.: standard_monthly, standard_annual). Enquanto a cobrança não estiver ligada
 * (VITE_BILLING_ENFORCED diferente de "true"), todo mundo continua com acesso completo.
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

export const INCLUDED_PROFESSIONALS = 5
export const EXTRA_PROFESSIONAL_CENTS = 1499
export const MAX_INSTALLMENTS = 12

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
 * O que a conta pode usar. Hoje: tudo liberado (cobrança desligada).
 * Quando o Stripe entrar, `plan` vem do backend (assinatura ativa da conta)
 * e as telas sem plano levam para /admin/assinatura.
 */
export function useEntitlements() {
  const enforced = import.meta.env.VITE_BILLING_ENFORCED === 'true'
  const plan: PlanId | null = null
  return {
    enforced,
    plan,
    can: (feature: Feature) => !enforced || planAllows(plan, feature),
  }
}
