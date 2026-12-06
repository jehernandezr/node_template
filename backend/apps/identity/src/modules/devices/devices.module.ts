import { Module } from '@nestjs/common';
import { DeviceApprovalsUseCase } from './application/device-approvals.use-case.ts';
import { ListPushTargetsUseCase } from './application/list-push-targets.use-case.ts';
import { ManageMyDevicesUseCase } from './application/manage-my-devices.use-case.ts';
import { DevicesController } from './handlers/devices.controller.ts';
import { DevicesInternalHandler } from './handlers/devices.internal.ts';

import { DevicesCoreModule } from './devices-core.module.ts';
import { AlertsModule } from '../alerts/alerts.module.ts';
import { AuthenticationModule } from '../authentication/authentication.module.ts';
import { MfaModule } from '../mfa/mfa.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { devicesShardMigrations } from './adapters/migrations/index.ts';
import { DevicesTenantMoveManifest } from './adapters/devices-tenant-move.manifest.ts';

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
    ListPushTargetsUseCase,
    DevicesInternalHandler,
  ],
})
export class DevicesModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = devicesShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new DevicesTenantMoveManifest();
}
