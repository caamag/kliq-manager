import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toHHMM, toMin } from '../common/time';
import { ProfessionalDto } from './professionals.dto';

export const MAX_PROFESSIONALS = 5;

const include = { services: true, shifts: { orderBy: { weekday: 'asc' } } } satisfies Prisma.ProfessionalInclude;
type Full = Prisma.ProfessionalGetPayload<{ include: typeof include }>;

const serialize = (p: Full) => ({
  id: p.id,
  name: p.name,
  phone: p.phone,
  email: p.email,
  active: p.active,
  serviceIds: p.services.map((s) => s.serviceId),
  shifts: p.shifts.map((s) => ({ weekday: s.weekday, start: toHHMM(s.startMin), end: toHHMM(s.endMin) })),
});

@Injectable()
export class ProfessionalsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(establishmentId: string) {
    const list = await this.prisma.professional.findMany({ where: { establishmentId }, include, orderBy: { createdAt: 'asc' } });
    return list.map(serialize);
  }

  async create(establishmentId: string, dto: ProfessionalDto) {
    const count = await this.prisma.professional.count({ where: { establishmentId } });
    if (count >= MAX_PROFESSIONALS) {
      throw new BadRequestException(`O limite é de ${MAX_PROFESSIONALS} profissionais por estabelecimento.`);
    }
    await this.validate(establishmentId, dto);
    const p = await this.prisma.professional.create({
      data: {
        establishmentId,
        ...this.base(dto),
        services: { create: dto.serviceIds.map((serviceId) => ({ serviceId })) },
        shifts: { create: this.shifts(dto) },
      },
      include,
    });
    return serialize(p);
  }

  async update(establishmentId: string, id: string, dto: ProfessionalDto) {
    await this.ensure(establishmentId, id);
    await this.validate(establishmentId, dto);
    const p = await this.prisma.$transaction(async (tx) => {
      await tx.professionalService.deleteMany({ where: { professionalId: id } });
      await tx.workShift.deleteMany({ where: { professionalId: id } });
      return tx.professional.update({
        where: { id },
        data: {
          ...this.base(dto),
          services: { create: dto.serviceIds.map((serviceId) => ({ serviceId })) },
          shifts: { create: this.shifts(dto) },
        },
        include,
      });
    });
    return serialize(p);
  }

  async remove(establishmentId: string, id: string) {
    await this.ensure(establishmentId, id);
    await this.prisma.professional.delete({ where: { id } });
    return { deleted: true };
  }

  private base(dto: ProfessionalDto) {
    return {
      name: dto.name.trim(),
      phone: dto.phone?.trim() || null,
      email: dto.email?.trim().toLowerCase() || null,
      active: dto.active ?? true,
    };
  }

  private shifts(dto: ProfessionalDto) {
    return dto.shifts.map((s) => ({ weekday: s.weekday, startMin: toMin(s.start), endMin: toMin(s.end) }));
  }

  private async validate(establishmentId: string, dto: ProfessionalDto) {
    const days = new Set(dto.shifts.map((s) => s.weekday));
    if (days.size !== dto.shifts.length) throw new BadRequestException('Só um turno por dia da semana.');
    for (const s of dto.shifts) {
      if (toMin(s.start) >= toMin(s.end)) throw new BadRequestException('O início do turno precisa ser antes do fim.');
    }
    if (dto.serviceIds.length) {
      const owned = await this.prisma.service.count({ where: { establishmentId, id: { in: dto.serviceIds } } });
      if (owned !== new Set(dto.serviceIds).size) throw new BadRequestException('Serviço inválido.');
    }
  }

  private async ensure(establishmentId: string, id: string) {
    const p = await this.prisma.professional.findFirst({ where: { id, establishmentId } });
    if (!p) throw new NotFoundException('Profissional não encontrado.');
  }
}
