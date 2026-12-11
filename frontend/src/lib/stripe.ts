import { loadStripe, type Stripe } from '@stripe/stripe-js'

/**
 * Stripe no navegador. A chave publicável (pk_…) é pública; a secreta fica só no backend.
 * O script da Stripe (js.stripe.com) só é baixado quando a tela de pagamento abre.
 */
const KEY = (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined)?.trim() || null

export const stripeConfigured = !!KEY
/** Chave de teste: cartões de teste, Pix simulado, nada é cobrado */
export const stripeTestMode = !!KEY?.startsWith('pk_test_')

let promise: Promise<Stripe | null> | null = null
export function getStripe() {
  if (!KEY) return Promise.resolve(null)
  return (promise ??= loadStripe(KEY))
}
