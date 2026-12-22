import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { HttpApplicationSetup } from '@platform/http/nest';
import { ServiceBootstrap, ServiceHttpPorts } from '@platform/service/nest';
import { webhooksService } from '../webhooks.service.ts';

await ServiceBootstrap.http(webhooksService, {
  env: process.env,
  telemetry,
  http: {
    ...ServiceHttpPorts.of(process.env),
    configurer: new HttpApplicationSetup(),
  },
});
