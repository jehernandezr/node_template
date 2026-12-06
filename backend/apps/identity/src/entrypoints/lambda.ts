import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { HttpApplicationSetup } from '@platform/http/nest';
import { LambdaBootstrap } from '@platform/service/nest';
import { identityService } from '../identity.service.ts';

/** Identity API on Lambda: `api.runtime = "lambda"` in the service tfvars uses this handler. */
export const handler = LambdaBootstrap.http(identityService, {
  env: process.env,
  telemetry,
  http: { configurer: new HttpApplicationSetup() },
});

/** Identity queue consumer on Lambda: a `consumers` entry of the service tfvars uses this handler for the queue of its QUEUE_URL. */
export const consumer = LambdaBootstrap.consumer(identityService, {
  env: process.env,
  telemetry,
});
