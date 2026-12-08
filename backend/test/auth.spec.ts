import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ALL_WEEK, createApp, registerAccount } from './helpers';

describe('Auth, guard e estabelecimento', () => {
  let app: INestApplication;
  beforeAll(async () => {
    ({ app } = await createApp());
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it('GET /health responde ok', async () => {
    await http().get('/api/health').expect(200, { ok: true });
  });

  describe('cadastro e login', () => {
    it('cadastra, entra e cria horário padrão (domingo fechado)', async () => {
      const acc = await registerAccount(app, 'Barbearia do Zé');
      expect(acc.slug).toBe('barbearia-do-ze');
      const est = await acc.get('/api/establishment').expect(200);
      expect(est.body.hours).toHaveLength(7);
      expect(est.body.hours.find((h: { weekday: number }) => h.weekday === 0).isOpen).toBe(false);

      const login = await http().post('/api/auth/login').send({ email: acc.email.toUpperCase(), password: 'senha-forte-1' }).expect(200);
      expect(login.body.token).toEqual(expect.any(String));
    });

    it('gera link único quando o nome se repete e aceita link escolhido', async () => {
      const a = await registerAccount(app, 'Nome Repetido');
      const b = await registerAccount(app, 'Nome Repetido');
      expect(a.slug).toBe('nome-repetido');
      expect(b.slug).toBe('nome-repetido-2');

      const custom = await http()
        .post('/api/auth/register')
        .send({ name: 'Outro', slug: 'meu-link-proprio', email: 'custom@kliq.test', password: 'senha-forte-1' })
        .expect(201);
      const est = await http().get('/api/establishment').set('Authorization', `Bearer ${custom.body.token}`).expect(200);
      expect(est.body.slug).toBe('meu-link-proprio');
    });

    it('recusa e-mail repetido', async () => {
      const acc = await registerAccount(app);
      await http().post('/api/auth/register').send({ name: 'Outro nome', email: acc.email, password: 'senha-forte-1' }).expect(409);
    });

    it('recusa senha errada e e-mail inexistente', async () => {
      const acc = await registerAccount(app);
      await http().post('/api/auth/login').send({ email: acc.email, password: 'errada-123' }).expect(401);
      await http().post('/api/auth/login').send({ email: 'ninguem@kliq.test', password: 'qualquer-1' }).expect(401);
    });

    it('valida os dados do cadastro', async () => {
      const res = await http().post('/api/auth/register').send({ name: 'A', email: 'invalido', password: '123' }).expect(400);
      expect(res.body.message).toEqual(expect.arrayContaining(['Informe um e-mail válido.', 'A senha precisa ter pelo menos 8 caracteres.']));
    });
  });

  describe('guard JWT', () => {
    it('bloqueia sem token e com token inválido', async () => {
      await http().get('/api/establishment').expect(401);
      await http().get('/api/establishment').set('Authorization', 'Bearer invalido').expect(401);
      await http().get('/api/establishment').set('Authorization', 'Basic abc').expect(401);
    });

    it('responde 404 se a conta do token não existe mais', async () => {
      const acc = await registerAccount(app);
      const { prisma } = { prisma: app.get((await import('../src/prisma/prisma.service')).PrismaService) };
      await prisma.establishment.delete({ where: { id: acc.id } });
      await acc.get('/api/establishment').expect(404);
    });
  });

  describe('estabelecimento', () => {
    it('atualiza dados e recusa link já usado', async () => {
      const a = await registerAccount(app);
      const b = await registerAccount(app);
      const res = await a.patch('/api/establishment', { name: 'Novo Nome', phone: '(11) 90000-0000', address: 'Rua A, 1', slug: 'link-novo-a' }).expect(200);
      expect(res.body).toMatchObject({ name: 'Novo Nome', phone: '(11) 90000-0000', address: 'Rua A, 1', slug: 'link-novo-a' });
      // mesmo link da própria conta é aceito
      await a.patch('/api/establishment', { slug: 'link-novo-a' }).expect(200);
      await b.patch('/api/establishment', { slug: 'link-novo-a' }).expect(409);
      await a.patch('/api/establishment', { slug: 'Link Inválido' }).expect(400);
    });

    it('salva o horário de funcionamento e valida', async () => {
      const acc = await registerAccount(app);
      const hours = ALL_WEEK.map((weekday) => ({ weekday, isOpen: weekday !== 1, open: '08:00', close: '20:00' }));
      const res = await acc.put('/api/establishment/hours', { hours }).expect(200);
      expect(res.body.hours[1]).toMatchObject({ weekday: 1, isOpen: false });
      expect(res.body.hours[2]).toMatchObject({ open: '08:00', close: '20:00' });

      // abre depois de fechar
      const bad = hours.map((h) => (h.weekday === 3 ? { ...h, open: '20:00', close: '08:00' } : h));
      await acc.put('/api/establishment/hours', { hours: bad }).expect(400);
      // dia repetido
      const dup = hours.map((h) => (h.weekday === 0 ? { ...h, weekday: 1 } : h));
      await acc.put('/api/establishment/hours', { hours: dup }).expect(400);
      // menos de 7 dias
      await acc.put('/api/establishment/hours', { hours: hours.slice(0, 3) }).expect(400);
    });
  });
});
