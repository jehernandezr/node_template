import './instrumentation.ts';
import { telemetry } from './instrumentation.ts';
import { ServiceBootstrap } from '@platform/service/nest';
import { __nameCamel__Service } from '../__name__.service.ts';

await ServiceBootstrap.longJob(__nameCamel__Service, { env: process.env, telemetry });
