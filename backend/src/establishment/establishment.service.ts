import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BusinessHour } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toHHMM, toMin } from '../common/time';
import { UpdateEstablishmentDto, UpdateHoursDto } from './establishment.dto';

export const serializeHour = (h: BusinessHour) => ({
  weekday: h.weekday,
  isOpen: h.isOpen,
  open: toHHMM(h.openMin),
  close: toHHMM(h.closeMin),
});

@Injectable()
export class EstablishmentService {
  constructor(private readonly prisma: PrismaService) {}

  async get(id: string) {
    const est = await this.prisma.establishment.findUnique({
      where: { id },
      include: { hours: { orderBy: { weekday: 'asc' } } },
    });
    if (!est) throw new NotFoundException('Estabelecimento não encontrado.');
    return {
      id: est.id,
      name: est.name,
      slug: est.slug,
      email: est.email,
      phone: est.phone,
      address: est.address,
      hours: est.hours.map(serializeHour),
    };
  }

  async update(id: string, dto: UpdateEstablishmentDto) {
    if (dto.slug) {
      const other = await this.prisma.establishment.findUnique({ where: { slug: dto.slug } });
      if (other && other.id !== id) throw new ConflictException('Este link já está em uso. Escolha outro.');
    }
    await this.prisma.establishment.update({ where: { id }, data: dto });
    return this.get(id);
  }

  async updateHours(id: string, dto: UpdateHoursDto) {
    const days = new Set(dto.hours.map((h) => h.weekday));
    if (days.size !== 7) throw new BadRequestException('Informe os 7 dias da semana.');
    for (const h of dto.hours) {
      if (h.isOpen && toMin(h.open) >= toMin(h.close)) {
        throw new BadRequestException('O horário de abertura precisa ser antes do fechamento.');
      }
    }
    await this.prisma.$transaction(
      dto.hours.map((h) =>
        this.prisma.businessHour.upsert({
          where: { establishmentId_weekday: { establishmentId: id, weekday: h.weekday } },
          create: { establishmentId: id, weekday: h.weekday, isOpen: h.isOpen, openMin: toMin(h.open), closeMin: toMin(h.close) },
          update: { isOpen: h.isOpen, openMin: toMin(h.open), closeMin: toMin(h.close) },
        }),
      ),
    );
    return this.get(id);
  }
}
