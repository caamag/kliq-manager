import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

export type Role = 'admin' | 'professional';

/** Conteúdo do token. Tokens antigos (sem role) são do admin. */
export type AuthPayload = { sub: string; email: string; role?: Role; pid?: string; ver?: number };

/** Quem está logado, já conferido no banco */
export type AuthUser = { establishmentId: string; role: Role; professionalId: string | null };

const ALLOW_PROFESSIONAL = 'allowProfessional';

/**
 * Libera a rota também para o profissional. Sem isso, toda rota protegida é só do admin:
 * uma rota nova nasce fechada para o profissional.
 */
export const AllowProfessional = () => SetMetadata(ALLOW_PROFESSIONAL, true);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException('Faça login para continuar.');
    let payload: AuthPayload;
    try {
      payload = await this.jwt.verifyAsync<AuthPayload>(token);
    } catch {
      throw new UnauthorizedException('Sessão expirada. Faça login novamente.');
    }

    if (payload.role !== 'professional') {
      req.auth = payload;
      req.user = { establishmentId: payload.sub, role: 'admin', professionalId: null } satisfies AuthUser;
      return true;
    }

    // Profissional: confere a cada requisição. Excluído, sem senha ou com senha trocada = acesso encerrado.
    const pro = payload.pid
      ? await this.prisma.professional.findFirst({
          where: { id: payload.pid, establishmentId: payload.sub },
          select: { passwordHash: true, sessionVersion: true },
        })
      : null;
    if (!pro || !pro.passwordHash || pro.sessionVersion !== payload.ver) {
      throw new UnauthorizedException('Seu acesso foi encerrado. Fale com o responsável pelo estabelecimento.');
    }
    const allowed = this.reflector.getAllAndOverride<boolean>(ALLOW_PROFESSIONAL, [ctx.getHandler(), ctx.getClass()]);
    if (!allowed) throw new ForbiddenException('Esta área é exclusiva do administrador da conta.');

    req.auth = payload;
    req.user = { establishmentId: payload.sub, role: 'professional', professionalId: payload.pid! } satisfies AuthUser;
    return true;
  }
}

/** Id do estabelecimento logado (admin ou profissional) */
export const EstablishmentId = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  return (ctx.switchToHttp().getRequest().user as AuthUser).establishmentId;
});

/** Usuário logado */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user as AuthUser;
});
