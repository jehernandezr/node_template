import { Module } from '@nestjs/common';
import { NotificationsSettings } from '../../notifications.settings.js';
import { DeliverPushUseCase } from './application/use-cases/deliver-push.use-case.js';
import { PushFacade } from './application/push.facade.js';
import { PushSender } from './domain/ports/push-sender.js';
import { PushTargetDirectory } from './domain/ports/push-target-directory.js';
import { IdentityPushTargetDirectory } from './adapters/identity/identity-push-target-directory.js';
import { PushSenderSelector } from './adapters/senders/push-sender-selector.js';

/**
 * Push to the user's devices through the sender of `NOTIFICATIONS_PUSH_SENDER`, `memory` or `none`: the real providers
 * require their own accounts and come in as another `PushSender` without changing the rest.
 */
@Module({
  providers: [
    NotificationsSettings,
    {
      provide: PushSender,
      useFactory: (settings: NotificationsSettings) =>
        new PushSenderSelector().select(settings.values),
      inject: [NotificationsSettings],
    },
    { provide: PushTargetDirectory, useClass: IdentityPushTargetDirectory },
    DeliverPushUseCase,
    { provide: PushFacade, useExisting: DeliverPushUseCase },
  ],
  exports: [PushFacade],
})
export class PushModule {}
