import { Injectable } from '@nestjs/common';
import type { PushTarget } from '@contracts/identity';
import { WakeDeviceRpc } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { LoggerPort } from '@platform/observability';
import { RpcOutcomeKind } from '@platform/primitives';
import { PushNotifier } from '../ports/push-notifier.ts';

/**
 * Real push (`IDENTITY_MAILER=notifications`): asks notifications, through the internal API, to send the device a
 * push that opens its approval screen. A failed call is logged and not raised, because the app also pulls its
 * approvals when it opens.
 */
@Injectable()
export class NotificationsPushNotifier extends PushNotifier {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
    private readonly logger: LoggerPort,
  ) {
    super();
  }

  override async wake(user: UserRef, target: PushTarget): Promise<void> {
    const outcome = await this.client.call(
      WakeDeviceRpc,
      { user, target },
      {
        idempotencyKey: this.ids.next().toString(),
        tenantId: user.homeTenantId,
      },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      this.logger.warn('device wake push failed', {
        deviceId: target.deviceId,
        outcome: outcome.kind,
      });
    }
  }
}
