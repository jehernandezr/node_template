import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { notificationsService } from '../notifications.service.ts';

await ServiceBootstrap.worker(notificationsService, {
  env: process.env,
  telemetry,
});
