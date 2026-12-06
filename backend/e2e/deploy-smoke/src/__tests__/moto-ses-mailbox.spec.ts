import type { ServerResponse } from 'node:http';
import { MotoSesMailbox } from '../moto-ses-mailbox.ts';
import { PollingWait } from '../polling-wait.ts';
import { LocalApi, type ReceivedRequest } from './utils/index.ts';

interface SentEmail {
  readonly to: string;
  readonly subject: string;
  readonly body: string;
}

class FakeMoto {
  readonly sent: SentEmail[] = [];

  answer(request: ReceivedRequest, response: ServerResponse): void {
    const url = new URL(request.url, 'http://moto');
    if (url.pathname !== '/moto-api/data.json') {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify({
        ses: {
          EmailIdentity: [],
          Message: this.sent.map((email, index) => ({
            id: `m${index}`,
            source: 'no-reply@example.com',
            destinations: { ToAddresses: [email.to] },
            subject: email.subject,
            body: email.body,
          })),
        },
      }),
    );
  }
}

describe('MotoSesMailbox', () => {
  const moto = new FakeMoto();
  const api = new LocalApi((request, response) =>
    moto.answer(request, response),
  );
  let mailbox: MotoSesMailbox;

  beforeAll(async () => {
    mailbox = new MotoSesMailbox(
      await api.start(),
      'inbox.example.com',
      new PollingWait(10),
    );
  });

  afterAll(() => api.stop());

  it('gives a fresh plus address in its domain each time', () => {
    const first = mailbox.newAddress();

    expect(first).toMatch(/^smoke\+[0-9a-f-]{36}@inbox\.example\.com$/);
    expect(mailbox.newAddress()).not.toBe(first);
  });

  it('waits for the matching email to the address and reads its HTML body as text', async () => {
    const to = mailbox.newAddress();
    moto.sent.push({
      to: mailbox.newAddress(),
      subject: 'Your sign-in code',
      body: '<p>Your one-time code is 999999.</p>',
    });
    setTimeout(
      () =>
        moto.sent.push({
          to,
          subject: 'Your sign-in code',
          body: '<html><body><p>Your one-time code is\n 123456.</p><p>Tom &amp; Ana</p></body></html>',
        }),
      50,
    );

    const message = await mailbox.waitFor(
      to,
      (candidate) => candidate.subject === 'Your sign-in code',
      2_000,
    );

    expect(message).toEqual({
      to: [to],
      subject: 'Your sign-in code',
      text: 'Your one-time code is 123456. Tom & Ana',
    });
  });

  it('reads an emulator that sent nothing yet as an empty mailbox', async () => {
    const empty = new MotoSesMailbox(
      new URL('http://moto.invalid'),
      'inbox.example.com',
      new PollingWait(10),
      () => Promise.resolve(Response.json({})),
    );

    await expect(empty.waitFor('a@b.example', () => true, 30)).rejects.toThrow(
      'A matching email to a@b.example did not arrive within 30 ms',
    );
  });

  it('fails with the status when Moto refuses the read', async () => {
    const broken = new MotoSesMailbox(
      new URL('http://moto.invalid/base'),
      'inbox.example.com',
      new PollingWait(10),
      () => Promise.resolve(new Response('no', { status: 503 })),
    );

    await expect(broken.waitFor('a@b.example', () => true, 50)).rejects.toThrow(
      'Moto answered 503 to /base/moto-api/data.json',
    );
  });
});
