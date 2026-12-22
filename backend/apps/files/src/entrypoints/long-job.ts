import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { filesService } from '../files.service.ts';

await ServiceBootstrap.longJob(filesService, { env: process.env, telemetry });
