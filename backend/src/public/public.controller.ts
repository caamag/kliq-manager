import { Body, Controller, Get, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BookingDto, SlotsQueryDto } from '../appointments/appointments.dto';
import { BOOKING_WINDOW_DAYS, SchedulingService } from '../appointments/scheduling.service';
import { serializeHour } from '../establishment/establishment.service';
import { nowLocal } from '../common/time';

/** Rotas abertas, usadas pela página de agendamento do cliente final */
@Controller('public/:slug')
export class PublicController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduling: SchedulingService,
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
      professionals: est.professionals.map((p) => ({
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
    return this.scheduling.book(est.id, { ...dto, professionalId: dto.professionalId ?? null });
  }

  private async find(slug: string) {
    const est = await this.prisma.establishment.findUnique({ where: { slug }, select: { id: true } });
    if (!est) throw new NotFoundException('Estabelecimento não encontrado.');
    return est;
  }
}
