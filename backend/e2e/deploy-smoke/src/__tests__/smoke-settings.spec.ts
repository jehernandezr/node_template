import { MailboxKind } from '../mailbox-kind.enum.ts';
import { SmokeSettings } from '../smoke-settings.ts';

describe('SmokeSettings', () => {
  const QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/000000000000/inbox';
  const mailpit = (overrides: Record<string, string | undefined> = {}) => ({
    SMOKE_BASE_URL: 'http://localhost:8080',
    SMOKE_EMAIL_DOMAIN: 'Smoke.Example.Test',
    SMOKE_MAILBOX: MailboxKind.Mailpit,
    SMOKE_MAILPIT_URL: 'http://localhost:8025',
    ...overrides,
  });
  const sesSqs = (overrides: Record<string, string | undefined> = {}) => ({
    SMOKE_BASE_URL: 'https://api.dev.example.com',
    SMOKE_EMAIL_DOMAIN: 'inbox.dev.example.com',
    SMOKE_MAILBOX: MailboxKind.SesSqs,
    SMOKE_INBOX_QUEUE_URL: QUEUE_URL,
    AWS_REGION: 'us-east-1',
    ...overrides,
  });

  it('reads the base URL, the email domain in lowercase and the Mailpit mailbox', () => {
    const settings = SmokeSettings.from(mailpit());

    expect(settings.baseUrl.href).toBe('http://localhost:8080/');
    expect(settings.emailDomain).toBe('smoke.example.test');
    expect(settings.mailbox).toEqual({
      kind: MailboxKind.Mailpit,
      url: new URL('http://localhost:8025'),
    });
  });

  it('reads the SES inbox queue and its region', () => {
    expect(SmokeSettings.from(sesSqs()).mailbox).toEqual({
      kind: MailboxKind.SesSqs,
      queueUrl: QUEUE_URL,
      region: 'us-east-1',
    });
  });

  it('reads the AWS endpoint the SDK of the run is pointed at, when there is one', () => {
    expect(
      SmokeSettings.from(
        sesSqs({ AWS_ENDPOINT_URL: 'http://localhost.localstack.cloud:4566' }),
      ).mailbox,
    ).toEqual({
      kind: MailboxKind.SesSqs,
      queueUrl: QUEUE_URL,
      region: 'us-east-1',
      endpoint: 'http://localhost.localstack.cloud:4566',
    });
    expect(SmokeSettings.from(sesSqs()).mailbox).not.toHaveProperty('endpoint');
  });

  it('does not need the variables of the other mailbox', () => {
    expect(() =>
      SmokeSettings.from(mailpit({ AWS_REGION: undefined })),
    ).not.toThrow();
    expect(() =>
      SmokeSettings.from(sesSqs({ SMOKE_MAILPIT_URL: undefined })),
    ).not.toThrow();
  });

  it.each([
    [mailpit({ SMOKE_BASE_URL: 'ftp://api.example.com' }), 'SMOKE_BASE_URL'],
    [mailpit({ SMOKE_BASE_URL: undefined }), 'SMOKE_BASE_URL'],
    [mailpit({ SMOKE_EMAIL_DOMAIN: 'not a domain' }), 'SMOKE_EMAIL_DOMAIN'],
    [mailpit({ SMOKE_MAILBOX: 'gmail' }), 'SMOKE_MAILBOX'],
    [mailpit({ SMOKE_MAILPIT_URL: undefined }), 'SMOKE_MAILPIT_URL'],
    [sesSqs({ SMOKE_INBOX_QUEUE_URL: 'queue' }), 'SMOKE_INBOX_QUEUE_URL'],
    [sesSqs({ AWS_REGION: undefined }), 'AWS_REGION'],
    [sesSqs({ AWS_ENDPOINT_URL: 'not a url' }), 'AWS_ENDPOINT_URL'],
  ])('names the invalid variable %#', (env, name) => {
    expect(() => SmokeSettings.from(env)).toThrow(
      new RegExp(`^${name} must be `),
    );
  });

  it('never repeats the invalid value', () => {
    const read = () =>
      SmokeSettings.from(mailpit({ SMOKE_MAILPIT_URL: 'secret-host-value' }));

    expect(read).toThrow(
      'SMOKE_MAILPIT_URL must be the http(s) URL of Mailpit',
    );
    expect(read).not.toThrow(/secret-host-value/);
  });
});
