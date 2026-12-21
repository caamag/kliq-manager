import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { addMonths, chargeCents } from '../src/billing/plans';
import { PrismaService } from '../src/prisma/prisma.service';
import { fakeStripe, WEBHOOK_SECRET, type FakeStripe } from './fake-stripe';
import { createApp, registerAccount, setupShop, type Account } from './helpers';

const DAY = 86_400_000;
const near = (a: string | Date | null, b: Date, toleranceMs = 60_000) => Math.abs(new Date(a!).getTime() - b.getTime()) < toleranceMs;

describe('Assinatura do Kliq (Stripe)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let fake: FakeStripe;

  beforeAll(async () => {
    process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
    fake = fakeStripe();
    ({ app, prisma } = await createApp({ stripe: fake.stripe }));
  });
  afterAll(async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    await app.close();
  });
  beforeEach(() => {
    fake.state.card = 'ok';
  });

  const stripeIdOf = async (paymentId: string) => (await prisma.billingPayment.findUniqueOrThrow({ where: { id: paymentId } })).stripeId;
  const sendEvent = (type: string, object: object) => {
    const { payload, signature } = fake.event(type, object);
    return request(app.getHttpServer()).post('/api/billing/webhook').set('Content-Type', 'application/json').set('stripe-signature', signature).send(payload);
  };
  const status = async (acc: Account) => (await acc.get('/api/billing/status').expect(200)).body;
  const card = (plan: string, period: string, method = 'card') => ({ plan, period, method, paymentMethodId: 'pm_card_visa' });

  it('conta nova começa sem plano', async () => {
    const acc = await registerAccount(app);
    expect(await status(acc)).toEqual({
      enabled: true, plan: null, period: null, expiresAt: null, active: false, inGrace: false, autoRenew: false, subscription: false,
      seats: { included: 5, extra: 0, limit: 5, packs: [] },
    });
  });

  it('Pix: gera o QR, fica pendente e ativa o plano quando o pagamento cai', async () => {
    const acc = await registerAccount(app);
    const res = (await acc.post('/api/billing/checkout', { plan: 'standard', period: 'monthly', method: 'pix' }).expect(201)).body;
    expect(res).toMatchObject({ status: 'pending', pix: { copyPaste: expect.stringContaining('pix'), imageUrl: expect.any(String), testUrl: expect.any(String) } });
    expect(new Date(res.pix.expiresAt).getTime()).toBeGreaterThan(Date.now());

    const pi = fake.state.intents.get(await stripeIdOf(res.id));
    expect(pi.amount).toBe(chargeCents('standard', 'monthly'));

    // Ainda não pagou
    expect((await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body).toMatchObject({ status: 'pending', billing: { active: false } });

    fake.pay(pi.id);
    const synced = (await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body;
    expect(synced).toMatchObject({ status: 'paid', billing: { active: true, plan: 'standard', period: 'monthly', autoRenew: false, inGrace: false } });
    expect(near(synced.billing.expiresAt, addMonths(new Date(), 1))).toBe(true);

    // Sincronizar de novo não estende outra vez
    const again = (await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body;
    expect(again.billing.expiresAt).toBe(synced.billing.expiresAt);

    // O cliente do Stripe é criado uma vez por conta
    await acc.post('/api/billing/checkout', { plan: 'standard', period: 'monthly', method: 'pix' }).expect(201);
    expect(fake.state.customers.filter((c) => c.metadata.establishmentId === acc.id)).toHaveLength(1);
  });

  it('webhook: confirma o Pix uma vez só e recusa assinatura inválida', async () => {
    const acc = await registerAccount(app);
    const res = (await acc.post('/api/billing/checkout', { plan: 'pro', period: 'annual', method: 'pix' }).expect(201)).body;
    const pi = { id: await stripeIdOf(res.id), object: 'payment_intent' };

    await sendEvent('payment_intent.succeeded', pi).expect(200, { received: true });
    const first = await status(acc);
    expect(first).toMatchObject({ active: true, plan: 'pro', period: 'annual' });
    expect(near(first.expiresAt, addMonths(new Date(), 12))).toBe(true);

    await sendEvent('payment_intent.succeeded', pi).expect(200);
    expect((await status(acc)).expiresAt).toBe(first.expiresAt);

    // Evento de algo que não é do Kliq: ignorado
    await sendEvent('payment_intent.succeeded', { id: 'pi_de_outro_sistema' }).expect(200);
    await sendEvent('charge.refunded', { id: 'ch_1' }).expect(200);

    await request(app.getHttpServer()).post('/api/billing/webhook').set('stripe-signature', 't=1,v1=falsa').send({ type: 'x' }).expect(400);
    await request(app.getHttpServer()).post('/api/billing/webhook').send({ type: 'x' }).expect(400);
  });

  it('webhook: Pix vencido ou recusado marca a cobrança como falha', async () => {
    const acc = await registerAccount(app);
    const res = (await acc.post('/api/billing/checkout', { plan: 'standard', period: 'monthly', method: 'pix' }).expect(201)).body;
    const stripeId = await stripeIdOf(res.id);
    await sendEvent('payment_intent.payment_failed', { id: stripeId }).expect(200);
    expect((await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body).toMatchObject({ status: 'failed', billing: { active: false } });
    // Depois de falhar, um sucesso tardio ainda vale (o dinheiro entrou)
    await sendEvent('payment_intent.succeeded', { id: stripeId }).expect(200);
    expect((await status(acc)).active).toBe(true);
  });

  it('sync: Pix expirado no Stripe vira falha', async () => {
    const acc = await registerAccount(app);
    const res = (await acc.post('/api/billing/checkout', { plan: 'standard', period: 'monthly', method: 'pix' }).expect(201)).body;
    const pi = fake.state.intents.get(await stripeIdOf(res.id));
    pi.status = 'requires_payment_method';
    pi.last_payment_error = { code: 'payment_intent_payment_attempt_expired' };
    expect((await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body.status).toBe('failed');
  });

  it('anual no cartão: cobra à vista e libera 12 meses; comprar de novo soma ao vencimento', async () => {
    const acc = await registerAccount(app);
    const res = (await acc.post('/api/billing/checkout', card('pro', 'annual')).expect(201)).body;
    expect(res.status).toBe('paid');
    expect(fake.state.intents.get(await stripeIdOf(res.id)).amount).toBe(chargeCents('pro', 'annual'));
    const first = await status(acc);
    expect(first).toMatchObject({ active: true, plan: 'pro', period: 'annual', autoRenew: false });
    expect(near(first.expiresAt, addMonths(new Date(), 12))).toBe(true);

    await acc.post('/api/billing/checkout', card('pro', 'annual', 'google_pay')).expect(201);
    expect(near((await status(acc)).expiresAt, addMonths(new Date(), 24))).toBe(true);

    // Trocar de plano começa a contar de hoje
    await acc.post('/api/billing/checkout', card('standard', 'annual', 'apple_pay')).expect(201);
    const changed = await status(acc);
    expect(changed.plan).toBe('standard');
    expect(near(changed.expiresAt, addMonths(new Date(), 12))).toBe(true);
  });

  it('cartão recusado e cartão com 3D Secure', async () => {
    const acc = await registerAccount(app);
    fake.state.card = 'declined';
    const declined = await acc.post('/api/billing/checkout', card('standard', 'annual')).expect(400);
    expect(declined.body.message).toBe('O pagamento foi recusado. Confira os dados ou use outro cartão.');

    fake.state.card = '3ds';
    const res = (await acc.post('/api/billing/checkout', card('standard', 'annual')).expect(201)).body;
    expect(res).toMatchObject({ status: 'requires_action', clientSecret: expect.stringContaining('_secret') });
    expect((await status(acc)).active).toBe(false);

    fake.pay(await stripeIdOf(res.id));
    expect((await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body).toMatchObject({ status: 'paid', billing: { active: true } });

    // 3D Secure que falhou
    const other = (await acc.post('/api/billing/checkout', card('standard', 'annual')).expect(201)).body;
    fake.state.intents.get(await stripeIdOf(other.id)).status = 'requires_payment_method';
    expect((await acc.post(`/api/billing/payments/${other.id}/sync`).expect(200)).body.status).toBe('failed');
  });

  it('cartão: intenção recusada sem exceção e erro inesperado do Stripe', async () => {
    const acc = await registerAccount(app);
    const create = fake.stripe.paymentIntents.create;
    try {
      fake.stripe.paymentIntents.create = async () => ({ id: 'pi_recusado', status: 'requires_payment_method' });
      await acc.post('/api/billing/checkout', card('standard', 'annual')).expect(400);
      const p = await prisma.billingPayment.findUniqueOrThrow({ where: { stripeId: 'pi_recusado' } });
      expect(p.status).toBe('failed');

      fake.stripe.paymentIntents.create = async () => ({ id: 'pi_processando', status: 'processing' });
      expect((await acc.post('/api/billing/checkout', card('standard', 'annual')).expect(201)).body.status).toBe('pending');

      fake.stripe.paymentIntents.create = async () => { throw Object.assign(new Error('boom'), { type: 'StripeAPIError' }); };
      const res = await acc.post('/api/billing/checkout', card('standard', 'annual')).expect(502);
      expect(res.body.message).toBe('Não foi possível processar o pagamento. Tente novamente.');
      await acc.post('/api/billing/checkout', { plan: 'standard', period: 'annual', method: 'pix' }).expect(502);

      fake.stripe.paymentIntents.create = async () => ({ id: 'pi_sem_qr', status: 'requires_action', next_action: null });
      const noQr = await acc.post('/api/billing/checkout', { plan: 'standard', period: 'annual', method: 'pix' }).expect(502);
      expect(noQr.body.message).toBe('Não foi possível gerar o Pix. Tente novamente.');
    } finally {
      fake.stripe.paymentIntents.create = create;
    }
  });

  it('mensal no cartão: assinatura recorrente, renovação, cancelamento e retomada', async () => {
    const acc = await registerAccount(app);
    const res = (await acc.post('/api/billing/checkout', card('pro', 'monthly')).expect(201)).body;
    expect(res.status).toBe('paid');
    const subId = await stripeIdOf(res.id);
    const sub = fake.state.subs.get(subId);
    const price = fake.state.prices.find((p) => p.id === sub.items[0].price);
    expect(price).toMatchObject({ unit_amount: chargeCents('pro', 'monthly'), currency: 'brl', recurring: { interval: 'month' }, lookup_key: 'kliq_pro_monthly' });

    const st = await status(acc);
    expect(st).toMatchObject({ active: true, plan: 'pro', period: 'monthly', autoRenew: true, subscription: true });
    expect(near(st.expiresAt, new Date(Date.now() + 30 * DAY))).toBe(true);

    // O mesmo evento da 1ª cobrança (subscription_create) não duplica
    await sendEvent('invoice.paid', fake.invoiceFor(subId, 'subscription_create')).expect(200);
    expect(await prisma.billingPayment.count({ where: { establishmentId: acc.id } })).toBe(1);

    // Renovação do mês seguinte
    const renewal = fake.invoiceFor(subId, 'subscription_cycle', { days: 60 });
    await sendEvent('invoice.paid', renewal).expect(200);
    await sendEvent('invoice.paid', renewal).expect(200);
    expect(near((await status(acc)).expiresAt, new Date(Date.now() + 60 * DAY))).toBe(true);
    const payments = await prisma.billingPayment.findMany({ where: { establishmentId: acc.id }, orderBy: { createdAt: 'asc' } });
    expect(payments.map((p) => [p.kind, p.status])).toEqual([['subscription', 'paid'], ['renewal', 'paid']]);

    // Desliga e religa a renovação
    expect((await acc.post('/api/billing/auto-renew/cancel').expect(200)).body).toMatchObject({ autoRenew: false, active: true });
    expect(sub.cancel_at_period_end).toBe(true);
    expect((await acc.post('/api/billing/auto-renew/resume').expect(200)).body.autoRenew).toBe(true);
    expect(sub.cancel_at_period_end).toBe(false);

    // Alteração feita pelo painel do Stripe
    await sendEvent('customer.subscription.updated', { id: subId, status: 'active', cancel_at_period_end: true }).expect(200);
    expect((await status(acc)).autoRenew).toBe(false);
    await sendEvent('customer.subscription.updated', { id: subId, status: 'active', cancel_at_period_end: false }).expect(200);
    expect((await status(acc)).autoRenew).toBe(true);

    // Pagar o anual no Pix encerra a assinatura mensal do cartão
    const pix = (await acc.post('/api/billing/checkout', { plan: 'pro', period: 'annual', method: 'pix' }).expect(201)).body;
    fake.pay(await stripeIdOf(pix.id));
    await acc.post(`/api/billing/payments/${pix.id}/sync`).expect(200);
    expect(fake.state.canceled).toContain(subId);
    expect(await status(acc)).toMatchObject({ autoRenew: false, period: 'annual' });
    await acc.post('/api/billing/auto-renew/cancel').expect(400);
  });

  it('mensal: assinatura encerrada no Stripe e renovação de conta desconhecida', async () => {
    const acc = await registerAccount(app);
    const res = (await acc.post('/api/billing/checkout', card('standard', 'monthly')).expect(201)).body;
    const subId = await stripeIdOf(res.id);
    await sendEvent('customer.subscription.deleted', { id: subId, status: 'canceled' }).expect(200);
    expect(await status(acc)).toMatchObject({ autoRenew: false, active: true });
    // Renovação de uma assinatura que não é de ninguém / fatura avulsa: ignoradas
    await sendEvent('invoice.paid', fake.invoiceFor('sub_inexistente', 'subscription_cycle')).expect(200);
    await sendEvent('invoice.paid', { id: 'in_avulsa', billing_reason: 'manual', parent: null, lines: { data: [] } }).expect(200);
  });

  it('mensal com 3D Secure e mensal recusada', async () => {
    const acc = await registerAccount(app);
    fake.state.card = '3ds';
    const res = (await acc.post('/api/billing/checkout', card('standard', 'monthly')).expect(201)).body;
    expect(res).toMatchObject({ status: 'requires_action', clientSecret: expect.stringContaining('_secret') });
    const subId = await stripeIdOf(res.id);
    expect((await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body.status).toBe('pending');

    fake.activate(subId);
    expect((await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body).toMatchObject({ status: 'paid', billing: { autoRenew: true } });

    // Recusado ao salvar o cartão
    fake.state.card = 'declined';
    await acc.post('/api/billing/checkout', card('pro', 'monthly')).expect(400);

    // Recusado na 1ª fatura: a assinatura incompleta é cancelada
    fake.state.card = '3ds';
    const res2 = (await acc.post('/api/billing/checkout', card('pro', 'monthly')).expect(201)).body;
    const sub2 = await stripeIdOf(res2.id);
    fake.state.subs.get(sub2).status = 'incomplete_expired';
    expect((await acc.post(`/api/billing/payments/${res2.id}/sync`).expect(200)).body.status).toBe('failed');

    const create = fake.stripe.subscriptions.create;
    try {
      fake.stripe.subscriptions.create = async (params: { metadata: object }) => {
        const sub = await create(params);
        fake.state.intents.get(sub.latest_invoice.payments.data[0].payment.payment_intent).status = 'requires_payment_method';
        return sub;
      };
      await acc.post('/api/billing/checkout', card('pro', 'monthly')).expect(400);
      expect(fake.state.canceled.length).toBeGreaterThan(0);
    } finally {
      fake.stripe.subscriptions.create = create;
    }
  });

  it('atualiza o preço no Stripe quando o valor do plano muda', async () => {
    const f = fakeStripe();
    f.state.prices.push({ id: 'price_antigo', active: true, lookup_key: 'kliq_standard_monthly', unit_amount: 3999, currency: 'brl', product: 'prod_antigo' });
    const { app: app2 } = await createApp({ stripe: f.stripe });
    try {
      const acc = await registerAccount(app2);
      await acc.post('/api/billing/checkout', card('standard', 'monthly')).expect(201);
      await acc.post('/api/billing/checkout', card('standard', 'monthly')).expect(201);
      const current = f.state.prices.filter((p) => p.lookup_key === 'kliq_standard_monthly');
      expect(current).toHaveLength(1);
      expect(current[0]).toMatchObject({ product: 'prod_antigo', unit_amount: chargeCents('standard', 'monthly') });
      expect(f.state.products).toHaveLength(0);
    } finally {
      await app2.close();
    }
  });

  it('tolerância: o acesso continua por alguns dias depois do vencimento', async () => {
    const acc = await registerAccount(app);
    await prisma.establishment.update({ where: { id: acc.id }, data: { plan: 'standard', billingPeriod: 'monthly', planExpiresAt: new Date(Date.now() - DAY) } });
    expect(await status(acc)).toMatchObject({ active: true, inGrace: true });
    await prisma.establishment.update({ where: { id: acc.id }, data: { planExpiresAt: new Date(Date.now() - 4 * DAY) } });
    expect(await status(acc)).toMatchObject({ active: false, inGrace: false, plan: 'standard' });

    process.env.BILLING_GRACE_DAYS = '10';
    try {
      expect((await status(acc)).active).toBe(true);
      process.env.BILLING_GRACE_DAYS = 'abc';
      expect((await status(acc)).active).toBe(false);
    } finally {
      delete process.env.BILLING_GRACE_DAYS;
    }
  });

  it('valida o pedido e protege pagamentos de outras contas', async () => {
    const a = await registerAccount(app);
    const b = await registerAccount(app);
    await a.post('/api/billing/checkout', { plan: 'gold', period: 'monthly', method: 'pix' }).expect(400);
    await a.post('/api/billing/checkout', { plan: 'pro', period: 'weekly', method: 'pix' }).expect(400);
    await a.post('/api/billing/checkout', { plan: 'pro', period: 'monthly', method: 'boleto' }).expect(400);
    const noCard = await a.post('/api/billing/checkout', { plan: 'pro', period: 'monthly', method: 'card' }).expect(400);
    expect(noCard.body.message).toContain('Informe o cartão.');
    await a.post('/api/billing/checkout', { plan: 'pro', period: 'monthly', method: 'card', paymentMethodId: 'tok_123' }).expect(400);

    const res = (await a.post('/api/billing/checkout', { plan: 'pro', period: 'monthly', method: 'pix' }).expect(201)).body;
    await b.post(`/api/billing/payments/${res.id}/sync`).expect(404);
    await a.post('/api/billing/payments/nao-e-uuid/sync').expect(404);
    await a.post('/api/billing/payments/00000000-0000-4000-8000-000000000000/sync').expect(404);
  });

  it('profissional vê o plano, mas não paga nem muda a assinatura', async () => {
    const acc = await registerAccount(app);
    const { pros } = await setupShop(acc);
    const login = (await request(app.getHttpServer()).post('/api/auth/login').send({ email: pros[0].email, password: 'senha-do-pro-1' }).expect(200)).body;
    const as = (r: request.Test) => r.set('Authorization', `Bearer ${login.token}`);
    await as(request(app.getHttpServer()).get('/api/billing/status')).expect(200);
    await as(request(app.getHttpServer()).post('/api/billing/checkout')).send({ plan: 'pro', period: 'monthly', method: 'pix' }).expect(403);
    await as(request(app.getHttpServer()).post('/api/billing/auto-renew/cancel')).expect(403);
    await request(app.getHttpServer()).get('/api/billing/status').expect(401);
  });

  it('sem chave do Stripe, o resto funciona e a cobrança avisa que está indisponível', async () => {
    const { app: off } = await createApp({ stripe: null });
    try {
      const acc = await registerAccount(off);
      expect((await acc.get('/api/billing/status').expect(200)).body).toMatchObject({ enabled: false, active: false });
      const res = await acc.post('/api/billing/checkout', { plan: 'pro', period: 'monthly', method: 'pix' }).expect(503);
      expect(res.body.message).toBe('Pagamentos indisponíveis no momento.');
      await request(off.getHttpServer()).post('/api/billing/webhook').send({}).expect(503);
    } finally {
      await off.close();
    }
  });

  it('webhook sem o segredo configurado responde 503', async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    try {
      const res = await sendEvent('payment_intent.succeeded', { id: 'pi_x' }).expect(503);
      expect(res.body.message).toBe('Webhook do Stripe não configurado.');
    } finally {
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
    }
  });

  it('addMonths respeita o fim do mês', () => {
    expect(addMonths(new Date('2027-01-31T12:00:00Z'), 1).toISOString()).toBe('2027-02-28T12:00:00.000Z');
    expect(addMonths(new Date('2028-01-31T12:00:00Z'), 1).toISOString()).toBe('2028-02-29T12:00:00.000Z');
    expect(addMonths(new Date('2027-03-15T08:00:00Z'), 12).toISOString()).toBe('2028-03-15T08:00:00.000Z');
  });
});
