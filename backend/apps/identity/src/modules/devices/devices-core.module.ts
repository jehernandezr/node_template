import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { DeviceRegistry } from './application/device-registry.js';
import { DevicesFacade } from './application/devices.facade.js';
import { LocalDevicesFacade } from './application/local-devices.facade.js';
import { SignedDeviceRequest } from './application/signed-device-request.js';
import { DeviceApprovalStore } from './ports/device-approval-store.js';
import { DeviceRepository } from './ports/device.repository.js';
import { DeviceSignatureVerifier } from './ports/device-signature-verifier.js';
import { PushNotifier } from './ports/push-notifier.js';
import { EphemeralDeviceApprovalStore } from './adapters/ephemeral-device-approval-store.js';
import { LoggingPushNotifier } from './adapters/logging-push-notifier.js';
import { NodeDeviceSignatureVerifier } from './adapters/node-device-signature-verifier.js';
import { DeviceEntity } from './adapters/entities/device.entity.js';
import { TypeOrmDeviceRepository } from './adapters/typeorm-device.repository.js';
import { AlertsModule } from '../alerts/alerts.module.js';

/**
 * The part of `Devices` other modules depend on: its facade and what the facade needs, with the repositories and services its entry module also uses.
 */
@Module({
  imports: [
    AlertsModule,
    PersistenceModule.forFeature({
      entities: [DeviceEntity],
    }),
  ],
  providers: [
    { provide: DeviceRepository, useClass: TypeOrmDeviceRepository },
    { provide: DeviceApprovalStore, useClass: EphemeralDeviceApprovalStore },
    { provide: DeviceSignatureVerifier, useClass: NodeDeviceSignatureVerifier },
    { provide: PushNotifier, useClass: LoggingPushNotifier },
    DeviceRegistry,
    SignedDeviceRequest,
    { provide: DevicesFacade, useClass: LocalDevicesFacade },
  ],
  exports: [
    DeviceRepository,
    DeviceApprovalStore,
    DeviceSignatureVerifier,
    PushNotifier,
    DeviceRegistry,
    SignedDeviceRequest,
    DevicesFacade,
  ],
})
export class DevicesCoreModule {}
