import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = configureApp(await NestFactory.create(AppModule));
  // PORT vem da hospedagem (Vercel, Render...); API_PORT é o do ambiente local
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3000);
  await app.listen(port);
  console.log(`kliq manager API em http://localhost:${port}/api`);
}
bootstrap();
