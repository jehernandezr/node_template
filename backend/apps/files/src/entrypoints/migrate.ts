import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { filesService } from '../files.service.ts';

process.exitCode = await new ServiceMigrator().command(
  filesService,
  process.argv.slice(2),
  { env: process.env },
);
