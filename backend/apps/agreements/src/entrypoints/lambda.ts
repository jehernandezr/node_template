import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { HttpApplicationSetup } from '@platform/http/nest';
import { LambdaBootstrap } from '@platform/service/nest';
import { agreementsService } from '../agreements.service.ts';

/** agreements API on Lambda: `api.runtime = "lambda"` in the service tfvars uses this handler. */
export const handler = LambdaBootstrap.http(agreementsService, {
  env: process.env,
  telemetry,
  http: { configurer: new HttpApplicationSetup() },
});
