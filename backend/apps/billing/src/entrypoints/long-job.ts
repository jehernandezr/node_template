import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { billingService } from '../billing.service.ts';

await ServiceBootstrap.longJob(billingService, { env: process.env, telemetry });
