import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ALL_WEEK, createApp, customer, dateIn, proAccess, registerAccount, setupShop } from './helpers';

describe('Acesso do profissional', () => {
  let app: INestApplication;
  beforeAll(async () => {
    ({ app } = await createApp());
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());
  const login = (email: string, password: string) => http().post('/api/auth/login').send({ email, password });
  const as = (token: string) => ({
    get: (url: string) => http().get(url).set('Authorization', `Bearer ${token}`),
    post: (url: string, body: object = {}) => http().post(url).set('Authorization', `Bearer ${token}`).send(body),
    put: (url: string, body: object = {}) => http().put(url).set('Authorization', `Bearer ${token}`).send(body),
    patch: (url: string, body: object = {}) => http().patch(url).set('Authorization', `Bearer ${token}`).send(body),
    del: (url: string) => http().delete(url).set('Authorization', `Bearer ${token}`),
  });

  /** Conta com dois profissionais; o primeiro tem acesso com e-mail/senha conhecidos */
  async function shopWithPro() {
    const acc = await registerAccount(app);
    const { service, pros } = await setupShop(acc, { pros: 2 });
    const access = proAccess();
    const pro = (await acc.put(`/api/professionals/${pros[0].id}`, { name: 'Ana Pro', ...access, serviceIds: [service.id], shifts: ALL_WEEK.map((weekday) => ({ weekday, start: '09:00', end: '18:00' })) }).expect(200)).body;
    const token: string = (await login(access.email.toUpperCase(), access.password).expect(200)).body.token;
    return { acc, service, pro, other: pros[1], access, token, me: as(token) };
  }

  it('exige e-mail, telefone e senha para criar e não mostra a senha', async () => {
    const acc = await registerAccount(app);
    const base = { name: 'Novo', serviceIds: [], shifts: [] };
    await acc.post('/api/professionals', { ...base, ...proAccess(), password: undefined }).expect(400);
    await acc.post('/api/professionals', { ...base, ...proAccess(), password: 'curta' }).expect(400);
    await acc.post('/api/professionals', { ...base, ...proAccess(), email: undefined }).expect(400);
    await acc.post('/api/professionals', { ...base, ...proAccess(), phone: '' }).expect(400);
    const p = (await acc.post('/api/professionals', { ...base, ...proAccess() }).expect(201)).body;
    expect(p.hasAccess).toBe(true);
    expect(p.passwordHash).toBeUndefined();
    expect(p.sessionVersion).toBeUndefined();
  });

  it('não deixa repetir e-mail de login (de outro profissional ou de um admin)', async () => {
    const { acc, service, access } = await shopWithPro();
    const other = await registerAccount(app);
    const shifts: never[] = [];
    await other.post('/api/professionals', { name: 'Clone', ...proAccess(), email: access.email, serviceIds: [], shifts }).expect(409);
    await other.post('/api/professionals', { name: 'Clone', ...proAccess(), email: acc.email, serviceIds: [], shifts }).expect(409);
    // e um admin novo não pode se cadastrar com o e-mail de um profissional
    await http().post('/api/auth/register').send({ name: 'Outra', email: access.email, password: 'senha-forte-1' }).expect(409);
    expect(service).toBeTruthy();
  });

  it('entra com e-mail e senha e vê só a própria agenda, inclusive cancelados', async () => {
    const { acc, service, pro, other, me } = await shopWithPro();
    const date = dateIn(2);
    const mine = (await acc.post('/api/appointments', { serviceId: service.id, professionalId: pro.id, date, time: '10:00', ...customer(1) }).expect(201)).body;
    const cancelled = (await acc.post('/api/appointments', { serviceId: service.id, professionalId: pro.id, date, time: '11:00', ...customer(2) }).expect(201)).body;
    await acc.patch(`/api/appointments/${cancelled.id}/cancel`).expect(200);
    await acc.post('/api/appointments', { serviceId: service.id, professionalId: other.id, date, time: '10:00', ...customer(3) }).expect(201);

    const list = (await me.get(`/api/appointments?from=${date}&to=${date}`).expect(200)).body;
    expect(list.map((a: { id: string }) => a.id).sort()).toEqual([mine.id, cancelled.id].sort());
    expect(list.find((a: { id: string }) => a.id === cancelled.id).status).toBe('CANCELLED');

    const who = (await me.get('/api/me').expect(200)).body;
    expect(who).toMatchObject({ role: 'professional', professional: { id: pro.id, name: 'Ana Pro' } });
    expect(who.services).toEqual([expect.objectContaining({ id: service.id, name: 'Corte' })]);
    expect((await acc.get('/api/me').expect(200)).body).toEqual({ role: 'admin' });

    // leitura do estabelecimento liberada (funcionamento, QR code)
    expect((await me.get('/api/establishment').expect(200)).body.slug).toBe(acc.slug);
  });

  it('é barrado em tudo que é do admin', async () => {
    const { pro, me } = await shopWithPro();
    const forbidden = [
      () => me.get('/api/professionals'),
      () => me.post('/api/professionals', { name: 'X', ...proAccess(), serviceIds: [], shifts: [] }),
      () => me.put(`/api/professionals/${pro.id}`, { name: 'X', ...proAccess(), serviceIds: [], shifts: [] }),
      () => me.del(`/api/professionals/${pro.id}`),
      () => me.get('/api/professionals/time-off'),
      () => me.get('/api/services'),
      () => me.post('/api/services', { name: 'X', durationMin: 30, priceCents: 100 }),
      () => me.get('/api/products'),
      () => me.get(`/api/reports?from=${dateIn(0)}&to=${dateIn(0)}`),
      () => me.patch('/api/establishment', { name: 'Hack' }),
      () => me.put('/api/establishment/hours', { hours: [] }),
      () => me.post('/api/appointments', {}),
      () => me.patch(`/api/appointments/${pro.id}/cancel`),
      () => me.get(`/api/appointments/slots?serviceId=${pro.id}&date=${dateIn(1)}`),
    ];
    for (const call of forbidden) {
      const res = await call();
      expect(res.status).toBe(403);
    }
  });

  it('edita o próprio perfil: nome, e-mail, telefone e serviços', async () => {
    const { acc, service, me } = await shopWithPro();
    const barba = (await acc.post('/api/services', { name: 'Barba', durationMin: 30, priceCents: 3000 }).expect(201)).body;
    const otherShop = await registerAccount(app);
    const foreign = (await otherShop.post('/api/services', { name: 'De fora', durationMin: 30, priceCents: 1 }).expect(201)).body;
    const email = proAccess().email;

    const body = { name: 'Ana Souza', email: email.toUpperCase(), phone: '(11) 97777-0000', serviceIds: [service.id, barba.id] };
    const updated = (await me.put('/api/me', body).expect(200)).body;
    expect(updated.professional).toMatchObject({ name: 'Ana Souza', email, phone: '(11) 97777-0000' });
    expect(updated.professional.serviceIds.sort()).toEqual([service.id, barba.id].sort());

    await me.put('/api/me', { ...body, serviceIds: [foreign.id] }).expect(400);
    await me.put('/api/me', { ...body, email: acc.email }).expect(409);
    // o admin vê a mudança; o perfil não muda escala nem status
    const list = (await acc.get('/api/professionals').expect(200)).body;
    expect(list.find((p: { name: string }) => p.name === 'Ana Souza').shifts).toHaveLength(7);
    // o admin não tem "perfil de profissional"
    await acc.put('/api/me', body).expect(403);
  });

  it('troca a própria senha e derruba as outras sessões', async () => {
    const { access, me, token } = await shopWithPro();
    await me.post('/api/me/password', { currentPassword: 'errada', newPassword: 'nova-senha-123' }).expect(400);
    const fresh: string = (await me.post('/api/me/password', { currentPassword: access.password, newPassword: 'nova-senha-123' }).expect(200)).body.token;
    await as(token).get('/api/me').expect(401);
    await as(fresh).get('/api/me').expect(200);
    await login(access.email, access.password).expect(401);
    await login(access.email, 'nova-senha-123').expect(200);
  });

  it('admin redefine a senha: sessões antigas caem; excluir encerra o acesso', async () => {
    const { acc, pro, access, token, me } = await shopWithPro();
    const body = { name: 'Ana Pro', email: access.email, phone: access.phone, serviceIds: [], shifts: [] };

    // editar sem senha mantém o acesso e a sessão
    await acc.put(`/api/professionals/${pro.id}`, { ...body, password: '' }).expect(200);
    await me.get('/api/me').expect(200);

    await acc.put(`/api/professionals/${pro.id}`, { ...body, password: 'redefinida-1' }).expect(200);
    await as(token).get('/api/me').expect(401);
    const again: string = (await login(access.email, 'redefinida-1').expect(200)).body.token;

    await acc.del(`/api/professionals/${pro.id}`).expect(200);
    const gone = await as(again).get('/api/appointments?from=2026-01-01&to=2026-01-02').expect(401);
    expect(gone.body.message).toMatch(/acesso foi encerrado/);
    await login(access.email, 'redefinida-1').expect(401);
  });

  it('token de profissional não serve em outra conta nem com dados adulterados', async () => {
    const { me, token } = await shopWithPro();
    const forged = token.split('.');
    forged[1] = Buffer.from(JSON.stringify({ sub: 'x', role: 'admin' })).toString('base64url');
    await as(forged.join('.')).get('/api/products').expect(401);
    await me.get('/api/me').expect(200);
  });
});
