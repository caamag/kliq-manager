import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { addMonths, SEAT_ANNUAL_CENTS, SEAT_MONTHLY_CENTS, seatChargeCents } from '../src/billing/plans';
import { PrismaService } from '../src/prisma/prisma.service';
import { fakeStripe, WEBHOOK_SECRET, type FakeStripe } from './fake-stripe';
import { createApp, customer, dateIn, proAccess, registerAccount, setupShop, type Account } from './helpers';

const DAY = 86_400_000;
const near = (a: string | Date | null, b: Date, toleranceMs = 60_000) => Math.abs(new Date(a!).getTime() - b.getTime()) < toleranceMs;

describe('Vagas extras na equipe', () => {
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

  const http = () => request(app.getHttpServer());
  const seats = async (acc: Account) => (await acc.get('/api/billing/status').expect(200)).body.seats;
  const stripeIdOf = async (paymentId: string) => (await prisma.billingPayment.findUniqueOrThrow({ where: { id: paymentId } })).stripeId;
  const addPro = (acc: Account, name: string, serviceIds: string[] = []) =>
    acc.post('/api/professionals', { name, ...proAccess(), serviceIds, shifts: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: '09:00', end: '18:00' })) });
  const buyByCard = async (acc: Account, body: object) => (await acc.post('/api/billing/seats/checkout', { method: 'card', paymentMethodId: 'pm_card_visa', ...body }).expect(201)).body;

  it('preço: R$ 8,99 por mês ou R$ 94,93 por ano (12% de desconto) por vaga', () => {
    expect(SEAT_MONTHLY_CENTS).toBe(899);
    expect(SEAT_ANNUAL_CENTS).toBe(9493);
    expect(seatChargeCents(3, 'monthly')).toBe(2697);
    expect(seatChargeCents(2, 'annual')).toBe(18986);
  });

  it('Pix: as vagas valem quando o pagamento cai e liberam mais profissionais', async () => {
    const acc = await registerAccount(app);
    await setupShop(acc, { pros: 5 });
    const blocked = await addPro(acc, 'Sexto').expect(400);
    expect(blocked.body.message).toContain('5 profissionais');

    const res = (await acc.post('/api/billing/seats/checkout', { quantity: 2, period: 'monthly', method: 'pix' }).expect(201)).body;
    expect(res).toMatchObject({ status: 'pending', pix: { copyPaste: expect.any(String) } });
    const pi = fake.state.intents.get(await stripeIdOf(res.id));
    expect(pi.amount).toBe(2 * 899);
    expect(await seats(acc)).toMatchObject({ extra: 0, limit: 5 });

    fake.pay(pi.id);
    const synced = (await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200)).body;
    expect(synced).toMatchObject({ status: 'paid', billing: { plan: null, seats: { included: 5, extra: 2, limit: 7 } } });
    const pack = synced.billing.seats.packs[0];
    expect(pack).toMatchObject({ quantity: 2, active: true, inGrace: false });
    expect(near(pack.expiresAt, addMonths(new Date(), 1))).toBe(true);

    // Sincronizar de novo não cria outro pacote
    await acc.post(`/api/billing/payments/${res.id}/sync`).expect(200);
    expect((await seats(acc)).packs).toHaveLength(1);

    await addPro(acc, 'Sexto').expect(201);
    await addPro(acc, 'Sétimo').expect(201);
    const full = await addPro(acc, 'Oitavo').expect(400);
    expect(full.body.message).toContain('7 profissionais');
  });

  it('cartão anual: paga na hora, e o webhook repetido não duplica', async () => {
    const acc = await registerAccount(app);
    const res = await buyByCard(acc, { quantity: 3, period: 'annual' });
    expect(res.status).toBe('paid');
    const stripeId = await stripeIdOf(res.id);
    expect(fake.state.intents.get(stripeId).amount).toBe(3 * 9493);

    await http().post('/api/billing/webhook'); // sem assinatura: ignorado (400), nada muda
    const { payload, signature } = fake.event('payment_intent.succeeded', { id: stripeId });
    await http().post('/api/billing/webhook').set('Content-Type', 'application/json').set('stripe-signature', signature).send(payload).expect(200);

    const s = await seats(acc);
    expect(s).toMatchObject({ extra: 3, limit: 8 });
    expect(s.packs).toHaveLength(1);
    expect(near(s.packs[0].expiresAt, addMonths(new Date(), 12))).toBe(true);
    // Vagas não mexem no plano
    expect((await acc.get('/api/billing/status')).body).toMatchObject({ plan: null, active: false });
  });

  it('webhook confirma o Pix das vagas', async () => {
    const acc = await registerAccount(app);
    const res = (await acc.post('/api/billing/seats/checkout', { quantity: 1, period: 'annual', method: 'pix' }).expect(201)).body;
    const { payload, signature } = fake.event('payment_intent.succeeded', { id: await stripeIdOf(res.id) });
    await http().post('/api/billing/webhook').set('Content-Type', 'application/json').set('stripe-signature', signature).send(payload).expect(200);
    expect(await seats(acc)).toMatchObject({ extra: 1, limit: 6 });
  });

  it('renovar estende o mesmo pacote a partir do vencimento atual', async () => {
    const acc = await registerAccount(app);
    await buyByCard(acc, { quantity: 2, period: 'monthly' });
    const [pack] = (await seats(acc)).packs;

    const renewed = await buyByCard(acc, { packId: pack.id, period: 'annual' });
    expect(fake.state.intents.get(await stripeIdOf(renewed.id)).amount).toBe(2 * 9493);
    const after = await seats(acc);
    expect(after.packs).toHaveLength(1);
    expect(after).toMatchObject({ extra: 2, limit: 7 });
    expect(near(after.packs[0].expiresAt, addMonths(new Date(pack.expiresAt), 12))).toBe(true);

    // Pacote vencido: renova a partir de hoje
    await prisma.seatPack.update({ where: { id: pack.id }, data: { expiresAt: new Date(Date.now() - 30 * DAY) } });
    await buyByCard(acc, { packId: pack.id, period: 'monthly' });
    expect(near((await seats(acc)).packs[0].expiresAt, addMonths(new Date(), 1))).toBe(true);

    // Pacote de outra conta
    const other = await registerAccount(app);
    await other.post('/api/billing/seats/checkout', { packId: pack.id, period: 'monthly', method: 'pix' }).expect(404);
  });

  it('valida a compra', async () => {
    const acc = await registerAccount(app);
    const bad = (body: object) => acc.post('/api/billing/seats/checkout', body).expect(400);
    await bad({ period: 'monthly', method: 'pix' });
    await bad({ quantity: 0, period: 'monthly', method: 'pix' });
    await bad({ quantity: 21, period: 'monthly', method: 'pix' });
    await bad({ quantity: 1.5, period: 'monthly', method: 'pix' });
    await bad({ quantity: 1, period: 'semanal', method: 'pix' });
    await bad({ quantity: 1, period: 'monthly', method: 'card' });
    await bad({ packId: 'nao-e-uuid', period: 'monthly', method: 'pix' });
    await http().post('/api/billing/seats/checkout').send({ quantity: 1, period: 'monthly', method: 'pix' }).expect(401);
  });

  it('cartão recusado não cria vagas', async () => {
    const acc = await registerAccount(app);
    fake.state.card = 'declined';
    await acc.post('/api/billing/seats/checkout', { quantity: 1, period: 'monthly', method: 'card', paymentMethodId: 'pm_card_visa' }).expect(400);
    expect(await seats(acc)).toMatchObject({ extra: 0, packs: [] });
  });

  it('vagas vencidas: os profissionais além do limite saem do agendamento, mas continuam cadastrados', async () => {
    const acc = await registerAccount(app);
    const { service, pros } = await setupShop(acc, { pros: 5 });
    await buyByCard(acc, { quantity: 2, period: 'monthly' });
    const sixth = (await addPro(acc, 'Sexto', [service.id]).expect(201)).body;
    const seventh = (await addPro(acc, 'Sétimo', [service.id]).expect(201)).body;
    const date = dateIn(2);
    const publicInfo = async () => (await http().get(`/api/public/${acc.slug}`).expect(200)).body.professionals.map((p: { id: string }) => p.id);

    expect(await publicInfo()).toHaveLength(7);
    expect((await acc.get('/api/professionals').expect(200)).body.every((p: { bookable: boolean }) => p.bookable)).toBe(true);

    // Dentro da tolerância: ainda valem
    const [pack] = (await seats(acc)).packs;
    await prisma.seatPack.update({ where: { id: pack.id }, data: { expiresAt: new Date(Date.now() - DAY) } });
    expect(await seats(acc)).toMatchObject({ limit: 7, packs: [{ active: true, inGrace: true }] });
    expect(await publicInfo()).toHaveLength(7);

    // Passou a tolerância
    await prisma.seatPack.update({ where: { id: pack.id }, data: { expiresAt: new Date(Date.now() - 10 * DAY) } });
    expect(await seats(acc)).toMatchObject({ extra: 0, limit: 5, packs: [{ active: false, inGrace: false }] });
    expect((await publicInfo()).sort()).toEqual(pros.map((p) => p.id).sort());

    const list = (await acc.get('/api/professionals').expect(200)).body as { id: string; bookable: boolean }[];
    expect(list).toHaveLength(7);
    expect(list.filter((p) => !p.bookable).map((p) => p.id).sort()).toEqual([sixth.id, seventh.id].sort());

    // Horários e reserva com o profissional sem vaga
    const slots = (await http().get(`/api/public/${acc.slug}/slots`).query({ serviceId: service.id, date, professionalId: sixth.id }).expect(200)).body;
    expect(slots).toEqual([]);
    await http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, professionalId: sixth.id, date, time: '10:00', ...customer() }).expect(409);

    // "Qualquer um" só sorteia entre os que têm vaga
    // (5 com vaga no mesmo horário: a 6ª reserva não acha ninguém, mesmo com 7 cadastrados)
    const booked: string[] = [];
    for (let i = 0; i < 5; i++) {
      booked.push((await http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date, time: '11:00', ...customer(i) }).expect(201)).body.professional.id);
    }
    expect(booked.sort()).toEqual(pros.map((p) => p.id).sort());
    await http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date, time: '11:00', ...customer(9) }).expect(409);

    // Não dá para cadastrar mais ninguém
    await addPro(acc, 'Oitavo').expect(400);

    // Renovou: voltam ao agendamento
    await buyByCard(acc, { packId: pack.id, period: 'monthly' });
    expect(await publicInfo()).toHaveLength(7);
  });
});
