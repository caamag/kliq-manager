import { useEffect, useSyncExternalStore } from 'react'
import { api } from './api'
import type { BillingPeriod, PaymentMethod, PlanId } from './plans'

/**
 * Assinatura do Kliq (Stripe). O backend calcula o valor e fala com a Stripe:
 * - Pix: devolve o QR / copia e cola; a tela consulta até o pagamento cair.
 * - Cartão e carteiras (Apple Pay / Google Pay): o navegador cria o PaymentMethod no Stripe Elements
 *   (o número do cartão nunca passa pelo Kliq) e o backend cobra. Mensal no cartão = renovação automática.
 * - Se o banco pedir confirmação (3D Secure), a tela abre a etapa da Stripe e depois sincroniza.
 */

/** Pacote de vagas extras na equipe (cada compra é um; renovar estende o mesmo) */
export type SeatPack = {
  id: string
  quantity: number
  expiresAt: string
  /** Pago, ou vencido há menos dias que a tolerância */
  active: boolean
  inGrace: boolean
}

/** Vagas da equipe: as incluídas no plano mais as extras válidas */
export type SeatInfo = { included: number; extra: number; limit: number; packs: SeatPack[] }

export type BillingStatus = {
  /** Pagamentos ligados no servidor (STRIPE_SECRET_KEY configurada) */
  enabled: boolean
  plan: PlanId | null
  period: BillingPeriod | null
  expiresAt: string | null
  /** Pago (ou dentro da tolerância depois do vencimento) */
  active: boolean
  inGrace: boolean
  autoRenew: boolean
  /** Tem assinatura recorrente no cartão (dá para religar a renovação) */
  subscription: boolean
  seats: SeatInfo
}

export type CheckoutRequest = { plan: PlanId; period: BillingPeriod; method: PaymentMethod; paymentMethodId?: string }

export type PixCharge = { copyPaste: string; imageUrl: string | null; expiresAt: string; testUrl: string | null }

export type CheckoutResult =
  | { id: string; status: 'paid' | 'pending'; pix?: PixCharge }
  | { id: string; status: 'requires_action'; clientSecret: string }

export type SyncResult = { id: string; status: 'pending' | 'paid' | 'failed'; billing: BillingStatus }

/** Vagas extras: compra nova (quantity) ou renovação de um pacote (packId), por 1 ou 12 meses */
export type SeatsCheckoutRequest = { quantity?: number; packId?: string; period: BillingPeriod; method: PaymentMethod; paymentMethodId?: string }

export const checkoutSeats = (req: SeatsCheckoutRequest) => api<CheckoutResult>('/billing/seats/checkout', { method: 'POST', json: req })

export const checkout = (req: CheckoutRequest) => api<CheckoutResult>('/billing/checkout', { method: 'POST', json: req })

export async function syncPayment(id: string) {
  const res = await api<SyncResult>(`/billing/payments/${id}/sync`, { method: 'POST' })
  setBillingStatus(res.billing)
  return res
}

export async function setAutoRenew(on: boolean) {
  const res = await api<BillingStatus>(`/billing/auto-renew/${on ? 'resume' : 'cancel'}`, { method: 'POST' })
  setBillingStatus(res)
  return res
}

/* ---------- Estado compartilhado (tela de assinatura e bloqueio por plano) ---------- */

let current: BillingStatus | null = null
const listeners = new Set<() => void>()

export function setBillingStatus(s: BillingStatus | null) {
  current = s
  listeners.forEach((l) => l())
}

export async function refreshBilling() {
  setBillingStatus(await api<BillingStatus>('/billing/status'))
}

/** Status da assinatura. Com `load`, busca no servidor ao montar (null enquanto carrega). */
export function useBillingStatus(load = true) {
  const status = useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l) } },
    () => current,
  )
  useEffect(() => {
    if (load) refreshBilling().catch(() => { /* sem conexão: a tela segue sem o status */ })
  }, [load])
  return status
}
