import Stripe from 'stripe';

/** Token de injeção do cliente Stripe. Nos testes, é trocado por um falso (sem rede). */
export const STRIPE = Symbol('STRIPE');

/** Sem STRIPE_SECRET_KEY, os pagamentos ficam desligados (o resto do Kliq funciona normalmente) */
export const stripeProvider = {
  provide: STRIPE,
  useFactory: (): Stripe | null => {
    const key = process.env.STRIPE_SECRET_KEY?.trim();
    return key ? new Stripe(key, { appInfo: { name: 'kliq-manager' } }) : null;
  },
};
