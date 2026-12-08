import { INestApplication } from '@nestjs/common';
import { createApp, dateIn, registerAccount } from './helpers';

describe('Produtos, estoque e vendas', () => {
  let app: INestApplication;
  beforeAll(async () => {
    ({ app } = await createApp());
  });
  afterAll(() => app.close());

  it('CRUD de produto', async () => {
    const acc = await registerAccount(app);
    const p = (await acc.post('/api/products', { name: ' Pomada ', description: ' Fixação média ', priceCents: 4500, stock: 10 }).expect(201)).body;
    expect(p).toMatchObject({ name: 'Pomada', description: 'Fixação média', stock: 10 });

    const upd = (await acc.put(`/api/products/${p.id}`, { name: 'Pomada matte', description: '', priceCents: 5000, stock: 8 }).expect(200)).body;
    expect(upd).toMatchObject({ name: 'Pomada matte', description: null, priceCents: 5000, stock: 8 });

    expect((await acc.get('/api/products').expect(200)).body).toHaveLength(1);
    await acc.del(`/api/products/${p.id}`).expect(200, { deleted: true });
    await acc.del(`/api/products/${p.id}`).expect(404);
    await acc.post('/api/products', { name: 'X', priceCents: -1, stock: -1 }).expect(400);
  });

  it('venda baixa o estoque, nunca deixa negativo e pode ser desfeita', async () => {
    const acc = await registerAccount(app);
    const p = (await acc.post('/api/products', { name: 'Óleo', priceCents: 3900, stock: 3 })).body;

    const sold = (await acc.post(`/api/products/${p.id}/sales`, { quantity: 2 }).expect(201)).body;
    expect(sold.product.stock).toBe(1);
    expect(sold.sale).toMatchObject({ quantity: 2, unitPriceCents: 3900, totalCents: 7800 });

    const insufficient = await acc.post(`/api/products/${p.id}/sales`, { quantity: 2 }).expect(400);
    expect(insufficient.body.message).toContain('Estoque insuficiente');

    await acc.post(`/api/products/${p.id}/sales`, { quantity: 1, date: dateIn(1) }).expect(400);
    await acc.post(`/api/products/${p.id}/sales`, { quantity: 0 }).expect(400);

    // venda com data retroativa
    await acc.post(`/api/products/${p.id}/sales`, { quantity: 1, date: dateIn(-3) }).expect(201);

    const sales = (await acc.get(`/api/products/sales?from=${dateIn(-10)}&to=${dateIn(0)}`).expect(200)).body;
    expect(sales).toHaveLength(2);
    expect(sales[0].productName).toBe('Óleo');

    await acc.del(`/api/products/sales/${sold.sale.id}`).expect(200, { undone: true });
    const after = (await acc.get('/api/products')).body[0];
    expect(after.stock).toBe(2);
    await acc.del(`/api/products/sales/${sold.sale.id}`).expect(404);
  });

  it('repõe estoque e protege dados de outras contas', async () => {
    const a = await registerAccount(app);
    const b = await registerAccount(app);
    const p = (await a.post('/api/products', { name: 'Balm', priceCents: 3500, stock: 0 })).body;

    const restocked = (await a.post(`/api/products/${p.id}/restock`, { quantity: 5 }).expect(201)).body;
    expect(restocked.stock).toBe(5);
    await a.post(`/api/products/${p.id}/restock`, { quantity: 0 }).expect(400);

    await b.post(`/api/products/${p.id}/sales`, { quantity: 1 }).expect(404);
    await b.post(`/api/products/${p.id}/restock`, { quantity: 1 }).expect(404);
    await b.put(`/api/products/${p.id}`, { name: 'Hack', priceCents: 1, stock: 1 }).expect(404);
    expect((await b.get(`/api/products/sales?from=${dateIn(-1)}&to=${dateIn(0)}`)).body).toEqual([]);
  });
});
