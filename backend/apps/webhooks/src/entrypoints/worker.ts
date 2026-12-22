import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { webhooksService } from '../webhooks.service.ts';

await ServiceBootstrap.worker(webhooksService, { env: process.env, telemetry });
