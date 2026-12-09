import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthPayload } from './auth.guard';

const WRONG_LOGIN = 'E-mail ou senha incorretos.';

/** E-mail já usado para entrar no Kliq: por um admin ou por um profissional com acesso */
export async function emailTaken(prisma: PrismaService, email: string, exceptProfessionalId?: string) {
  const [est, pro] = await Promise.all([
    prisma.establishment.findUnique({ where: { email }, select: { id: true } }),
    prisma.professional.findFirst({
      where: { email, passwordHash: { not: null }, ...(exceptProfessionalId ? { id: { not: exceptProfessionalId } } : {}) },
      select: { id: true },
    }),
  ]);
  return Boolean(est || pro);
}

export const professionalPayload = (p: { id: string; establishmentId: string; email: string | null; sessionVersion: number }): AuthPayload => ({
  sub: p.establishmentId,
  email: p.email ?? '',
  role: 'professional',
  pid: p.id,
  ver: p.sessionVersion,
});

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'estabelecimento';
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    if (await emailTaken(this.prisma, email)) {
      throw new ConflictException('Já existe uma conta com este e-mail.');
    }
    const slug = await this.uniqueSlug(dto.slug ?? slugify(dto.name));
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const est = await this.prisma.establishment.create({
      data: {
        name: dto.name.trim(),
        slug,
        email,
        passwordHash,
        // Padrão: seg a sáb 09h–19h, domingo fechado
        hours: {
          create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
            weekday,
            isOpen: weekday !== 0,
            openMin: 9 * 60,
            closeMin: 19 * 60,
          })),
        },
      },
    });
    return this.session({ sub: est.id, email: est.email, role: 'admin' });
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const est = await this.prisma.establishment.findUnique({ where: { email } });
    if (est) {
      if (!(await bcrypt.compare(dto.password, est.passwordHash))) throw new UnauthorizedException(WRONG_LOGIN);
      return this.session({ sub: est.id, email: est.email, role: 'admin' });
    }
    // Profissional com acesso: o índice único garante no máximo um
    const pro = await this.prisma.professional.findFirst({ where: { email, passwordHash: { not: null } } });
    if (!pro?.passwordHash || !(await bcrypt.compare(dto.password, pro.passwordHash))) {
      throw new UnauthorizedException(WRONG_LOGIN);
    }
    return this.session(professionalPayload(pro));
  }

  private async session(payload: AuthPayload) {
    const token = await this.jwt.signAsync(payload);
    return { token };
  }

  private async uniqueSlug(base: string): Promise<string> {
    let slug = base;
    for (let i = 2; await this.prisma.establishment.findUnique({ where: { slug } }); i++) {
      slug = `${base}-${i}`;
    }
    return slug;
  }
}
