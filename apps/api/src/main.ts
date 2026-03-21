import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import 'dotenv/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  app.useGlobalPipes(new ValidationPipe({ 
    transform: true,
    whitelist: true,
  }));

  // `origin: '*'` is invalid with `credentials: true` (browser blocks). Reflect request origin when unset.
  const clientUrl = process.env.CLIENT_URL;
  app.enableCors({
    origin: clientUrl
      ? clientUrl.split(',').map((o) => o.trim())
      : true,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Authorization'],
  });
  
  await app.listen(process.env.PORT ?? 8000, '0.0.0.0');
}
bootstrap();
