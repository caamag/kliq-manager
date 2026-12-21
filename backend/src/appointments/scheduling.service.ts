import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { randomInt } from 'crypto';
import { bookableProfessionalIds } from '../billing/seats';
import { PrismaService } from '../prisma/prisma.service';
import { SLOT_STEP_MIN, isValidDate, nowLocal, overlaps, toHHMM, toMin, weekdayOf } from '../common/time';

/** Até quantos dias à frente o cliente pode agendar */
export const BOOKING_WINDOW_DAYS = 60;

type Db = PrismaClient | Prisma.TransactionClient;

export type Slot = { time: string; available: boolean; professionalIds: string[] };

export type BookingInput = {
  serviceId: string;
  /** null = "qualquer um": o sistema sorteia entre os livres */
  professionalId: string | null;
  date: string;
  time: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
};

@Injectable()
export class SchedulingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Horários do dia para um serviço. Com professionalId, só daquele profissional. */
  async slots(establishmentId: string, serviceId: string, date: string, professionalId?: string | null, db: Db = this.prisma): Promise<Slot[]> {
    this.assertDate(date);
    const service = await db.service.findFirst({ where: { id: serviceId, establishmentId, active: true } });
    if (!service) throw new NotFoundException('Serviço não encontrado.');

    const weekday = weekdayOf(date);
    const hour = await db.businessHour.findUnique({ where: { establishmentId_weekday: { establishmentId, weekday } } });
    if (!hour || !hour.isOpen) return [];

    // Sem vaga paga (vagas extras vencidas), os últimos cadastrados não recebem agendamento
    const bookable = await bookableProfessionalIds(db, establishmentId);
    if (professionalId && bookable && !bookable.includes(professionalId)) return [];
    const pros = await db.professional.findMany({
      where: {
        establishmentId,
        active: true,
        ...(professionalId ? { id: professionalId } : bookable ? { id: { in: bookable } } : {}),
        services: { some: { serviceId } },
        shifts: { some: { weekday } },
        // folga avulsa no dia tira o profissional da agenda
        timeOffs: { none: { date } },
      },
      include: { shifts: { where: { weekday } } },
    });

    const busy = await db.appointment.findMany({
      where: { establishmentId, date, status: 'CONFIRMED', professionalId: { in: pros.map((p) => p.id) } },
      select: { professionalId: true, startMin: true, endMin: true },
    });

    const now = nowLocal();
    const slots: Slot[] = [];
    for (let start = hour.openMin; start + service.durationMin <= hour.closeMin; start += SLOT_STEP_MIN) {
      const end = start + service.durationMin;
      const past = date < now.date || (date === now.date && start <= now.min);
      const free = past
        ? []
        : pros
            .filter((p) => {
              const shift = p.shifts[0];
              return shift && start >= shift.startMin && end <= shift.endMin;
            })
            .filter((p) => !busy.some((b) => b.professionalId === p.id && overlaps(start, end, b.startMin, b.endMin)))
            .map((p) => p.id);
      slots.push({ time: toHHMM(start), available: free.length > 0, professionalIds: free });
    }
    return slots;
  }

  /** Reserva com lock no banco: dois clientes nunca pegam o mesmo profissional no mesmo horário. */
  async book(establishmentId: string, input: BookingInput) {
    const service = await this.prisma.service.findFirst({ where: { id: input.serviceId, establishmentId, active: true } });
    if (!service) throw new NotFoundException('Serviço não encontrado.');

    const appt = await this.prisma.$transaction(async (tx) => {
      // Serializa as reservas do mesmo estabelecimento no mesmo dia
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${establishmentId + ':' + input.date}))`;

      const slots = await this.slots(establishmentId, input.serviceId, input.date, input.professionalId, tx);
      const slot = slots.find((s) => s.time === input.time);
      if (!slot || !slot.available) {
        throw new ConflictException('Este horário acabou de ser reservado ou não está disponível.');
      }
      const professionalId = input.professionalId ?? slot.professionalIds[randomInt(slot.professionalIds.length)];
      const startMin = toMin(input.time);

      return tx.appointment.create({
        data: {
          code: await this.uniqueCode(tx),
          establishmentId,
          professionalId,
          serviceId: service.id,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.replace(/\D/g, ''),
          customerEmail: input.customerEmail.trim().toLowerCase(),
          date: input.date,
          startMin,
          endMin: startMin + service.durationMin,
          priceCents: service.priceCents,
        },
        include: { service: true, professional: true, establishment: true },
      });
    });

    return serializeAppointment(appt);
  }

  private assertDate(date: string) {
    if (!isValidDate(date)) throw new BadRequestException('Data inválida.');
    const today = nowLocal().date;
    const max = new Date(`${today}T00:00:00Z`);
    max.setUTCDate(max.getUTCDate() + BOOKING_WINDOW_DAYS);
    if (date > max.toISOString().slice(0, 10)) {
      throw new BadRequestException(`Só é possível agendar com até ${BOOKING_WINDOW_DAYS} dias de antecedência.`);
    }
  }

  private async uniqueCode(db: Db): Promise<string> {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (;;) {
      let code = 'KQ-';
      for (let i = 0; i < 5; i++) code += alphabet[randomInt(alphabet.length)];
      if (!(await db.appointment.findUnique({ where: { code } }))) return code;
    }
  }
}

type FullAppointment = Prisma.AppointmentGetPayload<{ include: { service: true; professional: true; establishment: true } }>;

export function serializeAppointment(a: FullAppointment) {
  return {
    id: a.id,
    code: a.code,
    status: a.status,
    cancelledByCustomer: a.cancelledByCustomer,
    date: a.date,
    start: toHHMM(a.startMin),
    end: toHHMM(a.endMin),
    priceCents: a.priceCents,
    customerName: a.customerName,
    customerPhone: a.customerPhone,
    customerEmail: a.customerEmail,
    service: { id: a.service.id, name: a.service.name, durationMin: a.service.durationMin },
    professional: { id: a.professional.id, name: a.professional.name },
    establishment: { name: a.establishment.name, slug: a.establishment.slug, address: a.establishment.address, phone: a.establishment.phone },
    createdAt: a.createdAt,
  };
}
