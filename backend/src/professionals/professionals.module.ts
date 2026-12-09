import { Module } from '@nestjs/common';
import { MeController, ProfessionalsController } from './professionals.controller';
import { ProfessionalsService } from './professionals.service';

@Module({
  controllers: [ProfessionalsController, MeController],
  providers: [ProfessionalsService],
})
export class ProfessionalsModule {}
