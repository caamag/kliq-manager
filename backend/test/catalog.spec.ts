import { INestApplication } from '@nestjs/common';
import { ALL_WEEK, createApp, customer, dateIn, registerAccount, proAccess } from './helpers';

describe('Serviços e profissionais', () => {
  let app: INestApplication;
  beforeAll(async () => {
    ({ app } = await createApp());
  });
  afterAll(() => app.close());

  const shifts = ALL_WEEK.map((weekday) => ({ weekday, start: '09:00', end: '18:00' }));

  describe('serviços', () => {
    it('CRUD completo', async () => {
      const acc = await registerAccount(app);
      const s = (await acc.post('/api/services', { name: 'Barba', description: 'Com toalha quente', durationMin: 30, priceCents: 3500 }).expect(201)).body;
      expect(s).toMatchObject({ name: 'Barba', active: true });

      const upd = await acc.put(`/api/services/${s.id}`, { name: 'Barba completa', durationMin: 45, priceCents: 4000, active: false }).expect(200);
      expect(upd.body).toMatchObject({ name: 'Barba completa', durationMin: 45, active: false });

      const list = await acc.get('/api/services').expect(200);
      expect(list.body).toHaveLength(1);

      await acc.del(`/api/services/${s.id}`).expect(200, { deleted: true });
      expect((await acc.get('/api/services')).body).toHaveLength(0);
    });

    it('desativa em vez de apagar quando há histórico', async () => {
      const acc = await registerAccount(app);
      await acc.put('/api/establishment/hours', { hours: ALL_WEEK.map((weekday) => ({ weekday, isOpen: true, open: '09:00', close: '19:00' })) });
      const s = (await acc.post('/api/services', { name: 'Corte', durationMin: 30, priceCents: 4000 })).body;
      await acc.post('/api/professionals', { name: 'Ana', ...proAccess(), serviceIds: [s.id], shifts }).expect(201);
      await acc.post('/api/appointments', { serviceId: s.id, date: dateIn(2), time: '10:00', ...customer() }).expect(201);

      await acc.del(`/api/services/${s.id}`).expect(200, { deactivated: true });
      const list = await acc.get('/api/services');
      expect(list.body[0].active).toBe(false);
    });

    it('não deixa mexer em serviço de outra conta e valida dados', async () => {
      const a = await registerAccount(app);
      const b = await registerAccount(app);
      const s = (await a.post('/api/services', { name: 'Corte', durationMin: 30, priceCents: 4000 })).body;
      await b.put(`/api/services/${s.id}`, { name: 'Hack', durationMin: 30, priceCents: 1 }).expect(404);
      await b.del(`/api/services/${s.id}`).expect(404);
      await a.post('/api/services', { name: 'X', durationMin: 1, priceCents: -5 }).expect(400);
      await a.del('/api/services/nao-e-uuid').expect(400);
    });
  });

  describe('profissionais', () => {
    it('CRUD com serviços e escala', async () => {
      const acc = await registerAccount(app);
      const s1 = (await acc.post('/api/services', { name: 'Corte', durationMin: 30, priceCents: 4000 })).body;
      const s2 = (await acc.post('/api/services', { name: 'Barba', durationMin: 30, priceCents: 3000 })).body;

      const bruno = `bruno-${Date.now()}@exemplo.com`
      const p = (
        await acc
          .post('/api/professionals', { name: '  Bruno  ', phone: '(11) 95555-1212', email: bruno.toUpperCase(), password: 'senha-do-bruno', serviceIds: [s1.id], shifts: [{ weekday: 1, start: '09:00', end: '18:00' }] })
          .expect(201)
      ).body;
      expect(p).toMatchObject({ name: 'Bruno', email: bruno, active: true, hasAccess: true, serviceIds: [s1.id], shifts: [{ weekday: 1, start: '09:00', end: '18:00' }] });

      const upd = (
        await acc
          .put(`/api/professionals/${p.id}`, { name: 'Bruno F', email: bruno, phone: '(11) 94444-0000', password: '', active: false, serviceIds: [s1.id, s2.id], shifts: [{ weekday: 2, start: '10:00', end: '19:00' }] })
          .expect(200)
      ).body;
      expect(upd).toMatchObject({ name: 'Bruno F', phone: '(11) 94444-0000', email: bruno, active: false, hasAccess: true });
      expect(upd.serviceIds.sort()).toEqual([s1.id, s2.id].sort());
      expect(upd.shifts).toEqual([{ weekday: 2, start: '10:00', end: '19:00' }]);

      expect((await acc.get('/api/professionals')).body).toHaveLength(1);
      await acc.del(`/api/professionals/${p.id}`).expect(200, { deleted: true });
      await acc.del(`/api/professionals/${p.id}`).expect(404);
    });

    it('limita a 5 profissionais', async () => {
      const acc = await registerAccount(app);
      for (let i = 0; i < 5; i++) await acc.post('/api/professionals', { name: `P${i}`, ...proAccess(), serviceIds: [], shifts: [] }).expect(201);
      const res = await acc.post('/api/professionals', { name: 'Sexto', ...proAccess(), serviceIds: [], shifts: [] }).expect(400);
      expect(res.body.message).toContain('5 profissionais');
    });

    it('valida escala e serviços', async () => {
      const a = await registerAccount(app);
      const b = await registerAccount(app);
      const other = (await b.post('/api/services', { name: 'Do outro', durationMin: 30, priceCents: 100 })).body;

      await a.post('/api/professionals', { name: 'X', ...proAccess(), serviceIds: [], shifts: [{ weekday: 1, start: '18:00', end: '09:00' }] }).expect(400);
      await a
        .post('/api/professionals', { name: 'X', ...proAccess(), serviceIds: [], shifts: [{ weekday: 1, start: '09:00', end: '12:00' }, { weekday: 1, start: '13:00', end: '18:00' }] })
        .expect(400);
      await a.post('/api/professionals', { name: 'X', ...proAccess(), serviceIds: [other.id], shifts: [] }).expect(400);
      await a.post('/api/professionals', { name: 'X', ...proAccess(), email: 'nao-e-email', serviceIds: [], shifts: [] }).expect(400);

      const p = (await b.post('/api/professionals', { name: 'Do B', ...proAccess(), serviceIds: [], shifts: [] })).body;
      await a.put(`/api/professionals/${p.id}`, { name: 'Hack', ...proAccess(), serviceIds: [], shifts: [] }).expect(404);
    });
  });
});
