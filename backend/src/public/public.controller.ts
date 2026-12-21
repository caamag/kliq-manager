import { timingSafeEqual } from 'crypto';
import {
  Body, ConflictException, Controller, Get, HttpCode, HttpException, HttpStatus, NotFoundException, Param, ParseUUIDPipe, Post, Query,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AppointmentCodeDto, BookingDto, SlotsQueryDto } from '../appointments/appointments.dto';
import { bookableProfessionalIds } from '../billing/seats';
import { BOOKING_WINDOW_DAYS, SchedulingService } from '../appointments/scheduling.service';
import { serializeHour } from '../establishment/establishment.service';
import { nowLocal, toHHMM, toMin } from '../common/time';
import { NotificationsService } from '../notifications/notifications.service';

/** Depois de tantas tentativas com código errado, o link de cancelamento trava */
export const MAX_CODE_ATTEMPTS = 10;

const FULL = { service: true, professional: true, establishment: true } as const;
type FullAppointment = Prisma.AppointmentGetPayload<{ include: typeof FULL }>;

/** Aceita "kq-7h2px", "KQ 7H2PX", "7H2PX"... e devolve no formato "KQ-7H2PX" */
export function normalizeCode(input: string): string {
  let s = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length === 7 && s.startsWith('KQ')) s = s.slice(2);
  return `KQ-${s}`;
}

function sameCode(real: string, typed: string): boolean {
  const a = Buffer.from(real);
  const b = Buffer.from(normalizeCode(typed));
  return a.length === b.length && timingSafeEqual(a, b);
}

function hasNotStarted(a: { date: string; startMin: number }): boolean {
  const now = nowLocal();
  return a.date > now.date || (a.date === now.date && a.startMin > now.min);
}

/** O que o cliente vê no link de cancelamento: sem telefone/e-mail, só o necessário */
function customerView(a: FullAppointment) {
  return {
    id: a.id,
    status: a.status,
    cancelledByCustomer: a.cancelledByCustomer,
    date: a.date,
    start: toHHMM(a.startMin),
    end: toHHMM(a.endMin),
    priceCents: a.priceCents,
    customerFirstName: a.customerName.split(' ')[0],
    service: { name: a.service.name, durationMin: a.service.durationMin },
    professional: { name: a.professional.name },
    establishment: { name: a.establishment.name, slug: a.establishment.slug, address: a.establishment.address, phone: a.establishment.phone },
    canCancel: a.status === 'CONFIRMED' && hasNotStarted(a),
  };
}

/** Rotas abertas, usadas pela página de agendamento do cliente final */
@Controller('public/:slug')
export class PublicController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduling: SchedulingService,
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  async info(@Param('slug') slug: string) {
    const est = await this.prisma.establishment.findUnique({
      where: { slug },
      include: {
        hours: { orderBy: { weekday: 'asc' } },
        services: { where: { active: true }, orderBy: { createdAt: 'asc' } },
        professionals: {
          where: { active: true },
          orderBy: { createdAt: 'asc' },
          include: { services: true, shifts: true },
        },
      },
    });
    if (!est) throw new NotFoundException('Estabelecimento não encontrado.');
    const bookable = await bookableProfessionalIds(this.prisma, est.id);
    const professionals = bookable ? est.professionals.filter((p) => bookable.includes(p.id)) : est.professionals;
    return {
      name: est.name,
      slug: est.slug,
      phone: est.phone,
      address: est.address,
      today: nowLocal().date,
      bookingWindowDays: BOOKING_WINDOW_DAYS,
      hours: est.hours.map(serializeHour),
      services: est.services.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        durationMin: s.durationMin,
        priceCents: s.priceCents,
      })),
      professionals: professionals.map((p) => ({
        id: p.id,
        name: p.name,
        serviceIds: p.services.map((s) => s.serviceId),
        weekdays: p.shifts.map((s) => s.weekday),
      })),
    };
  }

  @Get('slots')
  async slots(@Param('slug') slug: string, @Query() q: SlotsQueryDto) {
    const est = await this.find(slug);
    const slots = await this.scheduling.slots(est.id, q.serviceId, q.date, q.professionalId ?? null);
    // O cliente não precisa saber quem está livre, só se o horário está disponível
    return slots.map(({ time, available }) => ({ time, available }));
  }

  @Post('appointments')
  async book(@Param('slug') slug: string, @Body() dto: BookingDto) {
    const est = await this.find(slug);
    const appt = await this.scheduling.book(est.id, { ...dto, professionalId: dto.professionalId ?? null });
    // Avisa o admin e o profissional no app antes de responder (a Vercel congela a função depois da resposta)
    await this.notifications.notify('booked', {
      id: appt.id,
      establishmentId: est.id,
      professionalId: appt.professional.id,
      customerName: appt.customerName,
      date: appt.date,
      startMin: toMin(appt.start),
      service: appt.service,
      professional: appt.professional,
    });
    return appt;
  }

  /**
   * Cancelamento pelo cliente. O link do comprovante leva o id do agendamento (UUID, impossível de adivinhar)
   * e o cliente confirma com o código do agendamento, que funciona como senha.
   * O código vai no corpo (POST), nunca na URL, para não ficar em histórico nem em logs.
   */
  @Post('appointments/:id/lookup')
  @HttpCode(200)
  async lookup(@Param('slug') slug: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AppointmentCodeDto) {
    return customerView(await this.verifyCode(slug, id, dto.code));
  }

  @Post('appointments/:id/cancel')
  @HttpCode(200)
  async cancelByCustomer(@Param('slug') slug: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AppointmentCodeDto) {
    const appt = await this.verifyCode(slug, id, dto.code);
    if (appt.status === 'CANCELLED') return customerView(appt);
    if (!hasNotStarted(appt)) {
      throw new ConflictException('Este horário já passou e não pode mais ser cancelado. Fale com o estabelecimento.');
    }
    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: 'CANCELLED', cancelledByCustomer: true },
      include: FULL,
    });
    await this.notifications.notify('cancelled', updated);
    return customerView(updated);
  }

  private async verifyCode(slug: string, id: string, code: string) {
    const appt = await this.prisma.appointment.findFirst({ where: { id, establishment: { slug } }, include: FULL });
    // Mesma resposta para "não existe" e "código errado": o link não revela nada sem o código certo
    const notFound = new NotFoundException('Não encontramos um agendamento com esse código. Confira o código no seu comprovante.');
    if (!appt) throw notFound;
    if (appt.cancelAttempts >= MAX_CODE_ATTEMPTS) {
      throw new HttpException('Muitas tentativas com código incorreto. Para cancelar, fale com o estabelecimento.', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (!sameCode(appt.code, code)) {
      await this.prisma.appointment.update({ where: { id }, data: { cancelAttempts: { increment: 1 } } });
      throw notFound;
    }
    return appt;
  }

  private async find(slug: string) {
    const est = await this.prisma.establishment.findUnique({ where: { slug }, select: { id: true } });
    if (!est) throw new NotFoundException('Estabelecimento não encontrado.');
    return est;
  }
}
