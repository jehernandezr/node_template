import { connect, type ClientHttp2Session } from 'node:http2';
import { createPrivateKey, type KeyObject } from 'node:crypto';
import type { PushTarget } from '@contracts/identity';
import type { Clock } from '@platform/kernel';
import { NotificationsDefaults } from '../../../shared/constants/notifications-defaults.constants.ts';
import { PushData } from '../domain/push-data.ts';
import type { PushMessage } from '../domain/push-message.ts';
import { PushReceipts, type PushReceipt } from '../domain/push-receipt.ts';
import { PushSender } from '../ports/push-sender.ts';
import { ProviderJwt } from './provider-jwt.ts';

/** Account values APNs needs. */
export interface ApnsCredentials {
  /** Token key (`.p8`) in PEM. */
  readonly key: string;
  readonly keyId: string;
  readonly teamId: string;
  /** Bundle id of the app. */
  readonly topic: string;
  /** `https://api.push.apple.com`, or the sandbox for development builds. */
  readonly url: string;
}

/** APNs answers that mean the token no longer reaches a device of this app. */
const DEAD_TOKEN_REASONS = new Set([
  'BadDeviceToken',
  'DeviceTokenNotForTopic',
  'Unregistered',
]);

/** A provider token lives at most an hour and is renewed at most every 20 minutes. */
const TOKEN_LIFETIME_MS = 50 * 60 * 1000;

const DEVICE_TOKEN = /^[0-9a-fA-F]{32,200}$/;

/**
 * iOS and macOS pushes through APNs over HTTP/2 with a provider token signed by the account's `.p8` key. A repeated
 * push replaces the previous one on the device through `apns-collapse-id`.
 */
export class ApnsPushSender extends PushSender {
  private readonly key: KeyObject;
  private session: ClientHttp2Session | null = null;
  private token: { value: string; until: number } | null = null;

  constructor(
    private readonly credentials: ApnsCredentials,
    private readonly clock: Clock,
  ) {
    super();
    this.key = createPrivateKey(credentials.key);
  }

  /** @throws Error if APNs refuses the request for a reason other than a dead token, or does not answer in time. */
  override async send(
    target: PushTarget,
    message: PushMessage,
  ): Promise<PushReceipt> {
    if (!DEVICE_TOKEN.test(target.pushToken)) {
      return PushReceipts.unregistered;
    }
    const response = await this.post(target.pushToken, message);
    if (response.status === 200) {
      return PushReceipts.sent(response.apnsId ?? message.notificationId);
    }
    const reason = response.reason ?? '';
    if (response.status === 410 || DEAD_TOKEN_REASONS.has(reason)) {
      return PushReceipts.unregistered;
    }
    if (reason === 'ExpiredProviderToken') {
      this.token = null;
    }
    throw new Error(`APNs answered ${response.status} ${reason}`.trim());
  }

  /** Closes the HTTP/2 connection. */
  close(): void {
    this.session?.close();
    this.session = null;
  }

  private post(
    deviceToken: string,
    message: PushMessage,
  ): Promise<{ status: number; apnsId: string | null; reason: string | null }> {
    const body = JSON.stringify({
      aps: { alert: { title: message.title, body: message.body } },
      ...PushData.of(message),
    });
    return new Promise((resolve, reject) => {
      const request = this.connection().request({
        ':method': 'POST',
        ':path': `/3/device/${deviceToken}`,
        authorization: `bearer ${this.providerToken()}`,
        'apns-topic': this.credentials.topic,
        'apns-push-type': 'alert',
        'apns-priority': '10',
        'apns-collapse-id': message.notificationId,
        'content-type': 'application/json',
      });
      let status = 0;
      let apnsId: string | null;
      const chunks: Buffer[] = [];
      request.setTimeout(NotificationsDefaults.pushTimeoutMs, () => {
        request.close();
        reject(new Error('APNs did not answer in time'));
      });
      request.on('response', (headers) => {
        status = Number(headers[':status']);
        const id = headers['apns-id'];
        apnsId = typeof id === 'string' ? id : null;
      });
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('error', reject);
      request.on('end', () => {
        const reason = ApnsPushSender.reasonOf(Buffer.concat(chunks));
        resolve({
          status,
          apnsId,
          reason,
        });
      });
      request.end(body);
    });
  }

  private static reasonOf(body: Buffer): string | null {
    try {
      const parsed: unknown = JSON.parse(body.toString());
      return typeof parsed === 'object' &&
        parsed !== null &&
        'reason' in parsed &&
        typeof parsed.reason === 'string'
        ? parsed.reason
        : null;
    } catch {
      return null;
    }
  }

  private connection(): ClientHttp2Session {
    if (
      this.session === null ||
      this.session.closed ||
      this.session.destroyed
    ) {
      const session = connect(this.credentials.url);
      session.on('error', () => session.destroy());
      session.on('goaway', () => session.close());
      session.unref();
      this.session = session;
    }
    return this.session;
  }

  private providerToken(): string {
    const now = this.clock.now().getTime();
    if (this.token === null || this.token.until <= now) {
      this.token = {
        value: ProviderJwt.sign(
          'ES256',
          this.key,
          { iss: this.credentials.teamId, iat: Math.floor(now / 1000) },
          { kid: this.credentials.keyId },
        ),
        until: now + TOKEN_LIFETIME_MS,
      };
    }
    return this.token.value;
  }
}
