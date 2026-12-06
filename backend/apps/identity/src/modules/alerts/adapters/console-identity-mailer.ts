import { Injectable } from '@nestjs/common';
import { LoggerPort } from '@platform/observability';
import { IdentityMailer } from '../ports/identity-mailer.ts';
import type { OutgoingEmail } from '../domain/outgoing-email.ts';

/**
 * Development mailer (`IDENTITY_MAILER=console`): writes the send to the log so the link or code can be copied.
 * The configuration rejects it outside `DEPLOY_ENVIRONMENT=local`, because the log would carry secrets.
 */
@Injectable()
export class ConsoleIdentityMailer extends IdentityMailer {
  constructor(private readonly logger: LoggerPort) {
    super();
  }

  override async send(email: OutgoingEmail): Promise<void> {
    this.logger.info('identity email', { ...email });
  }
}
