import { Module } from '@nestjs/common';
import { AppointmentsController } from './appointments.controller';
import { SchedulingService } from './scheduling.service';

@Module({
  controllers: [AppointmentsController],
  providers: [SchedulingService],
  exports: [SchedulingService],
})
export class AppointmentsModule {}
