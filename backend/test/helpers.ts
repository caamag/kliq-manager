import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { STRIPE } from '../src/billing/stripe.provider';
import { PUSH } from '../src/notifications/fcm.sender';
import { nowLocal } from '../src/common/time';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * `stripe`: troca o cliente do Stripe (um falso nos testes de cobrança; null = pagamentos desligados).
 * `push`: troca o envio de notificações (um falso nos testes de push; sem ele, push desligado).
 */
export async function createApp(opts: { stripe?: unknown; push?: unknown } = {}) {
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if ('stripe' in opts) builder = builder.overrideProvider(STRIPE).useValue(opts.stripe);
  if ('push' in opts) builder = builder.overrideProvider(PUSH).useValue(opts.push);
  const moduleRef = await builder.compile();
  const app = configureApp(moduleRef.createNestApplication({ rawBody: true }));
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

let counter = 0;
const uid = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Cria uma conta nova e devolve o token e um cliente HTTP autenticado */
export async function registerAccount(app: INestApplication, name = 'Studio Teste') {
  const email = `t-${uid()}@kliq.test`;
  const res = await request(app.getHttpServer()).post('/api/auth/register').send({ name, email, password: 'senha-forte-1' }).expect(201);
  const token: string = res.body.token;
  const est = await request(app.getHttpServer()).get('/api/establishment').set('Authorization', `Bearer ${token}`).expect(200);
  const http = app.getHttpServer();
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`);
  return {
    token,
    email,
    slug: est.body.slug as string,
    id: est.body.id as string,
    get: (url: string) => auth(request(http).get(url)),
    post: (url: string, body?: object) => auth(request(http).post(url)).send(body ?? {}),
    put: (url: string, body?: object) => auth(request(http).put(url)).send(body ?? {}),
    patch: (url: string, body?: object) => auth(request(http).patch(url)).send(body ?? {}),
    del: (url: string) => auth(request(http).delete(url)),
  };
}

export type Account = Awaited<ReturnType<typeof registerAccount>>;

/** Data YYYY-MM-DD daqui a `days` dias (no fuso do estabelecimento) */
export function dateIn(days: number) {
  const d = new Date(`${nowLocal().date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Próxima data (a partir de amanhã) que cai no dia da semana pedido */
export function nextWeekday(weekday: number) {
  for (let i = 1; i <= 7; i++) {
    const d = dateIn(i);
    if (new Date(`${d}T00:00:00Z`).getUTCDay() === weekday) return d;
  }
  throw new Error('inalcançável');
}

export const ALL_WEEK = [0, 1, 2, 3, 4, 5, 6];

/** Monta um estabelecimento com serviço(s) e profissional(is) que trabalham todos os dias 09–18 */
export async function setupShop(acc: Account, opts: { pros?: number; durationMin?: number } = {}) {
  // Abre todos os dias, 09–19
  await acc
    .put('/api/establishment/hours', { hours: ALL_WEEK.map((weekday) => ({ weekday, isOpen: true, open: '09:00', close: '19:00' })) })
    .expect(200);
  const service = (await acc.post('/api/services', { name: 'Corte', durationMin: opts.durationMin ?? 60, priceCents: 5000 }).expect(201)).body;
  const pros = [];
  for (let i = 0; i < (opts.pros ?? 1); i++) {
    const p = await acc
      .post('/api/professionals', {
        name: `Profissional ${i + 1}`,
        ...proAccess(),
        serviceIds: [service.id],
        shifts: ALL_WEEK.map((weekday) => ({ weekday, start: '09:00', end: '18:00' })),
      })
      .expect(201);
    pros.push(p.body);
  }
  return { service, pros };
}

export const customer = (n = 1) => ({ customerName: `Cliente ${n}`, customerPhone: '(11) 91234-5678', customerEmail: `cliente${n}@exemplo.com` });

/** Dados obrigatórios de acesso de um profissional novo (e-mail único) */
export const proAccess = () => ({ email: `pro-${uid()}@kliq.test`, phone: '(11) 95555-1212', password: 'senha-do-pro-1' });
