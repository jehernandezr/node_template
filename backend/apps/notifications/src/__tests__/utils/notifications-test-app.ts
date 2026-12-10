import type { ConfigEnv } from '@platform/config';
import { HttpApplicationSetup } from '@platform/http/nest';
import { randomBytes } from 'node:crypto';
import type { HttpTestClient } from '@platform/http/test-utils';
import {
  IdentityStub,
  InternalCallsClient,
  ServiceTestApp,
  ServiceTestServers,
  type StubMember,
} from '@platform/service/test-utils';
import type { ReceivedEmail } from '../../modules/email/__tests__/utils/index.ts';
import { InMemoryEmailSender } from '../../modules/email/adapters/in-memory-email-sender.ts';
import { EmailSender } from '../../modules/email/ports/email-sender.ts';
import { notificationsService } from '../../notifications.service.ts';
import { EmailSenderKind } from '../../shared/enums/email-sender-kind.enum.ts';

/**
 * Full notifications on real PostgreSQL and Valkey, with the in-memory email sender and identity's internal API answered
 * by `IdentityStub`. Places a tenant in each shard.
 */
export class NotificationsTestApp {
  static readonly TENANT_A = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';
  static readonly TENANT_B = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a02';
  static readonly FROM = 'no-reply@notifications.test';
  private static readonly POLL_MS = 100;

  readonly servers = new ServiceTestServers('notifications');
  readonly identity = new IdentityStub();
  private readonly app = new ServiceTestApp({
    definition: notificationsService,
    servers: this.servers,
    configurer: new HttpApplicationSetup(),
    identity: this.identity,
    tenants: {
      [NotificationsTestApp.TENANT_A]: 0,
      [NotificationsTestApp.TENANT_B]: 1,
    },
    environment: () => ({
      NOTIFICATIONS_EMAIL_SENDER: EmailSenderKind.Memory,
      NOTIFICATIONS_FROM_ADDRESS: NotificationsTestApp.FROM,
      NOTIFICATIONS_EMAIL_PEPPER: randomBytes(32).toString('base64url'),
    }),
  });

  /**
   * Starts the databases, identity and notifications.
   * @param overrides Variables that replace those of the environment it builds.
   */
  start(overrides: ConfigEnv = {}): Promise<void> {
    return this.app.start(overrides);
  }

  /** Stops notifications, identity and the databases. */
  stop(): Promise<void> {
    return this.app.stop();
  }

  /** The base URL of the notifications HTTP server. */
  baseUrl(): string {
    return this.app.baseUrl();
  }

  /** Registers the user in identity and returns their access token. */
  tokenOf(member: StubMember): Promise<string> {
    return this.identity.tokenFor(member);
  }

  /** A client that acts as the member. */
  async clientOf(member: StubMember): Promise<HttpTestClient> {
    return this.app.bearer(await this.tokenOf(member));
  }

  /** A client without credentials. */
  anonymous(): HttpTestClient {
    return this.app.client();
  }

  /** A client of the notifications internal API. */
  internal(): InternalCallsClient {
    return this.app.internal();
  }

  /** A provider of the running application. */
  get<T>(token: abstract new (...args: never[]) => T): T {
    return this.app.get(token);
  }

  /** The emails notifications has sent, oldest first. */
  received(): readonly ReceivedEmail[] {
    return this.emails().sent.map(({ from, to, subject, text, html }) => ({
      from,
      to,
      subject,
      text,
      html,
    }));
  }

  /**
   * Waits for an email to `to`, polling until `timeoutMs`.
   * @param to Recipient address.
   * @param timeoutMs Longest wait.
   */
  async waitForMailTo(to: string, timeoutMs: number): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (!this.received().some((mail) => mail.to === to)) {
      if (Date.now() > deadline) {
        throw new Error(`No email arrived for ${to} in ${timeoutMs} ms`);
      }
      await new Promise((resolve) =>
        setTimeout(resolve, NotificationsTestApp.POLL_MS),
      );
    }
  }

  /** From now on the email provider refuses every email, as one that fails for a while. */
  refuseEmails(): void {
    this.emails().refuse();
  }

  /** The email provider accepts emails again. */
  acceptEmails(): void {
    this.emails().accept();
  }

  private emails(): InMemoryEmailSender {
    const sender = this.app.get(EmailSender);
    if (!(sender instanceof InMemoryEmailSender)) {
      throw new Error(
        'Notifications is not running the in-memory email sender',
      );
    }
    return sender;
  }
}
