import { PushKind } from '@contracts/notifications';
import {
  createDecipheriv,
  createECDH,
  createPublicKey,
  hkdfSync,
  randomBytes,
  verify,
} from 'node:crypto';
import { ClientPlatform, type PushTarget } from '@contracts/identity';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PushReceiptKind } from '../../domain/push-receipt-kind.enum.ts';
import { WebPushSender } from '../web-push-sender.ts';

const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/subscription-1';

/** A browser subscription: its key pair and authentication secret. */
class Browser {
  private readonly ecdh = createECDH('prime256v1');
  readonly publicKey = this.ecdh.generateKeys();
  readonly auth = randomBytes(16);

  token(endpoint = ENDPOINT): string {
    return JSON.stringify({
      endpoint,
      keys: {
        p256dh: this.publicKey.toString('base64url'),
        auth: this.auth.toString('base64url'),
      },
    });
  }

  /** Decrypts an `aes128gcm` body as RFC 8291 describes for the user agent. */
  decrypt(body: Buffer): unknown {
    const salt = body.subarray(0, 16);
    const keyLength = body.readUInt8(20);
    const senderKey = body.subarray(21, 21 + keyLength);
    const ciphertext = body.subarray(21 + keyLength);
    const ikm = Buffer.from(
      hkdfSync(
        'sha256',
        this.ecdh.computeSecret(senderKey),
        this.auth,
        Buffer.concat([
          Buffer.from('WebPush: info\0'),
          this.publicKey,
          senderKey,
        ]),
        32,
      ),
    );
    const derive = (info: string, length: number): Buffer =>
      Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from(info), length));
    const decipher = createDecipheriv(
      'aes-128-gcm',
      derive('Content-Encoding: aes128gcm\0', 16),
      derive('Content-Encoding: nonce\0', 12),
    );
    decipher.setAuthTag(ciphertext.subarray(-16));
    const plain = Buffer.concat([
      decipher.update(ciphertext.subarray(0, -16)),
      decipher.final(),
    ]);
    expect(plain.at(-1)).toBe(2);
    return JSON.parse(plain.subarray(0, -1).toString());
  }
}

/** Records the requests and answers with the scripted status. */
class FakePushService {
  readonly requests: { url: string; init: RequestInit }[] = [];
  status = 201;

  readonly fetch: typeof fetch = async (input, init = {}) => {
    this.requests.push({ url: String(input), init });
    return new Response(null, {
      status: this.status,
      headers: { location: `${ENDPOINT}/messages/1` },
    });
  };
}

const ids = new SequentialIdGenerator();
const message = {
  notificationId: ids.next().toString(),
  title: 'Invoice issued',
  body: 'Invoice F-0042 was issued.',
  kind: PushKind.Notification,
};
const vapidKey = createECDH('prime256v1');
vapidKey.generateKeys();

describe('WebPushSender', () => {
  const browser = new Browser();
  let service: FakePushService;
  let sender: WebPushSender;
  const target = (pushToken = browser.token()): PushTarget => ({
    deviceId: ids.next().toString(),
    platform: ClientPlatform.Web,
    pushToken,
  });

  beforeEach(() => {
    service = new FakePushService();
    sender = new WebPushSender(
      {
        vapidKey: vapidKey.getPrivateKey().toString('base64url'),
        subject: 'mailto:ops@example.com',
      },
      new FixedClock(),
      service.fetch,
    );
  });

  it('derives the VAPID public key from the private one', () => {
    expect(sender.webPushKey()).toBe(
      vapidKey.getPublicKey().toString('base64url'),
    );
  });

  it('sends a payload only the browser can decrypt, with a VAPID claim', async () => {
    const receipt = await sender.send(target(), message);

    expect(receipt).toEqual({
      kind: PushReceiptKind.Sent,
      providerId: `${ENDPOINT}/messages/1`,
    });
    const [request] = service.requests;
    expect(request?.url).toBe(ENDPOINT);
    const headers = new Headers(request?.init.headers);
    expect(headers.get('content-encoding')).toBe('aes128gcm');
    expect(
      browser.decrypt(Buffer.from(request?.init.body as Uint8Array)),
    ).toEqual(message);
    const [, token, key] =
      /^vapid t=([^,]+), k=(.+)$/.exec(String(headers.get('authorization'))) ??
      [];
    const [header, claims, signature] = String(token).split('.') as [
      string,
      string,
      string,
    ];
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual(
      expect.objectContaining({
        aud: 'https://fcm.googleapis.com',
        sub: 'mailto:ops@example.com',
      }),
    );
    const point = Buffer.from(String(key), 'base64url');
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${claims}`),
        {
          key: createPublicKey({
            key: {
              kty: 'EC',
              crv: 'P-256',
              x: point.subarray(1, 33).toString('base64url'),
              y: point.subarray(33).toString('base64url'),
            },
            format: 'jwk',
          }),
          dsaEncoding: 'ieee-p1363',
        },
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true);
  });

  it.each([404, 410])(
    'reports a dead subscription when the service answers %s',
    async (status) => {
      service.status = status;

      await expect(sender.send(target(), message)).resolves.toEqual({
        kind: PushReceiptKind.Unregistered,
      });
    },
  );

  it('fails on any other answer so the delivery is retried', async () => {
    service.status = 503;

    await expect(sender.send(target(), message)).rejects.toThrow(
      'Web Push service answered 503',
    );
  });

  it.each([
    [
      'a host that is not a push service',
      browser.token('https://10.0.0.5/push'),
    ],
    ['plain http', browser.token('http://fcm.googleapis.com/fcm/send/x')],
    ['a token that is not a subscription', 'not-json'],
  ])('drops %s without calling it', async (_case, pushToken) => {
    await expect(sender.send(target(pushToken), message)).resolves.toEqual({
      kind: PushReceiptKind.Unregistered,
    });
    expect(service.requests).toEqual([]);
  });
});
