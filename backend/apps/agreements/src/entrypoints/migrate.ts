import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { agreementsService } from '../agreements.service.ts';

process.exitCode = await new ServiceMigrator().command(
  agreementsService,
  process.argv.slice(2),
  { env: process.env },
);
