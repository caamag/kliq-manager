import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ServiceDto } from './services.dto';

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  list(establishmentId: string) {
    return this.prisma.service.findMany({ where: { establishmentId }, orderBy: { createdAt: 'asc' } });
  }

  create(establishmentId: string, dto: ServiceDto) {
    return this.prisma.service.create({ data: { ...dto, establishmentId } });
  }

  async update(establishmentId: string, id: string, dto: ServiceDto) {
    await this.ensure(establishmentId, id);
    return this.prisma.service.update({ where: { id }, data: dto });
  }

  async remove(establishmentId: string, id: string) {
    await this.ensure(establishmentId, id);
    // Serviço com histórico de agendamentos é só desativado, para não perder os registros
    const used = await this.prisma.appointment.count({ where: { serviceId: id } });
    if (used > 0) {
      await this.prisma.service.update({ where: { id }, data: { active: false } });
      return { deactivated: true };
    }
    await this.prisma.service.delete({ where: { id } });
    return { deleted: true };
  }

  private async ensure(establishmentId: string, id: string) {
    const s = await this.prisma.service.findFirst({ where: { id, establishmentId } });
    if (!s) throw new NotFoundException('Serviço não encontrado.');
  }
}
