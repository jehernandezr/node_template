import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { webhooksService } from '../webhooks.service.ts';

process.exitCode = await new ServiceMigrator().command(
  webhooksService,
  process.argv.slice(2),
  { env: process.env },
);
