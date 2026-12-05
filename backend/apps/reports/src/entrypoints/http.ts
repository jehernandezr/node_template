import './instrumentation.js';
import { telemetry } from './instrumentation.js';
import { HttpApplicationSetup } from '@platform/http/nest';
import { ServiceBootstrap, ServiceHttpPorts } from '@platform/service/nest';
import { reportsService } from '../reports.service.js';

await ServiceBootstrap.http(reportsService, {
  env: process.env,
  telemetry,
  http: {
    ...ServiceHttpPorts.of(process.env),
    configurer: new HttpApplicationSetup(),
  },
});
