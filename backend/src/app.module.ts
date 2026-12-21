import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { EstablishmentModule } from './establishment/establishment.module';
import { ServicesModule } from './services/services.module';
import { ProfessionalsModule } from './professionals/professionals.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { PublicModule } from './public/public.module';
import { ProductsModule } from './products/products.module';
import { ReportsModule } from './reports/reports.module';
import { BillingModule } from './billing/billing.module';
import { NotificationsModule } from './notifications/notifications.module';
import { HealthController } from './health.controller';
import { jwtSecret } from './common/jwt-secret';

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: jwtSecret(),
      signOptions: { expiresIn: '7d' },
    }),
    PrismaModule,
    AuthModule,
    EstablishmentModule,
    ServicesModule,
    ProfessionalsModule,
    AppointmentsModule,
    PublicModule,
    ProductsModule,
    ReportsModule,
    BillingModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
