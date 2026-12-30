import { NestFactory } from '@nestjs/core';
import { SmokeAppModule } from './smoke-app.module.ts';
import { TelemetryBootstrap } from '@platform/observability/setup';

export const telemetry = TelemetryBootstrap.start(process.env);

const app = await NestFactory.create(
  SmokeAppModule.register({ env: process.env, telemetry }),
);
app.enableShutdownHooks();
await app.listen(Number(process.env['PORT'] ?? 3000));
