import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { HttpApplicationSetup } from '@platform/http/nest';
import { LambdaBootstrap } from '@platform/service/nest';
import { backofficeApiService } from '../backoffice-api.service.ts';

/** backoffice-api API on Lambda: `api.runtime = "lambda"` in the service tfvars uses this handler. */
export const handler = LambdaBootstrap.http(backofficeApiService, {
  env: process.env,
  telemetry,
  http: { configurer: new HttpApplicationSetup() },
});
