import { chargeCents, getPlan, type BillingPeriod, type PaymentMethod, type PlanId } from './plans'

/**
 * Pagamento da assinatura — por enquanto SIMULADO, nada é cobrado.
 *
 * Como fica com o Stripe:
 * 1. O frontend chama POST /api/billing/checkout com { plan, period, method }.
 * 2. O backend cria (ou reaproveita) o Customer do estabelecimento e:
 *    - cartão: Subscription com o Price do plano (o anual parcelado usa installments do cartão);
 *    - Pix: PaymentIntent com payment_method_types ['pix'] e devolve o QR code / copia e cola.
 *    - Apple Pay / Google Pay: Express Checkout Element; a carteira entrega um cartão tokenizado
 *      e a cobrança segue como cartão (recorrência mensal inclusa). Apple Pay exige registrar
 *      o domínio do Kliq no painel do Stripe; os botões só aparecem em aparelhos compatíveis.
 * 3. Os dados do cartão são digitados no Stripe Elements (nunca passam pelo nosso servidor).
 * 4. O webhook do Stripe (invoice.paid, customer.subscription.updated/deleted) grava
 *    plano, status e validade da assinatura na conta; useEntitlements() lê isso.
 */

export type CheckoutRequest = { plan: PlanId; period: BillingPeriod; method: PaymentMethod; installments?: number }

export type PixCharge = { kind: 'pix'; amountCents: number; copyPaste: string; expiresAt: Date }
export type CardCharge = { kind: 'card'; amountCents: number; installments: number }

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function startCheckout(req: CheckoutRequest): Promise<PixCharge | CardCharge> {
  await wait(900)
  const amountCents = chargeCents(getPlan(req.plan), req.period)
  if (req.method === 'pix') {
    const ref = Math.random().toString(36).slice(2, 10).toUpperCase()
    return {
      kind: 'pix',
      amountCents,
      // Código fictício só para a demonstração (não é um Pix válido)
      copyPaste: `KLIQ-DEMO-${req.plan.toUpperCase()}-${req.period.toUpperCase()}-${ref}`,
      expiresAt: new Date(Date.now() + 30 * 60_000),
    }
  }
  // Cartão digitado ou carteira (Apple Pay / Google Pay): no Stripe, os dois viram cobrança no cartão
  return { kind: 'card', amountCents, installments: req.installments ?? 1 }
}
