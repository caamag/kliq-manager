/**
 * Dados de demonstração (apenas para desenvolvimento local).
 * Conta: SEED_EMAIL / SEED_PASSWORD do backend/.env (padrão demo@kliq.app / kliq1234)
 * Página pública: /b/barbearia-centro
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { addHistory } from './history';

// Lê o backend/.env (sem sobrescrever variáveis já definidas)
const envFile = join(__dirname, '..', '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const SEED_EMAIL = (process.env.SEED_EMAIL || 'demo@kliq.app').toLowerCase();
const SEED_PASSWORD = process.env.SEED_PASSWORD || 'kliq1234';

const prisma = new PrismaClient();
const h = (hh: number, mm = 0) => hh * 60 + mm;

async function main() {
  await prisma.establishment.deleteMany({ where: { OR: [{ email: SEED_EMAIL }, { slug: 'barbearia-centro' }] } });

  const est = await prisma.establishment.create({
    data: {
      name: 'Barbearia Centro',
      slug: 'barbearia-centro',
      email: SEED_EMAIL,
      passwordHash: await bcrypt.hash(SEED_PASSWORD, 10),
      phone: '(11) 90000-0000',
      address: 'Rua das Flores, 120 — Centro',
      hours: {
        create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
          weekday,
          isOpen: weekday !== 0,
          openMin: h(9),
          closeMin: weekday === 6 ? h(17) : h(19),
        })),
      },
    },
  });

  const [corte, barba, combo, sobrancelha] = await Promise.all(
    [
      { name: 'Corte masculino', durationMin: 45, priceCents: 4500 },
      { name: 'Barba', durationMin: 30, priceCents: 3500 },
      { name: 'Corte + barba', durationMin: 75, priceCents: 7500 },
      { name: 'Sobrancelha', durationMin: 15, priceCents: 2000 },
    ].map((s) => prisma.service.create({ data: { ...s, establishmentId: est.id } })),
  );

  const pros = [
    { name: 'Rafael Oliveira', phone: '(11) 91234-5678', email: 'rafael@exemplo.com', services: [corte, barba, combo], days: [1, 2, 3, 4, 5, 6], start: h(9), end: h(18) },
    { name: 'Diego Santos', phone: '(11) 99876-5432', email: 'diego@exemplo.com', services: [corte, combo, sobrancelha], days: [2, 3, 4, 5, 6], start: h(10), end: h(19) },
    { name: 'Bruno Ferreira', phone: '(11) 95555-1212', email: 'bruno@exemplo.com', services: [corte, barba], days: [1, 2, 4, 5, 6], start: h(13), end: h(19) },
  ];
  for (const p of pros) {
    await prisma.professional.create({
      data: {
        establishmentId: est.id,
        name: p.name,
        phone: p.phone,
        email: p.email,
        services: { create: p.services.map((s) => ({ serviceId: s.id })) },
        shifts: { create: p.days.map((weekday) => ({ weekday, startMin: p.start, endMin: weekday === 6 ? Math.min(p.end, h(17)) : p.end })) },
      },
    });
  }

  const hist = await addHistory(prisma, est.id);
  console.log(`Seed pronto: conta ${SEED_EMAIL} — página pública /b/barbearia-centro (${hist.appointments} atendimentos e ${hist.sales} vendas de histórico)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
