import './instrumentation.js';
import { telemetry } from './instrumentation.js';
import { HttpApplicationSetup } from '@platform/http/nest';
import { ServiceBootstrap, ServiceHttpPorts } from '@platform/service/nest';
import { notificationsService } from '../notifications.service.js';

await ServiceBootstrap.http(notificationsService, {
  env: process.env,
  telemetry,
  http: {
    ...ServiceHttpPorts.of(process.env),
    configurer: new HttpApplicationSetup(),
  },
});
