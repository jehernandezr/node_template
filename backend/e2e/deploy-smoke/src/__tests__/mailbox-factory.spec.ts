import { AwsClientFactory } from '@platform/adapters-aws';
import { MailboxFactory } from '../mailbox-factory.ts';
import { MailboxKind } from '../mailbox-kind.enum.ts';
import { MailpitMailbox } from '../mailpit-mailbox.ts';
import { SesInboxMailbox } from '../ses-inbox-mailbox.ts';
import { SmokeSettings } from '../smoke-settings.ts';

/** Records the settings of each SQS client it creates. */
class RecordingClients extends AwsClientFactory {
  readonly sqsSettings: Parameters<AwsClientFactory['sqs']>[0][] = [];

  override sqs(
    settings: Parameters<AwsClientFactory['sqs']>[0],
  ): ReturnType<AwsClientFactory['sqs']> {
    this.sqsSettings.push(settings);
    return super.sqs(settings);
  }
}

describe('MailboxFactory', () => {
  const base = {
    SMOKE_BASE_URL: 'http://localhost:8080',
    SMOKE_EMAIL_DOMAIN: 'smoke.example.test',
  };

  it('opens Mailpit for the mailpit mailbox', () => {
    const mailbox = new MailboxFactory().open(
      SmokeSettings.from({
        ...base,
        SMOKE_MAILBOX: MailboxKind.Mailpit,
        SMOKE_MAILPIT_URL: 'http://localhost:8025',
      }),
    );

    expect(mailbox).toBeInstanceOf(MailpitMailbox);
    expect(mailbox.newAddress()).toMatch(/@smoke\.example\.test$/);
  });

  it('opens the SES inbox queue for the ses-sqs mailbox', () => {
    const mailbox = new MailboxFactory().open(
      SmokeSettings.from({
        ...base,
        SMOKE_MAILBOX: MailboxKind.SesSqs,
        SMOKE_INBOX_QUEUE_URL:
          'https://sqs.us-east-1.amazonaws.com/000000000000/inbox',
        AWS_REGION: 'us-east-1',
      }),
    );

    try {
      expect(mailbox).toBeInstanceOf(SesInboxMailbox);
      expect(mailbox.newAddress()).toMatch(/@smoke\.example\.test$/);
    } finally {
      mailbox.close();
    }
  });

  it('points the SQS client at the AWS endpoint of the run, so a queue URL never sends it elsewhere', () => {
    const clients = new RecordingClients();
    const settings = {
      ...base,
      SMOKE_MAILBOX: MailboxKind.SesSqs,
      SMOKE_INBOX_QUEUE_URL:
        'https://sqs.us-east-1.amazonaws.com/000000000000/inbox',
      AWS_REGION: 'us-east-1',
    };

    new MailboxFactory(clients)
      .open(
        SmokeSettings.from({
          ...settings,
          AWS_ENDPOINT_URL: 'http://localhost.localstack.cloud:4566',
        }),
      )
      .close();
    new MailboxFactory(clients).open(SmokeSettings.from(settings)).close();

    expect(clients.sqsSettings).toEqual([
      {
        AWS_REGION: 'us-east-1',
        AWS_ENDPOINT_URL: 'http://localhost.localstack.cloud:4566',
      },
      { AWS_REGION: 'us-east-1' },
    ]);
  });
});
