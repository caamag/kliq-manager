import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { nowLocal } from '../src/common/time';
import { createApp, dateIn, registerAccount, setupShop } from './helpers';

/** Primeiro dia do mês, `back` meses atrás */
function monthStart(back: number) {
  const [y, m] = nowLocal().date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10);
}

describe('Resultados', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  beforeAll(async () => {
    ({ app, prisma } = await createApp());
  });
  afterAll(() => app.close());

  it('consolida serviços, produtos, rankings, matriz e dias da semana', async () => {
    const acc = await registerAccount(app);
    const { service, pros } = await setupShop(acc, { pros: 2 });
    const barba = (await acc.post('/api/services', { name: 'Barba', durationMin: 30, priceCents: 3000 })).body;

    let n = 0;
    const appt = (date: string, opts: { serviceId?: string; priceCents?: number; professionalId?: string; status?: 'CONFIRMED' | 'CANCELLED'; phone?: string } = {}) =>
      prisma.appointment.create({
        data: {
          code: `T-${Date.now()}-${n++}`,
          establishmentId: acc.id,
          serviceId: opts.serviceId ?? service.id,
          professionalId: opts.professionalId ?? pros[0].id,
          customerName: 'Cliente',
          customerPhone: opts.phone ?? '11900000001',
          customerEmail: 'c@exemplo.com',
          date,
          startMin: 600,
          endMin: 660,
          priceCents: opts.priceCents ?? 5000,
          status: opts.status ?? 'CONFIRMED',
        },
      });

    const thisMonth = monthStart(0);
    const twoMonthsAgo = monthStart(2);
    await appt(twoMonthsAgo);
    await appt(twoMonthsAgo, { serviceId: barba.id, priceCents: 3000, professionalId: pros[1].id, phone: '11900000002' });
    await appt(thisMonth, { status: 'CANCELLED' });
    await appt(monthStart(7)); // fora da janela de 6 meses
    await appt(dateIn(3)); // futuro: ainda não realizado

    const product = (await acc.post('/api/products', { name: 'Pomada', priceCents: 4000, stock: 10 })).body;
    await acc.post(`/api/products/${product.id}/sales`, { quantity: 2, date: twoMonthsAgo }).expect(201);

    const r = (await acc.get('/api/reports').expect(200)).body;
    expect(r.months).toHaveLength(6);
    expect(r.from).toBe(`${monthStart(5)}`);
    expect(r.totals).toMatchObject({
      servicesCents: 8000,
      productsCents: 8000,
      revenueCents: 16000,
      servicesCount: 2,
      productsUnits: 2,
      avgTicketCents: 4000,
      uniqueCustomers: 2,
      stockValueCents: 8 * 4000,
    });
    expect(r.totals.cancelRate).toBeCloseTo(1 / 3);

    const m2 = r.months.find((m: { month: string }) => m.month === twoMonthsAgo.slice(0, 7));
    expect(m2).toMatchObject({ servicesCount: 2, servicesCents: 8000, productsUnits: 2, productsCents: 8000, cancelled: 0 });
    expect(r.months[5].cancelled).toBe(1);

    expect(r.byService.map((s: { name: string }) => s.name)).toEqual(['Corte', 'Barba']);
    expect(r.byProfessional).toHaveLength(2);
    expect(r.byProduct[0]).toMatchObject({ name: 'Pomada', units: 2, revenueCents: 8000 });
    expect(r.matrix.cells).toHaveLength(2);
    expect(r.matrix.services).toHaveLength(2);
    expect(r.weekdays.reduce((a: number, b: number) => a + b, 0)).toBe(2);
  });

  it('limita o período entre 1 e 6 meses e funciona sem dados', async () => {
    const acc = await registerAccount(app);
    expect((await acc.get('/api/reports?months=1').expect(200)).body.months).toHaveLength(1);
    expect((await acc.get('/api/reports?months=24').expect(200)).body.months).toHaveLength(6);
    const empty = (await acc.get('/api/reports?months=0').expect(200)).body;
    expect(empty.months).toHaveLength(6);
    expect(empty.totals).toMatchObject({ revenueCents: 0, avgTicketCents: 0, cancelRate: 0 });
  });
});
