import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { notificationsService } from '../notifications.service.ts';

process.exitCode = await new ServiceMigrator().command(
  notificationsService,
  process.argv.slice(2),
  { env: process.env },
);
