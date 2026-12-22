import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { tasksService } from '../tasks.service.ts';

await ServiceBootstrap.longJob(tasksService, { env: process.env, telemetry });
