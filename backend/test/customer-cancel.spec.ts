import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { normalizeCode } from '../src/public/public.controller';
import { PrismaService } from '../src/prisma/prisma.service';
import { createApp, customer, dateIn, registerAccount, setupShop } from './helpers';

type Slot = { time: string; available: boolean };

describe('Cancelamento pelo cliente', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  beforeAll(async () => {
    ({ app, prisma } = await createApp());
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  async function book(days = 2, time = '10:00') {
    const acc = await registerAccount(app);
    const { service } = await setupShop(acc);
    const date = dateIn(days);
    const appt = (await http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date, time, ...customer() }).expect(201)).body;
    const base = `/api/public/${acc.slug}/appointments/${appt.id}`;
    return { acc, service, date, appt, base };
  }

  it('normaliza o código digitado', () => {
    expect(normalizeCode('kq-7h2px')).toBe('KQ-7H2PX');
    expect(normalizeCode(' KQ 7H2PX ')).toBe('KQ-7H2PX');
    expect(normalizeCode('7h2px')).toBe('KQ-7H2PX');
  });

  it('confere o código, mostra o agendamento sem dados de contato e cancela', async () => {
    const { acc, service, date, appt, base } = await book();
    expect(appt.establishment.slug).toBe(acc.slug);

    const view = (await http().post(`${base}/lookup`).send({ code: appt.code.toLowerCase() }).expect(200)).body;
    expect(view).toMatchObject({ id: appt.id, status: 'CONFIRMED', canCancel: true, customerFirstName: 'Cliente', start: '10:00' });
    expect(view.customerPhone).toBeUndefined();
    expect(view.customerEmail).toBeUndefined();

    const done = (await http().post(`${base}/cancel`).send({ code: appt.code.slice(3) }).expect(200)).body;
    expect(done).toMatchObject({ status: 'CANCELLED', cancelledByCustomer: true, canCancel: false });

    // o horário volta a ficar livre e o dono vê quem cancelou
    const slots: Slot[] = (await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${date}`)).body;
    expect(slots.find((s) => s.time === '10:00')?.available).toBe(true);
    const list = (await acc.get(`/api/appointments?from=${date}&to=${date}`).expect(200)).body;
    expect(list[0]).toMatchObject({ status: 'CANCELLED', cancelledByCustomer: true });

    // cancelar de novo não quebra nada
    await http().post(`${base}/cancel`).send({ code: appt.code }).expect(200);
  });

  it('recusa código errado, link de outro estabelecimento e id inválido sem revelar nada', async () => {
    const { appt, base } = await book();
    const other = await registerAccount(app);

    const wrong = await http().post(`${base}/lookup`).send({ code: 'KQ-ZZZZZ' }).expect(404);
    expect(wrong.body.message).toMatch(/Confira o código/);
    await http().post(`/api/public/${other.slug}/appointments/${appt.id}/cancel`).send({ code: appt.code }).expect(404);
    await http().post(`/api/public/${other.slug}/appointments/nao-e-uuid/lookup`).send({ code: appt.code }).expect(400);
    await http().post(`${base}/lookup`).send({}).expect(400);
  });

  it('trava o link depois de muitas tentativas erradas', async () => {
    const { appt, base } = await book();
    await prisma.appointment.update({ where: { id: appt.id }, data: { cancelAttempts: 9 } });
    await http().post(`${base}/cancel`).send({ code: 'KQ-AAAAA' }).expect(404);
    const locked = await http().post(`${base}/cancel`).send({ code: appt.code }).expect(429);
    expect(locked.body.message).toMatch(/Muitas tentativas/);
    expect((await prisma.appointment.findUnique({ where: { id: appt.id } }))?.status).toBe('CONFIRMED');
  });

  it('não cancela um horário que já passou', async () => {
    const { appt, base } = await book();
    await prisma.appointment.update({ where: { id: appt.id }, data: { date: dateIn(-1) } });
    const view = (await http().post(`${base}/lookup`).send({ code: appt.code }).expect(200)).body;
    expect(view.canCancel).toBe(false);
    const res = await http().post(`${base}/cancel`).send({ code: appt.code }).expect(409);
    expect(res.body.message).toMatch(/já passou/);
  });
});
