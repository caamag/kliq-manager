import { Global, Module } from '@nestjs/common';
import { DevicesController } from './devices.controller';
import { NotificationsService } from './notifications.service';
import { pushProvider } from './fcm.sender';

/** Push para o app (Firebase Cloud Messaging). Global: quem cria ou cancela agendamentos avisa por aqui. */
@Global()
@Module({
  controllers: [DevicesController],
  providers: [NotificationsService, pushProvider],
  exports: [NotificationsService],
})
export class NotificationsModule {}
