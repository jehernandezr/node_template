import { createPrivateKey, type KeyObject } from 'node:crypto';
import { z } from 'zod';
import type { PushTarget } from '@contracts/identity';
import type { Clock } from '@platform/kernel';
import { NotificationsDefaults } from '../../../shared/constants/notifications-defaults.constants.ts';
import { PushData } from '../domain/push-data.ts';
import type { PushMessage } from '../domain/push-message.ts';
import { PushReceipts, type PushReceipt } from '../domain/push-receipt.ts';
import { PushSender } from '../ports/push-sender.ts';
import { ProviderJwt } from './provider-jwt.ts';

/** Fields of the Firebase service account JSON that FCM needs. */
const ServiceAccountSchema = z.object({
  project_id: z.string().min(1),
  client_email: z.email(),
  private_key: z.string().min(1),
  token_uri: z.url().default('https://oauth2.googleapis.com/token'),
});

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

/** An access token is renewed a minute before Google says it expires. */
const EXPIRY_MARGIN_MS = 60_000;

/**
 * Android pushes through the FCM HTTP v1 API, authorized with an OAuth token the service account obtains with a signed
 * assertion. A repeated push replaces the previous one on the device through the notification tag.
 */
export class FcmPushSender extends PushSender {
  private readonly account: z.output<typeof ServiceAccountSchema>;
  private readonly key: KeyObject;
  private accessToken: { value: string; until: number } | null = null;

  /**
   * @param serviceAccount Service account JSON.
   * @param clock Time of the assertions.
   * @param baseUrl FCM API root.
   * @param fetcher HTTP client.
   * @throws ZodError if the JSON lacks the project, the email or the key.
   */
  constructor(
    serviceAccount: string,
    private readonly clock: Clock,
    private readonly baseUrl: string = NotificationsDefaults.fcmUrl,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    super();
    this.account = ServiceAccountSchema.parse(JSON.parse(serviceAccount));
    this.key = createPrivateKey(this.account.private_key);
  }

  /** @throws Error if FCM refuses the request for a reason other than a dead token, or does not answer in time. */
  override async send(
    target: PushTarget,
    message: PushMessage,
  ): Promise<PushReceipt> {
    const response = await this.fetcher(
      `${this.baseUrl}/v1/projects/${encodeURIComponent(this.account.project_id)}/messages:send`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${await this.token()}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token: target.pushToken,
            notification: { title: message.title, body: message.body },
            data: PushData.of(message),
            android: { notification: { tag: message.notificationId } },
          },
        }),
        signal: AbortSignal.timeout(NotificationsDefaults.pushTimeoutMs),
      },
    );
    const body: unknown = await response.json().catch(() => null);
    if (response.ok) {
      const name = z.object({ name: z.string() }).safeParse(body);
      return PushReceipts.sent(
        name.success ? name.data.name : message.notificationId,
      );
    }
    if (response.status === 404 || FcmPushSender.unregistered(body)) {
      return PushReceipts.unregistered;
    }
    if (response.status === 401) {
      this.accessToken = null;
    }
    throw new Error(`FCM answered ${response.status}`);
  }

  private static unregistered(body: unknown): boolean {
    return JSON.stringify(body ?? {}).includes('"UNREGISTERED"');
  }

  private async token(): Promise<string> {
    const now = this.clock.now().getTime();
    if (this.accessToken !== null && this.accessToken.until > now) {
      return this.accessToken.value;
    }
    const issuedAt = Math.floor(now / 1000);
    const assertion = ProviderJwt.sign('RS256', this.key, {
      iss: this.account.client_email,
      scope: SCOPE,
      aud: this.account.token_uri,
      iat: issuedAt,
      exp: issuedAt + 3600,
    });
    const response = await this.fetcher(this.account.token_uri, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
      signal: AbortSignal.timeout(NotificationsDefaults.pushTimeoutMs),
    });
    if (!response.ok) {
      throw new Error(`Google OAuth answered ${response.status}`);
    }
    const granted = z
      .object({ access_token: z.string().min(1), expires_in: z.number() })
      .parse(await response.json());
    this.accessToken = {
      value: granted.access_token,
      until: now + granted.expires_in * 1000 - EXPIRY_MARGIN_MS,
    };
    return granted.access_token;
  }
}
