import { Body, Controller, Get, Patch, Put, UseGuards } from '@nestjs/common';
import { AllowProfessional, AuthGuard, EstablishmentId } from '../auth/auth.guard';
import { UpdateEstablishmentDto, UpdateHoursDto } from './establishment.dto';
import { EstablishmentService } from './establishment.service';

@Controller('establishment')
@UseGuards(AuthGuard)
export class EstablishmentController {
  constructor(private readonly service: EstablishmentService) {}

  /** Leitura liberada para o profissional (telas de estabelecimento, funcionamento e QR code) */
  @Get()
  @AllowProfessional()
  get(@EstablishmentId() id: string) {
    return this.service.get(id);
  }

  @Patch()
  update(@EstablishmentId() id: string, @Body() dto: UpdateEstablishmentDto) {
    return this.service.update(id, dto);
  }

  @Put('hours')
  updateHours(@EstablishmentId() id: string, @Body() dto: UpdateHoursDto) {
    return this.service.updateHours(id, dto);
  }
}
