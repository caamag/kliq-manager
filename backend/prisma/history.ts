/**
 * Histórico de demonstração: produtos + ~6 meses de atendimentos e vendas passados.
 * Idempotente: apaga só o histórico gerado antes (códigos "HX-") e as vendas, e gera de novo.
 * Não mexe em serviços, profissionais, horários nem em agendamentos feitos de verdade.
 */
import { Prisma, PrismaClient } from '@prisma/client';

const FIRST = ['Lucas', 'Pedro', 'João', 'Marcos', 'Rafael', 'André', 'Felipe', 'Thiago', 'Gustavo', 'Bruno', 'Diego', 'Rodrigo', 'Caio', 'Mateus', 'Vinícius', 'Gabriel', 'Leonardo', 'Daniel', 'Eduardo', 'Henrique'];
const LAST = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Pereira', 'Costa', 'Rocha', 'Almeida', 'Nunes', 'Mendes', 'Ribeiro', 'Martins', 'Barbosa', 'Araújo'];

const DEMO_PRODUCTS = [
  { name: 'Pomada modeladora', description: 'Fixação média, efeito seco', priceCents: 4500, stock: 18 },
  { name: 'Óleo para barba', description: 'Hidrata e perfuma, 30 ml', priceCents: 3900, stock: 12 },
  { name: 'Shampoo anticaspa', description: null, priceCents: 3200, stock: 9 },
  { name: 'Balm pós-barba', description: 'Acalma a pele depois do barbear', priceCents: 3500, stock: 3 },
  { name: 'Cera matte', description: 'Fixação forte, sem brilho', priceCents: 4200, stock: 0 },
];

/** Gerador pseudoaleatório com semente fixa: o histórico sai igual toda vez */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

export async function addHistory(prisma: PrismaClient, establishmentId: string) {
  const rand = rng(20261208);
  const pick = <T>(l: T[]) => l[Math.floor(rand() * l.length)];

  // Produtos: cria os de exemplo só se o estabelecimento ainda não tiver nenhum
  if ((await prisma.product.count({ where: { establishmentId } })) === 0) {
    await prisma.product.createMany({ data: DEMO_PRODUCTS.map((p) => ({ ...p, establishmentId })) });
  }
  const products = await prisma.product.findMany({ where: { establishmentId } });

  const pros = await prisma.professional.findMany({
    where: { establishmentId, active: true },
    include: { shifts: true, services: { include: { service: true } } },
  });

  await prisma.appointment.deleteMany({ where: { establishmentId, code: { startsWith: 'HX-' } } });
  await prisma.productSale.deleteMany({ where: { establishmentId } });

  const end = today();
  const [y, m] = end.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1 - 5, 1));
  const totalDays = Math.round((Date.parse(`${end}T00:00:00Z`) - start.getTime()) / 86400000);

  const customers = Array.from({ length: 140 }, () => ({
    name: `${pick(FIRST)} ${pick(LAST)}`,
    phone: `119${String(Math.floor(rand() * 1e8)).padStart(8, '0')}`,
  }));

  const appts: Prisma.AppointmentCreateManyInput[] = [];
  const sales: Prisma.ProductSaleCreateManyInput[] = [];
  let n = 0;

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const date = iso(d);
    if (date >= end) break; // só dias passados
    const weekday = d.getUTCDay();
    const growth = 0.55 + (i / totalDays) * 0.45; // movimento cresce ao longo dos meses

    for (const p of pros) {
      const shift = p.shifts.find((s) => s.weekday === weekday);
      if (!shift || !p.services.length) continue;
      let cursor = shift.startMin;
      while (cursor < shift.endMin) {
        const svc = pick(p.services).service;
        if (cursor + svc.durationMin > shift.endMin) break;
        const busy = rand() < 0.62 * growth * (weekday === 5 || weekday === 6 ? 1.25 : 1);
        if (busy) {
          const c = pick(customers);
          appts.push({
            code: `HX-${(n++).toString(36).toUpperCase().padStart(5, '0')}`,
            establishmentId,
            professionalId: p.id,
            serviceId: svc.id,
            customerName: c.name,
            customerPhone: c.phone,
            customerEmail: `${c.name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}@exemplo.com`,
            date,
            startMin: cursor,
            endMin: cursor + svc.durationMin,
            priceCents: svc.priceCents,
            status: rand() < 0.08 ? 'CANCELLED' : 'CONFIRMED',
          });
          cursor += Math.ceil(svc.durationMin / 30) * 30;
        } else {
          cursor += 30;
        }
      }
    }

    // Vendas de produtos no balcão
    if (weekday !== 0 && products.length) {
      const count = Math.floor(rand() * 4 * growth);
      for (let k = 0; k < count; k++) {
        const prod = pick(products);
        const quantity = rand() < 0.8 ? 1 : 2;
        sales.push({ establishmentId, productId: prod.id, quantity, unitPriceCents: prod.priceCents, totalCents: prod.priceCents * quantity, date });
      }
    }
  }

  await prisma.appointment.createMany({ data: appts });
  await prisma.productSale.createMany({ data: sales });
  return { appointments: appts.length, sales: sales.length, products: products.length };
}
