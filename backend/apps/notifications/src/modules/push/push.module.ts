import { Module } from '@nestjs/common';
import { NotificationsSettings } from '../../notifications.settings.ts';
import { DeliverPushUseCase } from './application/deliver-push.use-case.ts';
import { PushFacade } from './application/push.facade.ts';
import { PushSender } from './ports/push-sender.ts';
import { PushTargetDirectory } from './ports/push-target-directory.ts';
import { IdentityPushTargetDirectory } from './adapters/identity-push-target-directory.ts';
import { PushSenderSelector } from './adapters/push-sender-selector.ts';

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
