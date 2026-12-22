import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { DeviceRegistry } from './application/device-registry.ts';
import { DevicesFacade } from './application/devices.facade.ts';
import { LocalDevicesFacade } from './application/local-devices.facade.ts';
import { SignedDeviceRequest } from './application/signed-device-request.ts';
import { DeviceApprovalStore } from './ports/device-approval-store.ts';
import { DeviceRepository } from './ports/device.repository.ts';
import { DeviceSignatureVerifier } from './ports/device-signature-verifier.ts';
import { PushNotifier } from './ports/push-notifier.ts';
import { EphemeralDeviceApprovalStore } from './adapters/ephemeral-device-approval-store.ts';
import { LoggingPushNotifier } from './adapters/logging-push-notifier.ts';
import { NotificationsPushNotifier } from './adapters/notifications-push-notifier.ts';
import { NodeDeviceSignatureVerifier } from './adapters/node-device-signature-verifier.ts';
import { DeviceEntity } from './adapters/entities/device.entity.ts';
import { TypeOrmDeviceRepository } from './adapters/typeorm-device.repository.ts';
import { AlertsModule } from '../alerts/alerts.module.ts';
import { IdentityMailerSelector } from '../alerts/adapters/identity-mailer-selector.ts';
import { IdentitySettings } from '../../identity.settings.ts';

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
    LoggingPushNotifier,
    NotificationsPushNotifier,
    {
      provide: PushNotifier,
      useFactory: (
        settings: IdentitySettings,
        logging: LoggingPushNotifier,
        notifications: NotificationsPushNotifier,
      ): PushNotifier =>
        new IdentityMailerSelector<PushNotifier>(
          logging,
          logging,
          notifications,
        ).select(settings.values.IDENTITY_MAILER),
      inject: [
        IdentitySettings,
        LoggingPushNotifier,
        NotificationsPushNotifier,
      ],
    },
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
