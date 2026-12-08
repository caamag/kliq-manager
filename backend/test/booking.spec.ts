import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ALL_WEEK, createApp, customer, dateIn, nextWeekday, registerAccount, setupShop } from './helpers';

type Slot = { time: string; available: boolean; professionalIds?: string[] };

describe('Agendamento (página pública + agenda do admin)', () => {
  let app: INestApplication;
  beforeAll(async () => {
    ({ app } = await createApp());
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());
  const slotOf = (slots: Slot[], time: string) => slots.find((s) => s.time === time)!;

  describe('página pública', () => {
    it('mostra os dados do estabelecimento e 404 para link inexistente', async () => {
      const acc = await registerAccount(app, 'Clínica Pública');
      const { service, pros } = await setupShop(acc);
      const info = await http().get(`/api/public/${acc.slug}`).expect(200);
      expect(info.body).toMatchObject({ name: 'Clínica Pública', slug: acc.slug, bookingWindowDays: 60 });
      expect(info.body.services[0]).toMatchObject({ id: service.id, priceCents: 5000 });
      expect(info.body.professionals[0]).toMatchObject({ id: pros[0].id, serviceIds: [service.id] });
      expect(info.body.professionals[0].weekdays).toHaveLength(7);

      await http().get('/api/public/nao-existe').expect(404);
      await http().get(`/api/public/nao-existe/slots?serviceId=${service.id}&date=${dateIn(1)}`).expect(404);
    });

    it('gera horários de 30 em 30 dentro do funcionamento e da escala', async () => {
      const acc = await registerAccount(app);
      const { service } = await setupShop(acc, { durationMin: 60 });
      const res = await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${dateIn(3)}`).expect(200);
      const slots: Slot[] = res.body;
      expect(slots[0]).toEqual({ time: '09:00', available: true });
      // funcionamento até 19h e serviço de 1h: último início às 18h
      expect(slots[slots.length - 1].time).toBe('18:00');
      // turno do profissional termina às 18h: 17:30 e 18:00 não cabem
      expect(slotOf(slots, '17:00').available).toBe(true);
      expect(slotOf(slots, '17:30').available).toBe(false);
      expect(slotOf(slots, '18:00').available).toBe(false);
      // a página pública não revela quem está livre
      expect(slots[0]).not.toHaveProperty('professionalIds');
    });

    it('reserva bloqueia o profissional pela duração inteira e recusa conflito', async () => {
      const acc = await registerAccount(app);
      const { service, pros } = await setupShop(acc, { durationMin: 60 });
      const date = dateIn(4);
      const body = { serviceId: service.id, professionalId: pros[0].id, date, time: '10:00', ...customer() };

      const appt = (await http().post(`/api/public/${acc.slug}/appointments`).send(body).expect(201)).body;
      expect(appt).toMatchObject({ status: 'CONFIRMED', start: '10:00', end: '11:00', priceCents: 5000, customerPhone: '11912345678', customerEmail: 'cliente1@exemplo.com' });
      expect(appt.code).toMatch(/^KQ-[A-Z0-9]{5}$/);
      expect(appt.professional.id).toBe(pros[0].id);

      const slots: Slot[] = (await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${date}&professionalId=${pros[0].id}`)).body;
      expect(slotOf(slots, '09:00').available).toBe(true);
      expect(slotOf(slots, '09:30').available).toBe(false);
      expect(slotOf(slots, '10:00').available).toBe(false);
      expect(slotOf(slots, '10:30').available).toBe(false);
      expect(slotOf(slots, '11:00').available).toBe(true);

      const conflict = await http().post(`/api/public/${acc.slug}/appointments`).send({ ...body, time: '10:30' }).expect(409);
      expect(conflict.body.message).toContain('não está disponível');
    });

    it('"qualquer um" escolhe um profissional livre até esgotar', async () => {
      const acc = await registerAccount(app);
      const { service, pros } = await setupShop(acc, { pros: 2 });
      const date = dateIn(5);
      const book = (n: number) => http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date, time: '14:00', ...customer(n) });

      const a = (await book(1).expect(201)).body;
      const b = (await book(2).expect(201)).body;
      expect([a.professional.id, b.professional.id].sort()).toEqual(pros.map((p) => p.id).sort());
      await book(3).expect(409);
    });

    it('reservas simultâneas no mesmo horário: só uma passa', async () => {
      const acc = await registerAccount(app);
      const { service, pros } = await setupShop(acc);
      const date = dateIn(6);
      const results = await Promise.all(
        [1, 2, 3, 4].map((n) =>
          http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, professionalId: pros[0].id, date, time: '15:00', ...customer(n) }),
        ),
      );
      expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
    });

    it('dia fechado, data passada, inválida ou longe demais', async () => {
      const acc = await registerAccount(app);
      const { service } = await setupShop(acc);
      const closedDate = nextWeekday(3);
      await acc.put('/api/establishment/hours', { hours: ALL_WEEK.map((weekday) => ({ weekday, isOpen: weekday !== 3, open: '09:00', close: '19:00' })) });

      const closed = await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${closedDate}`).expect(200);
      expect(closed.body).toEqual([]);

      const past: Slot[] = (await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${dateIn(-1)}`).expect(200)).body;
      expect(past.length).toBeGreaterThan(0);
      expect(past.every((s) => !s.available)).toBe(true);

      await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=2026-02-30`).expect(400);
      const far = await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${dateIn(61)}`).expect(400);
      expect(far.body.message).toContain('60 dias');
      await http().get(`/api/public/${acc.slug}/slots?serviceId=nao-uuid&date=${dateIn(1)}`).expect(400);
    });

    it('serviço inativo ou de outra conta não pode ser agendado', async () => {
      const acc = await registerAccount(app);
      const { service } = await setupShop(acc);
      await acc.put(`/api/services/${service.id}`, { name: 'Corte', durationMin: 60, priceCents: 5000, active: false });
      await http().get(`/api/public/${acc.slug}/slots?serviceId=${service.id}&date=${dateIn(1)}`).expect(404);
      await http()
        .post(`/api/public/${acc.slug}/appointments`)
        .send({ serviceId: service.id, date: dateIn(1), time: '10:00', ...customer() })
        .expect(404);
    });

    it('valida os dados do cliente', async () => {
      const acc = await registerAccount(app);
      const { service } = await setupShop(acc);
      const res = await http()
        .post(`/api/public/${acc.slug}/appointments`)
        .send({ serviceId: service.id, date: dateIn(1), time: '25:00', customerName: 'A', customerPhone: '123', customerEmail: 'x' })
        .expect(400);
      expect(res.body.message).toEqual(expect.arrayContaining(['Horário inválido.', 'Informe um telefone válido com DDD.', 'Informe um e-mail válido.']));
    });
  });

  describe('agenda do admin', () => {
    it('lista, mostra horários com quem está livre, agenda manualmente e cancela', async () => {
      const acc = await registerAccount(app);
      const { service, pros } = await setupShop(acc);
      const date = dateIn(7);

      const slots: Slot[] = (await acc.get(`/api/appointments/slots?serviceId=${service.id}&date=${date}`).expect(200)).body;
      expect(slotOf(slots, '09:00').professionalIds).toEqual([pros[0].id]);

      const appt = (await acc.post('/api/appointments', { serviceId: service.id, date, time: '09:00', ...customer() }).expect(201)).body;
      expect(appt.establishment.name).toBe('Studio Teste');

      const list = (await acc.get(`/api/appointments?from=${date}&to=${date}`).expect(200)).body;
      expect(list).toHaveLength(1);

      const cancelled = (await acc.patch(`/api/appointments/${appt.id}/cancel`).expect(200)).body;
      expect(cancelled.status).toBe('CANCELLED');

      // cancelado libera o horário
      const after: Slot[] = (await acc.get(`/api/appointments/slots?serviceId=${service.id}&date=${date}`)).body;
      expect(slotOf(after, '09:00').available).toBe(true);
    });

    it('não cancela agendamento de outra conta', async () => {
      const a = await registerAccount(app);
      const b = await registerAccount(app);
      const { service } = await setupShop(a);
      const appt = (await a.post('/api/appointments', { serviceId: service.id, date: dateIn(2), time: '11:00', ...customer() })).body;
      await b.patch(`/api/appointments/${appt.id}/cancel`).expect(404);
      await a.get('/api/appointments?from=ontem&to=hoje').expect(400);
    });
  });
});
