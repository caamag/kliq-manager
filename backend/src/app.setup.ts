import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Configuração compartilhada entre o servidor (main.ts) e os testes */
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',') });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  return app;
}
