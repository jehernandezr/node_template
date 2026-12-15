import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { sagasService } from '../sagas.service.ts';

process.exitCode = await new ServiceMigrator().command(
  sagasService,
  process.argv.slice(2),
  { env: process.env },
);
