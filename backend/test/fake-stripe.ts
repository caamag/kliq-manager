/* eslint-disable @typescript-eslint/no-explicit-any */
import Stripe from 'stripe';

/** Só para assinar/conferir webhooks (não faz chamadas de rede) */
const real = new Stripe('sk_test_kliq_fake');
export const WEBHOOK_SECRET = 'whsec_test_kliq';

export type CardOutcome = 'ok' | 'declined' | '3ds';

/**
 * Stripe falso, em memória, com o formato da API usada pelo BillingService.
 * `card` define o resultado da próxima cobrança no cartão.
 */
export function fakeStripe() {
  let seq = 0;
  // Prefixo aleatório: cada falso gera ids diferentes (o banco de teste é compartilhado)
  const tag = Math.random().toString(36).slice(2, 8);
  const id = (prefix: string) => `${prefix}_${tag}${(++seq).toString().padStart(6, '0')}`;
  const now = () => Math.floor(Date.now() / 1000);
  const cardError = () => Object.assign(new Error('Your card was declined.'), { type: 'StripeCardError' });

  const state = {
    card: 'ok' as CardOutcome,
    customers: [] as any[],
    products: [] as any[],
    prices: [] as any[],
    intents: new Map<string, any>(),
    subs: new Map<string, any>(),
    canceled: [] as string[],
  };

  function invoiceFor(subscription: string, reason: string, opts: { paid?: boolean; pi?: string; days?: number } = {}) {
    return {
      id: id('in'),
      billing_reason: reason,
      status: opts.paid === false ? 'open' : 'paid',
      amount_paid: 4499,
      parent: { type: 'subscription_details', subscription_details: { subscription } },
      lines: { data: [{ period: { start: now(), end: now() + (opts.days ?? 30) * 86400 } }] },
      confirmation_secret: { type: 'payment_intent', client_secret: `${opts.pi ?? 'pi'}_secret` },
      payments: { data: opts.pi ? [{ payment: { type: 'payment_intent', payment_intent: opts.pi } }] : [] },
    };
  }

  function intent(status: string, extra: object = {}) {
    const pid = id('pi');
    const pi = { id: pid, object: 'payment_intent', status, client_secret: `${pid}_secret`, livemode: false, last_payment_error: null, ...extra };
    state.intents.set(pid, pi);
    return pi;
  }

  const stripe: any = {
    customers: {
      create: async (params: any) => {
        const c = { id: id('cus'), ...params };
        state.customers.push(c);
        return c;
      },
    },
    paymentMethods: {
      attach: async (pm: string, { customer }: { customer: string }) => {
        if (state.card === 'declined') throw cardError();
        return { id: pm, customer };
      },
    },
    products: {
      create: async (params: any) => {
        const p = { id: id('prod'), ...params };
        state.products.push(p);
        return p;
      },
    },
    prices: {
      list: async ({ lookup_keys }: { lookup_keys: string[] }) => ({
        data: state.prices.filter((p) => p.active && lookup_keys.includes(p.lookup_key)),
      }),
      create: async (params: any) => {
        if (params.transfer_lookup_key) for (const p of state.prices) if (p.lookup_key === params.lookup_key) p.lookup_key = null;
        const { transfer_lookup_key: _t, ...rest } = params;
        const p = { id: id('price'), active: true, ...rest };
        state.prices.push(p);
        return p;
      },
    },
    paymentIntents: {
      create: async (params: any) => {
        if (params.payment_method_data?.type === 'pix') {
          return intent('requires_action', {
            amount: params.amount,
            next_action: {
              type: 'pix_display_qr_code',
              pix_display_qr_code: {
                data: '00020101021226pix-copia-e-cola-de-teste',
                image_url_png: 'https://qr.stripe.test/pix.png',
                expires_at: now() + 3600,
                hosted_instructions_url: 'https://payments.stripe.test/qr/instructions',
              },
            },
          });
        }
        if (state.card === 'declined') throw cardError();
        return intent(state.card === '3ds' ? 'requires_action' : 'succeeded', { amount: params.amount });
      },
      retrieve: async (pid: string) => state.intents.get(pid),
    },
    subscriptions: {
      create: async (params: any) => {
        const sid = id('sub');
        const needs3ds = state.card === '3ds';
        const pi = intent(needs3ds ? 'requires_action' : 'succeeded');
        const sub = {
          id: sid,
          object: 'subscription',
          status: needs3ds ? 'incomplete' : 'active',
          cancel_at_period_end: false,
          metadata: params.metadata,
          items: params.items,
          latest_invoice: invoiceFor(sid, 'subscription_create', { paid: !needs3ds, pi: pi.id }),
        };
        state.subs.set(sid, sub);
        return sub;
      },
      retrieve: async (sid: string) => state.subs.get(sid),
      update: async (sid: string, params: any) => Object.assign(state.subs.get(sid), params),
      cancel: async (sid: string) => {
        state.canceled.push(sid);
        const sub = state.subs.get(sid);
        if (sub) sub.status = 'canceled';
        return sub;
      },
    },
    webhooks: real.webhooks,
  };

  return {
    stripe,
    state,
    invoiceFor,
    /** O cliente pagou: Pix compensado ou 3D Secure concluído */
    pay(pid: string) {
      state.intents.get(pid).status = 'succeeded';
    },
    /** A assinatura incompleta foi confirmada (3D Secure) */
    activate(sid: string) {
      const sub = state.subs.get(sid);
      sub.status = 'active';
      sub.latest_invoice = invoiceFor(sid, 'subscription_create');
    },
    /** Evento de webhook assinado com WEBHOOK_SECRET */
    event(type: string, object: object) {
      const payload = JSON.stringify({ id: id('evt'), object: 'event', type, data: { object } });
      return { payload, signature: real.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET }) };
    },
  };
}

export type FakeStripe = ReturnType<typeof fakeStripe>;
