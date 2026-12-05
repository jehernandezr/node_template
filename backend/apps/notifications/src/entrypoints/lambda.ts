import './instrumentation.js';
import { telemetry } from './instrumentation.js';
import { HttpApplicationSetup } from '@platform/http/nest';
import { LambdaBootstrap } from '@platform/service/nest';
import { notificationsService } from '../notifications.service.js';

/** Notifications API on Lambda: `api.runtime = "lambda"` in the service's tfvars uses this handler. */
export const handler = LambdaBootstrap.http(notificationsService, {
  env: process.env,
  telemetry,
  http: { configurer: new HttpApplicationSetup() },
});

/** Notifications queue consumer on Lambda: a `consumers` entry of the service tfvars uses this handler for the queue of its QUEUE_URL. */
export const consumer = LambdaBootstrap.consumer(notificationsService, {
  env: process.env,
  telemetry,
});
