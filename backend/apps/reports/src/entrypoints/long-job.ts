import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { reportsService } from '../reports.service.ts';

await ServiceBootstrap.longJob(reportsService, { env: process.env, telemetry });
