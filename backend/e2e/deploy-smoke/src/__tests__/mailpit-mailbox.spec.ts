import type { ServerResponse } from 'node:http';
import { MailpitMailbox } from '../mailpit-mailbox.ts';
import { PollingWait } from '../polling-wait.ts';
import { LocalApi, type ReceivedRequest } from './utils/index.ts';

interface StoredEmail {
  readonly id: string;
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

class FakeMailpit {
  readonly emails: StoredEmail[] = [];

  answer(request: ReceivedRequest, response: ServerResponse): void {
    const url = new URL(request.url, 'http://mailpit');
    const reply = (status: number, body: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (url.pathname === '/mail/api/v1/search') {
      const query = url.searchParams.get('query') ?? '';
      const messages = this.emails
        .filter((email) => query === `to:"${email.to}"`)
        .map((email) => ({ ID: email.id, Subject: email.subject }));
      reply(200, { messages, messages_count: messages.length });
      return;
    }
    const email = this.emails.find(
      (candidate) => url.pathname === `/mail/api/v1/message/${candidate.id}`,
    );
    if (email === undefined) {
      reply(404, { error: 'not found' });
      return;
    }
    reply(200, {
      ID: email.id,
      To: [{ Name: '', Address: email.to }],
      Subject: email.subject,
      Text: email.text,
      HTML: `<p>${email.text}</p>`,
    });
  }
}

describe('MailpitMailbox', () => {
  const mailpit = new FakeMailpit();
  const api = new LocalApi((request, response) =>
    mailpit.answer(request, response),
  );
  let mailbox: MailpitMailbox;

  beforeAll(async () => {
    const base = await api.start();
    mailbox = new MailpitMailbox(
      new URL('/mail', base),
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

  it('waits for the matching email to the address and returns its text body', async () => {
    const to = mailbox.newAddress();
    mailpit.emails.push({
      id: 'a1',
      to,
      subject: 'Confirm your email',
      text: 'Your code to confirm your email is abc.',
    });
    setTimeout(
      () =>
        mailpit.emails.push({
          id: 'b2',
          to,
          subject: 'Your sign-in code',
          text: 'Your one-time code is 123456.',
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
      text: 'Your one-time code is 123456.',
    });
    expect(
      api.received.map((request) =>
        new URL(request.url, 'http://mailpit').searchParams.get('query'),
      ),
    ).toContain(`to:"${to}"`);
  });

  it('fails naming the address when nothing matches in time', async () => {
    const to = mailbox.newAddress();

    await expect(mailbox.waitFor(to, () => true, 50)).rejects.toThrow(
      `A matching email to ${to} did not arrive within 50 ms`,
    );
  });

  it('fails with the status when Mailpit refuses the search', async () => {
    const broken = new MailpitMailbox(
      new URL('http://127.0.0.1:1/elsewhere'),
      'inbox.example.com',
      new PollingWait(10),
      () => Promise.resolve(new Response('no', { status: 503 })),
    );

    await expect(broken.waitFor('a@b.example', () => true, 50)).rejects.toThrow(
      'Mailpit answered 503 to /elsewhere/api/v1/search',
    );
  });
});
