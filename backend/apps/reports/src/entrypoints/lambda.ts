import './instrumentation.js';
import { telemetry } from './instrumentation.js';
import { HttpApplicationSetup } from '@platform/http/nest';
import { LambdaBootstrap } from '@platform/service/nest';
import { reportsService } from '../reports.service.js';

/** reports API on Lambda: `api.runtime = "lambda"` in the service tfvars uses this handler. */
export const handler = LambdaBootstrap.http(reportsService, {
  env: process.env,
  telemetry,
  http: { configurer: new HttpApplicationSetup() },
});

/** Reports queue consumer on Lambda: a `consumers` entry of the service tfvars uses this handler for the queue of its QUEUE_URL. */
export const consumer = LambdaBootstrap.consumer(reportsService, {
  env: process.env,
  telemetry,
});
