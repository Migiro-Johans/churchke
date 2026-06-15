import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { LoggingInterceptor } from './common/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Fail fast at boot if the JWT signing secret is missing or too weak.
  const jwtSecret = config.get<string>('JWT_SECRET');
  if (!jwtSecret || jwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be set and at least 16 characters long.');
  }

  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.get('CORS_ORIGIN')?.split(',') ?? true, credentials: true });
  app.use(helmet());
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })
  );

  // Baseline observability + consistent error envelope.
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  // Graceful shutdown so in-flight DB work can drain on SIGTERM/SIGINT.
  app.enableShutdownHooks();

  // Mount Swagger only outside production to avoid exposing the schema there.
  if (config.get('NODE_ENV') !== 'production') {
    const docConfig = new DocumentBuilder()
      .setTitle('ChurchKE ERP API')
      .setDescription('Multi-tenant church ERP API for membership, treasury, accounting, communications, projects, and reporting.')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, docConfig));
  }

  await app.listen(config.get('PORT') ?? 4000);
}

bootstrap();
