/**
 * Adiciona produtos e ~6 meses de histórico à conta SEED_EMAIL (backend/.env) SEM apagar
 * o que você já cadastrou. Rode com o `npm run dev` ligado: `npm run seed:history`.
 */
import { PrismaClient } from '@prisma/client';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { addHistory } from './history';

const envFile = join(__dirname, '..', '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.SEED_EMAIL || 'demo@kliq.app').toLowerCase();
  const est = await prisma.establishment.findUnique({ where: { email } });
  if (!est) throw new Error(`Conta ${email} não encontrada. Rode "npm run seed" primeiro.`);
  const r = await addHistory(prisma, est.id);
  console.log(`Histórico criado para ${est.name}: ${r.appointments} atendimentos, ${r.sales} vendas, ${r.products} produtos.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
