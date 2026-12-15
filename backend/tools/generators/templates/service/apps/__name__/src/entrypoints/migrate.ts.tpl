import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { __nameCamel__Service } from '../__name__.service.ts';

process.exitCode = await new ServiceMigrator().command(
  __nameCamel__Service,
  process.argv.slice(2),
  { env: process.env },
);
