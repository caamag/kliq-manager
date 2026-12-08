import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './auth.dto';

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
    if (await this.prisma.establishment.findUnique({ where: { email } })) {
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
    return this.session(est.id, est.email);
  }

  async login(dto: LoginDto) {
    const est = await this.prisma.establishment.findUnique({ where: { email: dto.email.trim().toLowerCase() } });
    if (!est || !(await bcrypt.compare(dto.password, est.passwordHash))) {
      throw new UnauthorizedException('E-mail ou senha incorretos.');
    }
    return this.session(est.id, est.email);
  }

  private async session(id: string, email: string) {
    const token = await this.jwt.signAsync({ sub: id, email });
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
