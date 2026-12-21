import { generateKeyPairSync } from 'crypto';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { FcmSender, PushMessage, PushSender, parseServiceAccount, pushProvider } from '../src/notifications/fcm.sender';
import { buildMessage, when } from '../src/notifications/notifications.service';
import { createApp, customer, dateIn, registerAccount, setupShop } from './helpers';

/** Envio falso: guarda o que seria mandado; `invalid`/`fail` simulam respostas do Firebase */
function fakePush() {
  const sent: { token: string; msg: PushMessage }[] = [];
  const state = { invalid: new Set<string>(), throws: false };
  const sender: PushSender = {
    async send(token, msg) {
      if (state.throws) throw new Error('rede caiu');
      sent.push({ token, msg });
      return state.invalid.has(token) ? 'invalid' : 'ok';
    },
  };
  return { sender, sent, state };
}

const tok = (n: string) => `token-do-aparelho-${n}-${Math.random().toString(36).slice(2)}`;

describe('Notificações push', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const push = fakePush();
  beforeAll(async () => {
    ({ app, prisma } = await createApp({ push: push.sender }));
  });
  afterAll(() => app.close());
  beforeEach(() => {
    push.sent.length = 0;
    push.state.invalid.clear();
    push.state.throws = false;
  });

  const http = () => request(app.getHttpServer());
  const login = async (email: string, password: string) => (await http().post('/api/auth/login').send({ email, password }).expect(200)).body.token as string;
  const asToken = (token: string) => ({
    put: (url: string, body: object) => http().put(url).set('Authorization', `Bearer ${token}`).send(body),
    del: (url: string) => http().delete(url).set('Authorization', `Bearer ${token}`),
    post: (url: string, body: object) => http().post(url).set('Authorization', `Bearer ${token}`).send(body),
  });

  async function shop() {
    const acc = await registerAccount(app);
    const { service, pros } = await setupShop(acc, { pros: 2 });
    const proToken = await login(pros[0].email, 'senha-do-pro-1');
    const otherToken = await login(pros[1].email, 'senha-do-pro-1');
    return { acc, service, pros, pro: asToken(proToken), other: asToken(otherToken) };
  }

  it('avisa o admin e só o profissional do agendamento, no idioma de cada aparelho', async () => {
    const { acc, service, pros, pro, other } = await shop();
    const admin = tok('admin'), mine = tok('pro'), notMine = tok('outro');
    await acc.put('/api/me/devices', { token: admin, lang: 'pt' }).expect(204);
    await pro.put('/api/me/devices', { token: mine, lang: 'en', platform: 'android' }).expect(204);
    await other.put('/api/me/devices', { token: notMine }).expect(204);

    const date = dateIn(2);
    const appt = (await http()
      .post(`/api/public/${acc.slug}/appointments`)
      .send({ serviceId: service.id, professionalId: pros[0].id, date, time: '14:00', ...customer(7) })
      .expect(201)).body;

    expect(push.sent.map((s) => s.token).sort()).toEqual([admin, mine].sort());
    const toAdmin = push.sent.find((s) => s.token === admin)!.msg;
    expect(toAdmin.title).toBe('Novo agendamento');
    expect(toAdmin.body).toContain('Cliente 7 · Corte · ');
    expect(toAdmin.body).toContain('às 14:00 · com Profissional');
    expect(toAdmin.data).toEqual({ type: 'booked', appointmentId: appt.id, date });
    const toPro = push.sent.find((s) => s.token === mine)!.msg;
    expect(toPro.title).toBe('New booking');
    expect(toPro.body).not.toContain('with');
  });

  it('avisa quando o cliente cancela e apaga aparelhos que não existem mais', async () => {
    const { acc, service } = await shop();
    const gone = tok('velho'), ok = tok('novo');
    await acc.put('/api/me/devices', { token: gone }).expect(204);
    await acc.put('/api/me/devices', { token: ok, lang: 'es' }).expect(204);
    push.state.invalid.add(gone);

    const appt = (await http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date: dateIn(3), time: '10:00', ...customer() }).expect(201)).body;
    expect(await prisma.deviceToken.findUnique({ where: { token: gone } })).toBeNull();

    push.sent.length = 0;
    await http().post(`/api/public/${acc.slug}/appointments/${appt.id}/cancel`).send({ code: appt.code }).expect(200);
    expect(push.sent).toHaveLength(1);
    expect(push.sent[0].msg.title).toBe('Reserva cancelada por el cliente');
    expect(push.sent[0].msg.data.type).toBe('cancelled');
  });

  it('o agendamento vale mesmo se o envio falhar', async () => {
    const { acc, service } = await shop();
    await acc.put('/api/me/devices', { token: tok('x') }).expect(204);
    push.state.throws = true;
    await http().post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date: dateIn(2), time: '11:00', ...customer() }).expect(201);
  });

  it('o token passa para o último login e só o dono remove', async () => {
    const { acc, pro } = await shop();
    const shared = tok('compartilhado');
    await acc.put('/api/me/devices', { token: shared }).expect(204);
    await pro.put('/api/me/devices', { token: shared }).expect(204);
    expect((await prisma.deviceToken.findUnique({ where: { token: shared } }))!.professionalId).not.toBeNull();

    // O admin não remove o aparelho que agora é do profissional
    await acc.del(`/api/me/devices/${shared}`).expect(204);
    expect(await prisma.deviceToken.findUnique({ where: { token: shared } })).not.toBeNull();
    await pro.del(`/api/me/devices/${shared}`).expect(204);
    expect(await prisma.deviceToken.findUnique({ where: { token: shared } })).toBeNull();
  });

  it('valida o registro do aparelho', async () => {
    const { acc } = await shop();
    await acc.put('/api/me/devices', { token: 'curto' }).expect(400);
    await acc.put('/api/me/devices', { token: tok('a'), lang: 'fr' }).expect(400);
    await http().put('/api/me/devices').send({ token: tok('b') }).expect(401);
  });

  it('troca de senha do profissional tira os aparelhos dele', async () => {
    const { acc, pros, pro } = await shop();
    const t1 = tok('p1');
    await pro.put('/api/me/devices', { token: t1 }).expect(204);
    await pro.post('/api/me/password', { currentPassword: 'senha-do-pro-1', newPassword: 'outra-senha-1' }).expect(200);
    expect(await prisma.deviceToken.findUnique({ where: { token: t1 } })).toBeNull();

    const fresh = asToken(await login(pros[0].email, 'outra-senha-1'));
    const t2 = tok('p2');
    await fresh.put('/api/me/devices', { token: t2 }).expect(204);
    const full = (await acc.get(`/api/professionals`).expect(200)).body.find((p: { id: string }) => p.id === pros[0].id);
    await acc.put(`/api/professionals/${pros[0].id}`, { ...full, email: pros[0].email, phone: '(11) 95555-1212', password: 'nova-senha-adm', shifts: full.shifts }).expect(200);
    expect(await prisma.deviceToken.findUnique({ where: { token: t2 } })).toBeNull();
  });
});

describe('Push desligado', () => {
  it('sem FIREBASE_SERVICE_ACCOUNT não há envio e nada quebra', async () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    expect(pushProvider.useFactory()).toBeNull();
    const { app } = await createApp();
    const acc = await registerAccount(app);
    const { service } = await setupShop(acc);
    await acc.put('/api/me/devices', { token: tok('y') }).expect(204);
    await request(app.getHttpServer()).post(`/api/public/${acc.slug}/appointments`).send({ serviceId: service.id, date: dateIn(2), time: '09:00', ...customer() }).expect(201);
    await app.close();
  });
});

describe('Texto da notificação', () => {
  const a = {
    id: 'a1', establishmentId: 'e', professionalId: 'p', customerName: 'Ana Souza', date: '2026-12-18', startMin: 14 * 60,
    service: { name: 'Corte' }, professional: { name: 'Bruno Lima' },
  };
  it('formata dia e hora por idioma', () => {
    expect(when('2026-12-18', 14 * 60, 'pt')).toBe('sex 18/12 às 14:00');
    expect(when('2026-12-18', 570, 'en')).toBe('Fri 12/18 at 09:30');
    expect(when('2026-12-18', 570, 'es')).toBe('vie 18/12 a las 09:30');
  });
  it('mostra o profissional só para o admin', () => {
    expect(buildMessage('booked', a, 'pt', true).body).toBe('Ana Souza · Corte · sex 18/12 às 14:00 · com Bruno');
    expect(buildMessage('cancelled', a, 'en', false)).toEqual({
      title: 'Booking cancelled by the customer',
      body: 'Ana Souza · Corte · Fri 12/18 at 14:00',
      data: { type: 'cancelled', appointmentId: 'a1', date: '2026-12-18' },
    });
  });
});

describe('FcmSender', () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const account = { project_id: 'kliq-manager', client_email: 'push@kliq-manager.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString() };
  const msg: PushMessage = { title: 'T', body: 'B', data: { appointmentId: 'a1' } };
  const res = (status: number, body: unknown = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

  function fakeFetch(fcm: () => Response | Promise<Response>, oauth: () => Response = () => res(200, { access_token: 'at', expires_in: 3600 })) {
    const calls: { url: string; init: RequestInit }[] = [];
    const fn = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return url.includes('oauth2') ? oauth() : fcm();
    }) as unknown as typeof fetch;
    return { fn, calls };
  }

  it('lê a conta de serviço em JSON ou base64', () => {
    const json = JSON.stringify({ ...account, private_key: account.private_key.replace(/\n/g, '\\n') });
    expect(parseServiceAccount(json)?.private_key).toBe(account.private_key);
    expect(parseServiceAccount(Buffer.from(json).toString('base64'))?.project_id).toBe('kliq-manager');
    expect(parseServiceAccount('')).toBeNull();
    expect(parseServiceAccount('não é json')).toBeNull();
    expect(parseServiceAccount('{"project_id":"x"}')).toBeNull();
    process.env.FIREBASE_SERVICE_ACCOUNT = json;
    expect(pushProvider.useFactory()).toBeInstanceOf(FcmSender);
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
  });

  it('envia pela API v1 e reaproveita o access token', async () => {
    const f = fakeFetch(() => res(200, { name: 'ok' }));
    const s = new FcmSender(account, f.fn);
    expect(await s.send('tk1', msg)).toBe('ok');
    expect(await s.send('tk2', msg)).toBe('ok');
    expect(f.calls.filter((c) => c.url.includes('oauth2'))).toHaveLength(1);
    const sent = f.calls.find((c) => c.url.includes('fcm'))!;
    expect(sent.url).toBe('https://fcm.googleapis.com/v1/projects/kliq-manager/messages:send');
    expect((sent.init.headers as Record<string, string>).Authorization).toBe('Bearer at');
    expect(JSON.parse(String(sent.init.body)).message).toMatchObject({ token: 'tk1', notification: { title: 'T', body: 'B' }, android: { priority: 'HIGH' } });
  });

  it('reconhece token inválido e falhas', async () => {
    expect(await new FcmSender(account, fakeFetch(() => res(404, 'UNREGISTERED')).fn).send('x', msg)).toBe('invalid');
    expect(await new FcmSender(account, fakeFetch(() => res(400, 'The registration token is not valid')).fn).send('x', msg)).toBe('invalid');
    expect(await new FcmSender(account, fakeFetch(() => res(500, 'erro')).fn).send('x', msg)).toBe('error');
    expect(await new FcmSender(account, fakeFetch(() => { throw new Error('offline'); }).fn).send('x', msg)).toBe('error');
    expect(await new FcmSender(account, fakeFetch(() => res(200), () => res(401)).fn).send('x', msg)).toBe('error');
  });
});
