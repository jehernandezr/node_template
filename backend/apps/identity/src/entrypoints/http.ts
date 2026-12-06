import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { HttpApplicationSetup } from '@platform/http/nest';
import { ServiceBootstrap, ServiceHttpPorts } from '@platform/service/nest';
import { identityService } from '../identity.service.ts';

await ServiceBootstrap.http(identityService, {
  env: process.env,
  telemetry,
  http: {
    ...ServiceHttpPorts.of(process.env),
    configurer: new HttpApplicationSetup(),
  },
});
