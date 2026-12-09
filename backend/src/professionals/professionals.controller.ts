import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { AllowProfessional, AuthGuard, AuthUser, CurrentUser, EstablishmentId } from '../auth/auth.guard';
import { ChangePasswordDto, MyProfileDto, ProfessionalDto, TimeOffDto } from './professionals.dto';
import { ProfessionalsService } from './professionals.service';

@Controller('professionals')
@UseGuards(AuthGuard)
export class ProfessionalsController {
  constructor(private readonly pros: ProfessionalsService) {}

  @Get()
  list(@EstablishmentId() est: string) {
    return this.pros.list(est);
  }

  @Get('time-off')
  listTimeOff(@EstablishmentId() est: string) {
    return this.pros.listTimeOff(est);
  }

  @Post('time-off')
  addTimeOff(@EstablishmentId() est: string, @Body() dto: TimeOffDto) {
    return this.pros.addTimeOff(est, dto);
  }

  @Delete('time-off/:id')
  removeTimeOff(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.pros.removeTimeOff(est, id);
  }

  @Post()
  create(@EstablishmentId() est: string, @Body() dto: ProfessionalDto) {
    return this.pros.create(est, dto);
  }

  @Put(':id')
  update(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ProfessionalDto) {
    return this.pros.update(est, id, dto);
  }

  @Delete(':id')
  remove(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.pros.remove(est, id);
  }
}

/** Quem está logado e o perfil do próprio profissional */
@Controller('me')
@UseGuards(AuthGuard)
@AllowProfessional()
export class MeController {
  constructor(private readonly pros: ProfessionalsService) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.pros.me(user);
  }

  @Put()
  update(@CurrentUser() user: AuthUser, @Body() dto: MyProfileDto) {
    return this.pros.updateMe(user, dto);
  }

  @Post('password')
  @HttpCode(200)
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.pros.changeMyPassword(user, dto);
  }
}
