import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from 'dotenv';
import { randomUUID } from 'node:crypto';
import { AppModule } from './app.module';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { BigIntSerializerInterceptor } from './common/bigint-serializer.interceptor';
import { readBillingConfiguration } from './billing/billing.config';

config({ path: process.env.ENV_FILE ?? '../../.env' });

async function bootstrap() {
  readBillingConfiguration();
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be configured.');
  if (!process.env.JWT_ACCESS_SECRET || Buffer.byteLength(process.env.JWT_ACCESS_SECRET) < 32) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 bytes.');
  }
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: origin.split(',').map((value) => value.trim()), credentials: true });
  app.use(helmet());
  app.use(cookieParser());
  app.use((request: { headers: Record<string, string | string[] | undefined>; requestId?: string }, response: { setHeader: (name: string, value: string) => void }, next: () => void) => {
    const suppliedId = request.headers['x-request-id'];
    const requestId = typeof suppliedId === 'string' && /^[a-zA-Z0-9._-]{1,100}$/.test(suppliedId)
      ? suppliedId
      : randomUUID();
    request.requestId = requestId;
    response.setHeader('X-Request-Id', requestId);
    next();
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(new BigIntSerializerInterceptor());
  const swagger = new DocumentBuilder()
    .setTitle('Jewellery Platform API')
    .setDescription('Versioned API for storefront and retail operations.')
    .setVersion('1.0.0')
    .addCookieAuth('access_token')
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swagger));
  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
}

void bootstrap();
