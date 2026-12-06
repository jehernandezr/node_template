import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { identityService } from '../identity.service.ts';

await ServiceBootstrap.worker(identityService, { env: process.env, telemetry });
