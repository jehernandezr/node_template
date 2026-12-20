import { Injectable } from '@nestjs/common';
import { LoggerPort } from '@platform/observability';
import { IdentitySmsSender } from '../ports/identity-sms-sender.ts';
import type { OutgoingSms } from '../domain/outgoing-sms.ts';

/**
 * Development SMS (`IDENTITY_MAILER=console`): writes the send to the log so the code can be copied. The
 * configuration rejects it outside `DEPLOY_ENVIRONMENT=local`, because the log would carry codes.
 */
@Injectable()
export class ConsoleIdentitySmsSender extends IdentitySmsSender {
  constructor(private readonly logger: LoggerPort) {
    super();
  }

  override async send(sms: OutgoingSms): Promise<void> {
    this.logger.info('identity sms', { ...sms });
  }
}
