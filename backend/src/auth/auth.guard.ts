import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export type AuthPayload = { sub: string; email: string };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException('Faça login para continuar.');
    try {
      req.auth = await this.jwt.verifyAsync<AuthPayload>(token);
      return true;
    } catch {
      throw new UnauthorizedException('Sessão expirada. Faça login novamente.');
    }
  }
}

/** Id do estabelecimento logado */
export const EstablishmentId = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  return ctx.switchToHttp().getRequest().auth.sub;
});
