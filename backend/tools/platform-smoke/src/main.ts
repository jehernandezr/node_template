import './instrumentation.ts';
import { NestFactory } from '@nestjs/core';
import { telemetry } from './instrumentation.ts';
import { SmokeAppModule } from './smoke-app.module.ts';

const app = await NestFactory.create(
  SmokeAppModule.register({ env: process.env, telemetry }),
);
app.enableShutdownHooks();
await app.listen(Number(process.env['PORT'] ?? 3000));
