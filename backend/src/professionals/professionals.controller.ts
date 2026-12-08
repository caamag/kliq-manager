import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard, EstablishmentId } from '../auth/auth.guard';
import { ProfessionalDto } from './professionals.dto';
import { ProfessionalsService } from './professionals.service';

@Controller('professionals')
@UseGuards(AuthGuard)
export class ProfessionalsController {
  constructor(private readonly pros: ProfessionalsService) {}

  @Get()
  list(@EstablishmentId() est: string) {
    return this.pros.list(est);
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
