import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  hkdfSync,
  randomBytes,
  type KeyObject,
} from 'node:crypto';
import { z } from 'zod';
import type { PushTarget } from '@contracts/identity';
import type { Clock } from '@platform/kernel';
import { NotificationsDefaults } from '../../../shared/constants/notifications-defaults.constants.ts';
import { PushData } from '../domain/push-data.ts';
import type { PushMessage } from '../domain/push-message.ts';
import { PushReceipts, type PushReceipt } from '../domain/push-receipt.ts';
import { PushSender } from '../ports/push-sender.ts';
import { ProviderJwt } from './provider-jwt.ts';

/** Account values Web Push needs. */
export interface WebPushCredentials {
  /** VAPID private key: the P-256 scalar in base64url. */
  readonly vapidKey: string;
  /** Contact for the push services, `mailto:` or `https:`. */
  readonly subject: string;
}

/** Browser subscription the web app registers as its push token. */
const SubscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }),
  keys: z.object({ p256dh: z.base64url(), auth: z.base64url() }),
});

const RECORD_SIZE = 4096;
const VAPID_LIFETIME_SECONDS = 12 * 60 * 60;
const P256_POINT_LENGTH = 65;
const AUTH_SECRET_LENGTH = 16;

/**
 * Browser pushes through the Web Push protocol: the subscription the web app registers is the token, the payload is
 * encrypted for the browser with `aes128gcm` (RFC 8291) and the request carries a VAPID claim (RFC 8292). Only the
 * browsers' push services are called; a subscription pointing elsewhere is dropped.
 */
export class WebPushSender extends PushSender {
  private readonly key: KeyObject;
  private readonly publicKey: string;

  constructor(
    private readonly credentials: WebPushCredentials,
    private readonly clock: Clock,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    super();
    const d = Buffer.from(credentials.vapidKey, 'base64url');
    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(d);
    const point = ecdh.getPublicKey();
    this.publicKey = point.toString('base64url');
    this.key = createPrivateKey({
      key: {
        kty: 'EC',
        crv: 'P-256',
        d: d.toString('base64url'),
        x: point.subarray(1, 33).toString('base64url'),
        y: point.subarray(33).toString('base64url'),
      },
      format: 'jwk',
    });
  }

  /** The VAPID public key derived from the private one. */
  override webPushKey(): string {
    return this.publicKey;
  }

  /** @throws Error if the push service refuses the request for a reason other than a dead subscription. */
  override async send(
    target: PushTarget,
    message: PushMessage,
  ): Promise<PushReceipt> {
    const subscription = WebPushSender.subscriptionOf(target.pushToken);
    if (subscription === null) {
      return PushReceipts.unregistered;
    }
    const response = await this.fetcher(subscription.endpoint.href, {
      method: 'POST',
      headers: {
        authorization: `vapid t=${this.vapid(subscription.endpoint.origin)}, k=${this.publicKey}`,
        'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream',
        ttl: String(NotificationsDefaults.webPushTtlSeconds),
        urgency: 'normal',
      },
      body: new Uint8Array(
        WebPushSender.encrypt(
          Buffer.from(
            JSON.stringify({
              ...PushData.of(message),
              title: message.title,
              body: message.body,
            }),
          ),
          subscription.p256dh,
          subscription.auth,
        ),
      ),
      signal: AbortSignal.timeout(NotificationsDefaults.pushTimeoutMs),
    });
    if (response.status === 404 || response.status === 410) {
      return PushReceipts.unregistered;
    }
    if (!response.ok) {
      throw new Error(`Web Push service answered ${response.status}`);
    }
    return PushReceipts.sent(
      response.headers.get('location') ?? message.notificationId,
    );
  }

  /**
   * Encrypts a payload for one browser as a single `aes128gcm` record.
   * @param payload Plain payload.
   * @param receiverKey Browser's P-256 public key, uncompressed.
   * @param authSecret Browser's 16-byte authentication secret.
   * @returns The body: salt, record size, sender key and ciphertext.
   */
  static encrypt(
    payload: Buffer,
    receiverKey: Buffer,
    authSecret: Buffer,
  ): Buffer {
    const sender = createECDH('prime256v1');
    const senderKey = sender.generateKeys();
    const shared = sender.computeSecret(receiverKey);
    const ikm = Buffer.from(
      hkdfSync(
        'sha256',
        shared,
        authSecret,
        Buffer.concat([Buffer.from('WebPush: info\0'), receiverKey, senderKey]),
        32,
      ),
    );
    const salt = randomBytes(16);
    const derive = (info: string, length: number): Buffer =>
      Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from(info), length));
    const cipher = createCipheriv(
      'aes-128-gcm',
      derive('Content-Encoding: aes128gcm\0', 16),
      derive('Content-Encoding: nonce\0', 12),
    );
    const ciphertext = Buffer.concat([
      cipher.update(Buffer.concat([payload, Buffer.from([2])])),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    const header = Buffer.alloc(16 + 4 + 1);
    salt.copy(header);
    header.writeUInt32BE(RECORD_SIZE, 16);
    header.writeUInt8(senderKey.length, 20);
    return Buffer.concat([header, senderKey, ciphertext]);
  }

  private vapid(audience: string): string {
    const now = Math.floor(this.clock.now().getTime() / 1000);
    return ProviderJwt.sign('ES256', this.key, {
      aud: audience,
      exp: now + VAPID_LIFETIME_SECONDS,
      sub: this.credentials.subject,
    });
  }

  private static subscriptionOf(
    token: string,
  ): { endpoint: URL; p256dh: Buffer; auth: Buffer } | null {
    let json: unknown;
    try {
      json = JSON.parse(token);
    } catch {
      return null;
    }
    const parsed = SubscriptionSchema.safeParse(json);
    if (!parsed.success) {
      return null;
    }
    const endpoint = new URL(parsed.data.endpoint);
    const p256dh = Buffer.from(parsed.data.keys.p256dh, 'base64url');
    const auth = Buffer.from(parsed.data.keys.auth, 'base64url');
    const known = NotificationsDefaults.webPushHosts.some(
      (host) =>
        endpoint.hostname === host || endpoint.hostname.endsWith(`.${host}`),
    );
    return known &&
      p256dh.length === P256_POINT_LENGTH &&
      p256dh[0] === 4 &&
      auth.length === AUTH_SECRET_LENGTH
      ? { endpoint, p256dh, auth }
      : null;
  }
}
