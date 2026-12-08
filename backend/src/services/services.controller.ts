import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard, EstablishmentId } from '../auth/auth.guard';
import { ServiceDto } from './services.dto';
import { ServicesService } from './services.service';

@Controller('services')
@UseGuards(AuthGuard)
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get()
  list(@EstablishmentId() est: string) {
    return this.services.list(est);
  }

  @Post()
  create(@EstablishmentId() est: string, @Body() dto: ServiceDto) {
    return this.services.create(est, dto);
  }

  @Put(':id')
  update(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ServiceDto) {
    return this.services.update(est, id, dto);
  }

  @Delete(':id')
  remove(@EstablishmentId() est: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.services.remove(est, id);
  }
}
