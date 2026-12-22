import { PushKind } from '@contracts/notifications';
import { createServer, type Http2Server } from 'node:http2';
import type { AddressInfo } from 'node:net';
import { generateKeyPairSync, verify } from 'node:crypto';
import { ClientPlatform, type PushTarget } from '@contracts/identity';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PushReceiptKind } from '../../domain/push-receipt-kind.enum.ts';
import { ApnsPushSender } from '../apns-push-sender.ts';

interface Received {
  readonly headers: Record<string, string | string[] | undefined>;
  readonly body: unknown;
}

/** Local HTTP/2 server that answers like APNs with the scripted status and body. */
class FakeApns {
  readonly received: Received[] = [];
  answer: { status: number; body?: object } = { status: 200 };
  private readonly server: Http2Server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      this.received.push({
        headers: request.headers,
        body: JSON.parse(Buffer.concat(chunks).toString()),
      });
      response.writeHead(this.answer.status, { 'apns-id': 'apns-1' });
      response.end(
        this.answer.body === undefined ? '' : JSON.stringify(this.answer.body),
      );
    });
  });

  async start(): Promise<string> {
    await new Promise<void>((resolve) => this.server.listen(0, resolve));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }
}

const ids = new SequentialIdGenerator();
const keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const target: PushTarget = {
  deviceId: ids.next().toString(),
  platform: ClientPlatform.Ios,
  pushToken: 'ab'.repeat(32),
};
const message = {
  notificationId: ids.next().toString(),
  title: 'Invoice issued',
  body: 'Invoice F-0042 was issued.',
  kind: PushKind.Notification,
};

describe('ApnsPushSender', () => {
  const apns = new FakeApns();
  let sender: ApnsPushSender;

  beforeAll(async () => {
    sender = new ApnsPushSender(
      {
        key: keys.privateKey
          .export({ type: 'pkcs8', format: 'pem' })
          .toString(),
        keyId: 'ABCDE12345',
        teamId: 'TEAM123456',
        topic: 'com.example.app',
        url: await apns.start(),
      },
      new FixedClock(),
    );
  });

  afterAll(async () => {
    sender.close();
    await apns.stop();
  });

  beforeEach(() => {
    apns.received.length = 0;
    apns.answer = { status: 200 };
  });

  it('sends an alert to the device with a provider token signed by the key', async () => {
    const receipt = await sender.send(target, message);

    expect(receipt).toEqual({
      kind: PushReceiptKind.Sent,
      providerId: 'apns-1',
    });
    const [request] = apns.received;
    expect(request?.headers[':path']).toBe(`/3/device/${target.pushToken}`);
    expect(request?.headers['apns-topic']).toBe('com.example.app');
    expect(request?.headers['apns-collapse-id']).toBe(message.notificationId);
    expect(request?.body).toEqual({
      aps: { alert: { title: message.title, body: message.body } },
      notificationId: message.notificationId,
      kind: PushKind.Notification,
    });
    const token = String(request?.headers.authorization).replace('bearer ', '');
    const [header, claims, signature] = token.split('.') as [
      string,
      string,
      string,
    ];
    expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
      alg: 'ES256',
      typ: 'JWT',
      kid: 'ABCDE12345',
    });
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual(
      expect.objectContaining({ iss: 'TEAM123456' }),
    );
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${claims}`),
        { key: keys.publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true);
  });

  it.each([
    [410, { reason: 'Unregistered' }],
    [400, { reason: 'BadDeviceToken' }],
    [400, { reason: 'DeviceTokenNotForTopic' }],
  ])('reports a dead token when APNs answers %s', async (status, body) => {
    apns.answer = { status, body };

    await expect(sender.send(target, message)).resolves.toEqual({
      kind: PushReceiptKind.Unregistered,
    });
  });

  it('fails on any other answer so the delivery is retried', async () => {
    apns.answer = { status: 429, body: { reason: 'TooManyRequests' } };

    await expect(sender.send(target, message)).rejects.toThrow(
      'APNs answered 429 TooManyRequests',
    );
  });

  it('drops a token that is not an APNs device token without calling APNs', async () => {
    await expect(
      sender.send({ ...target, pushToken: '../../admin' }, message),
    ).resolves.toEqual({ kind: PushReceiptKind.Unregistered });
    expect(apns.received).toEqual([]);
  });
});
