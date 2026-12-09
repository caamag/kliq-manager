import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = configureApp(await NestFactory.create(AppModule));
  // API_PORT é o do ambiente local (o PORT dele pode ser o do Vite); na hospedagem só existe PORT
  const port = Number(process.env.API_PORT ?? process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`kliq manager API em http://localhost:${port}/api`);
}
bootstrap();
