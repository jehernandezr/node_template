import { Injectable } from '@nestjs/common';
import type { PushTarget } from '@contracts/identity';
import type { UserRef } from '@contracts/platform';
import { LoggerPort } from '@platform/observability';
import { PushNotifier } from '../ports/push-notifier.ts';

/**
 * Push for local runs and tests (`IDENTITY_MAILER` memory or console): records it in the log without sending
 * anything. The app checks its approvals when it opens.
 */
@Injectable()
export class LoggingPushNotifier extends PushNotifier {
  constructor(private readonly logger: LoggerPort) {
    super();
  }

  override async wake(_user: UserRef, target: PushTarget): Promise<void> {
    this.logger.debug('device approval pending', { deviceId: target.deviceId });
  }
}
