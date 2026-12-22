import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { sagasService } from '../sagas.service.ts';

await ServiceBootstrap.longJob(sagasService, { env: process.env, telemetry });
