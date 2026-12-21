import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { bookableProfessionalIds, seatInfo } from '../billing/seats';
import { PrismaService } from '../prisma/prisma.service';
import { isValidDate, nowLocal, toHHMM, toMin } from '../common/time';
import { ChangePasswordDto, MyProfileDto, ProfessionalDto, TimeOffDto } from './professionals.dto';
import { emailTaken, professionalPayload } from '../auth/auth.service';
import { JwtService } from '@nestjs/jwt';
import type { AuthUser } from '../auth/auth.guard';


/** Corrida entre dois cadastros com o mesmo e-mail: o índice único do banco barra o segundo */
const uniqueEmail = (e: unknown): never => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException('Este e-mail já é usado para entrar no Kliq. Use outro.');
  }
  throw e;
};

const include = { services: true, shifts: { orderBy: { weekday: 'asc' } } } satisfies Prisma.ProfessionalInclude;
type Full = Prisma.ProfessionalGetPayload<{ include: typeof include }>;

const serialize = (p: Full) => ({
  id: p.id,
  name: p.name,
  phone: p.phone,
  email: p.email,
  active: p.active,
  /** tem senha de acesso à plataforma */
  hasAccess: Boolean(p.passwordHash),
  serviceIds: p.services.map((s) => s.serviceId),
  shifts: p.shifts.map((s) => ({ weekday: s.weekday, start: toHHMM(s.startMin), end: toHHMM(s.endMin) })),
});

const serializeTimeOff = (t: { id: string; professionalId: string; date: string; reason: string | null; professional: { name: string } }) => ({
  id: t.id,
  professionalId: t.professionalId,
  professionalName: t.professional.name,
  date: t.date,
  reason: t.reason,
});

@Injectable()
export class ProfessionalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async list(establishmentId: string) {
    const [list, bookable] = await Promise.all([
      this.prisma.professional.findMany({ where: { establishmentId }, include, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }),
      bookableProfessionalIds(this.prisma, establishmentId),
    ]);
    // bookable = false: sem vaga paga (vagas extras vencidas), fora do agendamento online
    return list.map((p) => ({ ...serialize(p), bookable: !bookable || bookable.includes(p.id) }));
  }

  async create(establishmentId: string, dto: ProfessionalDto) {
    // Limite: os incluídos no plano mais as vagas extras ainda válidas
    const [count, { limit }] = await Promise.all([
      this.prisma.professional.count({ where: { establishmentId } }),
      seatInfo(this.prisma, establishmentId),
    ]);
    if (count >= limit) {
      throw new BadRequestException(`O limite é de ${limit} profissionais por estabelecimento.`);
    }
    if (!dto.password) throw new BadRequestException('Defina uma senha de acesso para o profissional.');
    await this.validate(establishmentId, dto);
    await this.ensureEmailFree(dto.email);
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const p = await this.prisma.professional.create({
      data: {
        establishmentId,
        ...this.base(dto),
        passwordHash,
        services: { create: dto.serviceIds.map((serviceId) => ({ serviceId })) },
        shifts: { create: this.shifts(dto) },
      },
      include,
    }).catch(uniqueEmail);
    return serialize(p);
  }

  async update(establishmentId: string, id: string, dto: ProfessionalDto) {
    await this.ensure(establishmentId, id);
    await this.validate(establishmentId, dto);
    await this.ensureEmailFree(dto.email, id);
    // Senha nova: troca e encerra as sessões abertas do profissional
    const access = dto.password ? { passwordHash: await bcrypt.hash(dto.password, 10), sessionVersion: { increment: 1 } } : {};
    const p = await this.prisma.$transaction(async (tx) => {
      await tx.professionalService.deleteMany({ where: { professionalId: id } });
      await tx.workShift.deleteMany({ where: { professionalId: id } });
      // Sessões encerradas: os aparelhos dele param de receber push até entrar de novo
      if (dto.password) await tx.deviceToken.deleteMany({ where: { professionalId: id } });
      return tx.professional.update({
        where: { id },
        data: {
          ...this.base(dto),
          ...access,
          services: { create: dto.serviceIds.map((serviceId) => ({ serviceId })) },
          shifts: { create: this.shifts(dto) },
        },
        include,
      });
    }).catch(uniqueEmail);
    return serialize(p);
  }

  async remove(establishmentId: string, id: string) {
    await this.ensure(establishmentId, id);
    await this.prisma.professional.delete({ where: { id } });
    return { deleted: true };
  }

  /** Folgas avulsas de hoje em diante */
  async listTimeOff(establishmentId: string) {
    const list = await this.prisma.timeOff.findMany({
      where: { professional: { establishmentId }, date: { gte: nowLocal().date } },
      include: { professional: { select: { name: true } } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
    return list.map(serializeTimeOff);
  }

  async addTimeOff(establishmentId: string, dto: TimeOffDto) {
    await this.ensure(establishmentId, dto.professionalId);
    if (!isValidDate(dto.date)) throw new BadRequestException('Data inválida.');
    if (dto.date < nowLocal().date) throw new BadRequestException('Escolha hoje ou uma data futura.');
    const exists = await this.prisma.timeOff.findUnique({ where: { professionalId_date: { professionalId: dto.professionalId, date: dto.date } } });
    if (exists) throw new ConflictException('Este profissional já tem folga marcada neste dia.');
    // Não deixa clientes sem atendimento: os agendamentos do dia precisam ser resolvidos antes
    const booked = await this.prisma.appointment.count({ where: { professionalId: dto.professionalId, date: dto.date, status: 'CONFIRMED' } });
    if (booked) {
      throw new ConflictException(
        `Há ${booked} agendamento(s) confirmado(s) com este profissional neste dia. Cancele-os na agenda antes de marcar a folga.`,
      );
    }
    const t = await this.prisma.timeOff.create({
      data: { professionalId: dto.professionalId, date: dto.date, reason: dto.reason?.trim() || null },
      include: { professional: { select: { name: true } } },
    });
    return serializeTimeOff(t);
  }

  async removeTimeOff(establishmentId: string, id: string) {
    const t = await this.prisma.timeOff.findFirst({ where: { id, professional: { establishmentId } } });
    if (!t) throw new NotFoundException('Folga não encontrada.');
    await this.prisma.timeOff.delete({ where: { id } });
    return { deleted: true };
  }

  // ---- Perfil do próprio profissional ----

  /** Quem está logado: o admin só recebe o papel; o profissional recebe o perfil e os serviços que pode escolher */
  async me(user: AuthUser) {
    if (user.role === 'admin') return { role: 'admin' as const };
    const [pro, services] = await Promise.all([
      this.prisma.professional.findUniqueOrThrow({ where: { id: user.professionalId! }, include }),
      this.prisma.service.findMany({ where: { establishmentId: user.establishmentId, active: true }, orderBy: { createdAt: 'asc' } }),
    ]);
    return {
      role: 'professional' as const,
      professional: serialize(pro),
      services: services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, priceCents: s.priceCents })),
    };
  }

  async updateMe(user: AuthUser, dto: MyProfileDto) {
    const id = this.professionalOnly(user);
    if (dto.serviceIds.length) {
      const owned = await this.prisma.service.count({ where: { establishmentId: user.establishmentId, active: true, id: { in: dto.serviceIds } } });
      if (owned !== new Set(dto.serviceIds).size) throw new BadRequestException('Serviço inválido.');
    }
    const email = dto.email.trim().toLowerCase();
    await this.ensureEmailFree(email, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.professionalService.deleteMany({ where: { professionalId: id } });
      await tx.professional.update({
        where: { id },
        data: {
          name: dto.name.trim(),
          phone: dto.phone.trim(),
          email,
          services: { create: [...new Set(dto.serviceIds)].map((serviceId) => ({ serviceId })) },
        },
      });
    }).catch(uniqueEmail);
    return this.me(user);
  }

  /** Troca a própria senha: encerra as outras sessões e devolve um token novo para esta */
  async changeMyPassword(user: AuthUser, dto: ChangePasswordDto) {
    const id = this.professionalOnly(user);
    const pro = await this.prisma.professional.findUniqueOrThrow({ where: { id } });
    if (!pro.passwordHash || !(await bcrypt.compare(dto.currentPassword, pro.passwordHash))) {
      // 400, não 401: o app trata 401 como sessão expirada e deslogaria
      throw new BadRequestException('A senha atual não confere.');
    }
    const [, updated] = await this.prisma.$transaction([
      // Os outros aparelhos saem; este registra o push de novo com o token novo
      this.prisma.deviceToken.deleteMany({ where: { professionalId: id } }),
      this.prisma.professional.update({
        where: { id },
        data: { passwordHash: await bcrypt.hash(dto.newPassword, 10), sessionVersion: { increment: 1 } },
      }),
    ]);
    return { token: await this.jwt.signAsync(professionalPayload(updated)) };
  }

  private professionalOnly(user: AuthUser) {
    if (user.role !== 'professional' || !user.professionalId) throw new ForbiddenException('Disponível apenas para profissionais.');
    return user.professionalId;
  }

  private async ensureEmailFree(email: string, exceptProfessionalId?: string) {
    if (await emailTaken(this.prisma, email.trim().toLowerCase(), exceptProfessionalId)) {
      throw new ConflictException('Este e-mail já é usado para entrar no Kliq. Use outro.');
    }
  }

  private base(dto: ProfessionalDto) {
    return {
      name: dto.name.trim(),
      phone: dto.phone.trim(),
      email: dto.email.trim().toLowerCase(),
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
