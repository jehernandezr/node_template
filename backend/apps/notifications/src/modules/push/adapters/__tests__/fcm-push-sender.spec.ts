import { PushKind } from '@contracts/notifications';
import { generateKeyPairSync, verify } from 'node:crypto';
import { ClientPlatform, type PushTarget } from '@contracts/identity';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PushReceiptKind } from '../../domain/push-receipt-kind.enum.ts';
import { FcmPushSender } from '../fcm-push-sender.ts';

const TOKEN_URI = 'https://oauth2.test/token';
const FCM_URL = 'https://fcm.test';

interface Call {
  readonly url: string;
  readonly init: RequestInit;
}

/** Answers like Google OAuth and FCM; the FCM answer is scripted per test. */
class FakeGoogle {
  readonly calls: Call[] = [];
  answer: { status: number; body: object } = {
    status: 200,
    body: { name: 'projects/demo/messages/1' },
  };

  readonly fetch: typeof fetch = async (input, init = {}) => {
    const url = String(input);
    this.calls.push({ url, init });
    if (url === TOKEN_URI) {
      return Response.json({ access_token: 'access-1', expires_in: 3600 });
    }
    return Response.json(this.answer.body, { status: this.answer.status });
  };

  sends(): Call[] {
    return this.calls.filter((call) => call.url !== TOKEN_URI);
  }
}

const ids = new SequentialIdGenerator();
const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const account = JSON.stringify({
  project_id: 'demo',
  client_email: 'push@demo.iam.gserviceaccount.com',
  private_key: keys.privateKey
    .export({ type: 'pkcs8', format: 'pem' })
    .toString(),
  token_uri: TOKEN_URI,
});
const target: PushTarget = {
  deviceId: ids.next().toString(),
  platform: ClientPlatform.Android,
  pushToken: 'fcm-registration-token',
};
const message = {
  notificationId: ids.next().toString(),
  title: 'Invoice issued',
  body: 'Invoice F-0042 was issued.',
  kind: PushKind.Notification,
  receipt: {
    tenantId: ids.next().toString(),
    userId: ids.next().toString(),
    deliveryId: ids.next().toString(),
  },
};

describe('FcmPushSender', () => {
  let google: FakeGoogle;
  let sender: FcmPushSender;

  beforeEach(() => {
    google = new FakeGoogle();
    sender = new FcmPushSender(
      account,
      new FixedClock(),
      FCM_URL,
      google.fetch,
    );
  });

  it('sends a notification with an access token from a signed assertion', async () => {
    const receipt = await sender.send(target, message);

    expect(receipt).toEqual({
      kind: PushReceiptKind.Sent,
      providerId: 'projects/demo/messages/1',
    });
    const [grant, send] = google.calls;
    const assertion = new URLSearchParams(String(grant?.init.body)).get(
      'assertion',
    );
    const [header, claims, signature] = String(assertion).split('.') as [
      string,
      string,
      string,
    ];
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual(
      expect.objectContaining({
        iss: 'push@demo.iam.gserviceaccount.com',
        aud: TOKEN_URI,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
      }),
    );
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${claims}`),
        keys.publicKey,
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true);
    expect(send?.url).toBe(`${FCM_URL}/v1/projects/demo/messages:send`);
    expect(new Headers(send?.init.headers).get('authorization')).toBe(
      'Bearer access-1',
    );
    expect(JSON.parse(String(send?.init.body))).toEqual({
      message: {
        token: target.pushToken,
        notification: { title: message.title, body: message.body },
        data: {
          notificationId: message.notificationId,
          kind: PushKind.Notification,
          tenantId: message.receipt?.tenantId,
          userId: message.receipt?.userId,
          deliveryId: message.receipt?.deliveryId,
        },
        android: { notification: { tag: message.notificationId } },
      },
    });
  });

  it('reuses the access token until it expires', async () => {
    await sender.send(target, message);
    await sender.send(target, message);

    expect(google.calls.filter((call) => call.url === TOKEN_URI)).toHaveLength(
      1,
    );
    expect(google.sends()).toHaveLength(2);
  });

  it.each([
    [404, { error: { status: 'NOT_FOUND' } }],
    [
      400,
      {
        error: {
          status: 'INVALID_ARGUMENT',
          details: [{ errorCode: 'UNREGISTERED' }],
        },
      },
    ],
  ])('reports a dead token when FCM answers %s', async (status, body) => {
    google.answer = { status, body };

    await expect(sender.send(target, message)).resolves.toEqual({
      kind: PushReceiptKind.Unregistered,
    });
  });

  it('fails on any other answer so the delivery is retried', async () => {
    google.answer = { status: 503, body: { error: { status: 'UNAVAILABLE' } } };

    await expect(sender.send(target, message)).rejects.toThrow(
      'FCM answered 503',
    );
  });

  it('asks for a new access token after FCM refuses the current one', async () => {
    google.answer = { status: 401, body: {} };
    await expect(sender.send(target, message)).rejects.toThrow();
    google.answer = { status: 200, body: { name: 'projects/demo/messages/2' } };

    await sender.send(target, message);

    expect(google.calls.filter((call) => call.url === TOKEN_URI)).toHaveLength(
      2,
    );
  });
});
