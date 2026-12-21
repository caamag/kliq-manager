import type { Prisma, PrismaClient } from '@prisma/client';
import { graceDays, INCLUDED_PROFESSIONALS } from './plans';

type Db = PrismaClient | Prisma.TransactionClient;

const DAY_MS = 86_400_000;

/** O pacote ainda vale (pago, ou vencido há menos dias que a tolerância) */
export const packActive = (expiresAt: Date, now = Date.now()) => now < expiresAt.getTime() + graceDays() * DAY_MS;

/**
 * Vagas da equipe: as incluídas no plano mais as extras ainda válidas.
 * `packs` traz todos os pacotes (os vencidos também, para a tela oferecer a renovação).
 */
export async function seatInfo(db: Db, establishmentId: string) {
  const packs = await db.seatPack.findMany({ where: { establishmentId }, orderBy: { createdAt: 'asc' } });
  const now = Date.now();
  const extra = packs.filter((p) => packActive(p.expiresAt, now)).reduce((sum, p) => sum + p.quantity, 0);
  return {
    included: INCLUDED_PROFESSIONALS,
    extra,
    limit: INCLUDED_PROFESSIONALS + extra,
    packs: packs.map((p) => ({
      id: p.id,
      quantity: p.quantity,
      expiresAt: p.expiresAt.toISOString(),
      active: packActive(p.expiresAt, now),
      /** Venceu, mas ainda está na tolerância */
      inGrace: packActive(p.expiresAt, now) && now >= p.expiresAt.getTime(),
    })),
  };
}

/**
 * Profissionais que podem receber agendamentos. Com mais profissionais do que vagas
 * (vagas extras vencidas), ficam os primeiros cadastrados; os outros saem do agendamento
 * até a renovação, mas continuam cadastrados, com a agenda e o histórico.
 * null = todos podem.
 */
export async function bookableProfessionalIds(db: Db, establishmentId: string): Promise<string[] | null> {
  const [{ limit }, pros] = await Promise.all([
    seatInfo(db, establishmentId),
    db.professional.findMany({ where: { establishmentId }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }),
  ]);
  if (pros.length <= limit) return null;
  return pros.slice(0, limit).map((p) => p.id);
}
