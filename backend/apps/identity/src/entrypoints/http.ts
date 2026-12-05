import './instrumentation.js';
import { telemetry } from './instrumentation.js';
import { HttpApplicationSetup } from '@platform/http/nest';
import { ServiceBootstrap, ServiceHttpPorts } from '@platform/service/nest';
import { identityService } from '../identity.service.js';

await ServiceBootstrap.http(identityService, {
  env: process.env,
  telemetry,
  http: {
    ...ServiceHttpPorts.of(process.env),
    configurer: new HttpApplicationSetup(),
  },
});
