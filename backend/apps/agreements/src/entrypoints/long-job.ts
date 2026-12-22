import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { agreementsService } from '../agreements.service.ts';

await ServiceBootstrap.longJob(agreementsService, {
  env: process.env,
  telemetry,
});
