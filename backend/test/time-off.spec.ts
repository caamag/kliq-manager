import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp, customer, dateIn, registerAccount, setupShop } from './helpers';

type Slot = { time: string; available: boolean };

describe('Folgas avulsas', () => {
  let app: INestApplication;
  beforeAll(async () => {
    ({ app } = await createApp());
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it('marca folga, tira o profissional da agenda só naquele dia e remove', async () => {
    const acc = await registerAccount(app);
    const { service, pros } = await setupShop(acc);
    const day = dateIn(3);

    const t = (await acc.post('/api/professionals/time-off', { professionalId: pros[0].id, date: day, reason: '  Consulta médica ' }).expect(201)).body;
    expect(t).toMatchObject({ professionalId: pros[0].id, professionalName: 'Profissional 1', date: day, reason: 'Consulta médica' });

    // no dia da folga não sobra horário; no dia seguinte, a agenda segue normal
    const off: Slot[] = (await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${day}`).expect(200)).body;
    expect(off.some((s) => s.available)).toBe(false);
    const next: Slot[] = (await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${dateIn(4)}`)).body;
    expect(next.some((s) => s.available)).toBe(true);
    await http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date: day, time: '10:00', ...customer() }).expect(409);

    // lista só folgas de hoje em diante, em ordem de data
    await acc.post('/api/professionals/time-off', { professionalId: pros[0].id, date: dateIn(1) }).expect(201);
    const list = (await acc.get('/api/professionals/time-off').expect(200)).body;
    expect(list.map((x: { date: string }) => x.date)).toEqual([dateIn(1), day]);
    expect(list[0].reason).toBeNull();

    await acc.del(`/api/professionals/time-off/${t.id}`).expect(200, { deleted: true });
    const back: Slot[] = (await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${day}`)).body;
    expect(back.some((s) => s.available)).toBe(true);
  });

  it('"qualquer um" passa para quem não está de folga', async () => {
    const acc = await registerAccount(app);
    const { service, pros } = await setupShop(acc, { pros: 2 });
    const day = dateIn(2);
    await acc.post('/api/professionals/time-off', { professionalId: pros[0].id, date: day }).expect(201);
    const appt = (await http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date: day, time: '11:00', ...customer() }).expect(201)).body;
    expect(appt.professional.id).toBe(pros[1].id);
  });

  it('recusa folga repetida, no passado, com agendamentos ou de outra conta', async () => {
    const acc = await registerAccount(app);
    const other = await registerAccount(app);
    const { service, pros } = await setupShop(acc);
    const id = pros[0].id;

    await acc.post('/api/professionals/time-off', { professionalId: id, date: dateIn(5) }).expect(201);
    const dup = await acc.post('/api/professionals/time-off', { professionalId: id, date: dateIn(5) }).expect(409);
    expect(dup.body.message).toMatch(/já tem folga/);

    await acc.post('/api/professionals/time-off', { professionalId: id, date: dateIn(-1) }).expect(400);
    await acc.post('/api/professionals/time-off', { professionalId: id, date: '2026-02-31' }).expect(400);
    await acc.post('/api/professionals/time-off', { professionalId: id, date: 'amanhã' }).expect(400);

    await acc.post('/api/appointments', { serviceId: service.id, professionalId: id, date: dateIn(6), time: '10:00', ...customer() }).expect(201);
    const busy = await acc.post('/api/professionals/time-off', { professionalId: id, date: dateIn(6) }).expect(409);
    expect(busy.body.message).toMatch(/1 agendamento/);

    await other.post('/api/professionals/time-off', { professionalId: id, date: dateIn(7) }).expect(404);
    const mine = (await acc.get('/api/professionals/time-off')).body;
    await other.del(`/api/professionals/time-off/${mine[0].id}`).expect(404);
    expect((await other.get('/api/professionals/time-off')).body).toEqual([]);
  });
});
