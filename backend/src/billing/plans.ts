/**
 * Preços dos planos do Kliq. O servidor é a fonte do valor cobrado: o navegador só escolhe plano e período.
 * Mantenha igual a frontend/src/lib/plans.ts (que só exibe).
 */
export const PLAN_IDS = ['standard', 'pro'] as const;
export const PERIODS = ['monthly', 'annual'] as const;
export const METHODS = ['pix', 'card', 'apple_pay', 'google_pay'] as const;

export type PlanId = (typeof PLAN_IDS)[number];
export type BillingPeriod = (typeof PERIODS)[number];
export type PaymentMethod = (typeof METHODS)[number];

const PRICES: Record<PlanId, { name: string; monthlyCents: number; annualMonthlyCents: number }> = {
  standard: { name: 'Standard', monthlyCents: 4499, annualMonthlyCents: 3999 },
  pro: { name: 'Pro', monthlyCents: 7999, annualMonthlyCents: 6999 },
};

export const planName = (plan: PlanId) => PRICES[plan].name;

/** Valor de cada cobrança: o mês no mensal, o ano inteiro no anual */
export function chargeCents(plan: PlanId, period: BillingPeriod) {
  const p = PRICES[plan];
  return period === 'monthly' ? p.monthlyCents : p.annualMonthlyCents * 12;
}

export const monthsOf = (period: BillingPeriod) => (period === 'monthly' ? 1 : 12);

/** Soma meses no calendário; dia 31 em mês curto vira o último dia do mês */
export function addMonths(from: Date, months: number) {
  const d = new Date(from);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}
