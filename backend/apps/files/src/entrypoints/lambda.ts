import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { HttpApplicationSetup } from '@platform/http/nest';
import { LambdaBootstrap } from '@platform/service/nest';
import { filesService } from '../files.service.ts';

/** files API on Lambda: `api.runtime = "lambda"` in the service tfvars uses this handler. */
export const handler = LambdaBootstrap.http(filesService, {
  env: process.env,
  telemetry,
  http: { configurer: new HttpApplicationSetup() },
});

/** files queue consumer on Lambda: a `consumers` entry of the service tfvars uses this handler for the queue of its QUEUE_URL. */
export const consumer = LambdaBootstrap.consumer(filesService, {
  env: process.env,
  telemetry,
});
