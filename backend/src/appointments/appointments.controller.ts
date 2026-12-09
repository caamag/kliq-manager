import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AllowProfessional, AuthGuard, AuthUser, CurrentUser, EstablishmentId } from '../auth/auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { BookingDto, ListQueryDto, SlotsQueryDto } from './appointments.dto';
import { SchedulingService, serializeAppointment } from './scheduling.service';

const include = { service: true, professional: true, establishment: true } as const;

@Controller('appointments')
@UseGuards(AuthGuard)
export class AppointmentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduling: SchedulingService,
  ) {}

  /** O profissional só enxerga os próprios agendamentos (inclusive os cancelados) */
  @Get()
  @AllowProfessional()
  async list(@CurrentUser() user: AuthUser, @Query() q: ListQueryDto) {
    const list = await this.prisma.appointment.findMany({
      where: {
        establishmentId: user.establishmentId,
        ...(user.role === 'professional' ? { professionalId: user.professionalId! } : {}),
        date: { gte: q.from, lte: q.to },
      },
      include,
      orderBy: [{ date: 'asc' }, { startMin: 'asc' }],
    });
    return list.map(serializeAppointment);
  }

  @Get('slots')
  slots(@EstablishmentId() est: string, @Query() q: SlotsQueryDto) {
    return this.scheduling.slots(est, q.serviceId, q.date, q.professionalId ?? null);
  }

  /** Agendamento manual feito pelo próprio estabelecimento */
  @Post()
  create(@EstablishmentId() est: string, @Body() dto: BookingDto) {
    return this.scheduling.book(est, { ...dto, professionalId: dto.professionalId ?? null });
  }

  @Patch(':id/cancel')
  async cancel(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string) {
    const appt = await this.prisma.appointment.findFirst({ where: { id, establishmentId: est } });
    if (!appt) throw new NotFoundException('Agendamento não encontrado.');
    const updated = await this.prisma.appointment.update({ where: { id }, data: { status: 'CANCELLED' }, include });
    return serializeAppointment(updated);
  }
}
