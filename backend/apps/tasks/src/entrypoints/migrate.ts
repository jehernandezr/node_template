import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { tasksService } from '../tasks.service.ts';

process.exitCode = await new ServiceMigrator().command(
  tasksService,
  process.argv.slice(2),
  { env: process.env },
);
