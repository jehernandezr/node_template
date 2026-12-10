import { SmokeSettings } from '../smoke-settings.ts';

describe('SmokeSettings', () => {
  const QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/000000000000/inbox';
  const env = (overrides: Record<string, string | undefined> = {}) => ({
    SMOKE_BASE_URL: 'https://api.dev.example.com',
    SMOKE_EMAIL_DOMAIN: 'Inbox.Dev.Example.com',
    SMOKE_INBOX_QUEUE_URL: QUEUE_URL,
    AWS_REGION: 'us-east-1',
    ...overrides,
  });

  it('reads the base URL, the email domain in lowercase and the SES inbox queue with its region', () => {
    const settings = SmokeSettings.from(env());

    expect(settings.baseUrl.href).toBe('https://api.dev.example.com/');
    expect(settings.emailDomain).toBe('inbox.dev.example.com');
    expect(settings.mailbox).toEqual({
      queueUrl: QUEUE_URL,
      region: 'us-east-1',
    });
  });

  it('reads the AWS endpoint the SDK of the run is pointed at, when there is one', () => {
    expect(
      SmokeSettings.from(env({ AWS_ENDPOINT_URL: 'http://127.0.0.1:4566' }))
        .mailbox,
    ).toEqual({
      queueUrl: QUEUE_URL,
      region: 'us-east-1',
      endpoint: 'http://127.0.0.1:4566',
    });
    expect(SmokeSettings.from(env()).mailbox).not.toHaveProperty('endpoint');
  });

  it.each([
    [env({ SMOKE_BASE_URL: 'ftp://api.example.com' }), 'SMOKE_BASE_URL'],
    [env({ SMOKE_BASE_URL: undefined }), 'SMOKE_BASE_URL'],
    [env({ SMOKE_EMAIL_DOMAIN: 'not a domain' }), 'SMOKE_EMAIL_DOMAIN'],
    [env({ SMOKE_INBOX_QUEUE_URL: 'queue' }), 'SMOKE_INBOX_QUEUE_URL'],
    [env({ AWS_REGION: undefined }), 'AWS_REGION'],
    [env({ AWS_ENDPOINT_URL: 'not a url' }), 'AWS_ENDPOINT_URL'],
  ])('names the invalid variable %#', (values, name) => {
    expect(() => SmokeSettings.from(values)).toThrow(
      new RegExp(`^${name} must be `),
    );
  });

  it('never repeats the invalid value', () => {
    const read = () =>
      SmokeSettings.from(env({ SMOKE_INBOX_QUEUE_URL: 'secret-host-value' }));

    expect(read).toThrow(
      'SMOKE_INBOX_QUEUE_URL must be the URL of the SQS inbox queue',
    );
    expect(read).not.toThrow(/secret-host-value/);
  });
});
