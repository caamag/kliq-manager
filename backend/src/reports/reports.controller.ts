import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, EstablishmentId } from '../auth/auth.guard';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** Resultados dos últimos `months` meses (1 a 6), incluindo o mês atual */
  @Get()
  get(@EstablishmentId() est: string, @Query('months', new DefaultValuePipe(6), ParseIntPipe) months: number) {
    return this.reports.build(est, months);
  }
}
