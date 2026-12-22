import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { backofficeApiService } from '../backoffice-api.service.ts';

await ServiceBootstrap.longJob(backofficeApiService, {
  env: process.env,
  telemetry,
});
