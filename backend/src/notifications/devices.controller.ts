import { Body, Controller, Delete, HttpCode, Param, Put, UseGuards } from '@nestjs/common';
import { AllowProfessional, AuthGuard, AuthUser, CurrentUser } from '../auth/auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDeviceDto } from './devices.dto';

/** Aparelhos do usuário logado que recebem push (o app registra depois do login e remove no logout) */
@Controller('me/devices')
@UseGuards(AuthGuard)
@AllowProfessional()
export class DevicesController {
  constructor(private readonly prisma: PrismaService) {}

  /** Idempotente: o mesmo token passa a ser deste login (o aparelho pode ter trocado de conta) */
  @Put()
  @HttpCode(204)
  async register(@CurrentUser() user: AuthUser, @Body() dto: RegisterDeviceDto) {
    const data = {
      establishmentId: user.establishmentId,
      professionalId: user.professionalId,
      platform: dto.platform ?? 'android',
      lang: dto.lang ?? 'pt',
    };
    await this.prisma.deviceToken.upsert({ where: { token: dto.token }, create: { token: dto.token, ...data }, update: data });
  }

  /** Só apaga se o token for deste login: ninguém desliga o aparelho de outra conta */
  @Delete(':token')
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param('token') token: string) {
    await this.prisma.deviceToken.deleteMany({
      where: { token, establishmentId: user.establishmentId, professionalId: user.professionalId },
    });
  }
}
