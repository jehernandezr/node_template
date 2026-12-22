import { Module } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import { NotificationsSettings } from '../../notifications.settings.ts';
import { DeliverPushUseCase } from './application/deliver-push.use-case.ts';
import { PushFacade } from './application/push.facade.ts';
import { PushSender } from './ports/push-sender.ts';
import { PushTargetDirectory } from './ports/push-target-directory.ts';
import { IdentityPushTargetDirectory } from './adapters/identity-push-target-directory.ts';
import { PushSenderSelector } from './adapters/push-sender-selector.ts';
import { WebPushKeyController } from './handlers/web-push-key.controller.ts';

/**
 * Push to the user's devices through the sender of `NOTIFICATIONS_PUSH_SENDER`: `memory`, `none`, or `providers`,
 * which sends through APNs, FCM and Web Push and drops in identity the tokens they no longer accept.
 */
@Module({
  controllers: [WebPushKeyController],
  providers: [
    NotificationsSettings,
    {
      provide: PushSender,
      useFactory: (settings: NotificationsSettings, clock: Clock) =>
        new PushSenderSelector().select(settings.values, clock),
      inject: [NotificationsSettings, Clock],
    },
    { provide: PushTargetDirectory, useClass: IdentityPushTargetDirectory },
    DeliverPushUseCase,
    { provide: PushFacade, useExisting: DeliverPushUseCase },
  ],
  exports: [PushFacade],
})
export class PushModule {}
