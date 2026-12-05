import { Module } from '@nestjs/common';
import { DeviceApprovalsUseCase } from './application/use-cases/device-approvals.use-case.js';
import { ListPushTargetsQuery } from './application/queries/list-push-targets.query.js';
import { ManageMyDevicesUseCase } from './application/use-cases/manage-my-devices.use-case.js';
import { DevicesController } from './handlers/http/devices.controller.js';
import { DevicesInternalOperations } from './handlers/internal/devices.internal-operations.js';

import { DevicesCoreModule } from './devices-core.module.js';
import { AlertsModule } from '../alerts/alerts.module.js';
import { AuthenticationModule } from '../authentication/authentication.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { devicesShardMigrations } from './adapters/persistence/migrations/index.js';
import { DevicesTenantMoveManifest } from './adapters/persistence/devices-tenant-move.manifest.js';

/** Devices, their key, their approvals and their push. */
@Module({
  imports: [
    DevicesCoreModule,
    AlertsModule,
    AuthenticationModule,
    MfaModule,
    SessionsModule,
    UsersCoreModule,
  ],
  controllers: [DevicesController],
  providers: [
    ManageMyDevicesUseCase,
    DeviceApprovalsUseCase,
    ListPushTargetsQuery,
    DevicesInternalOperations,
  ],
})
export class DevicesModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = devicesShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new DevicesTenantMoveManifest();
}
