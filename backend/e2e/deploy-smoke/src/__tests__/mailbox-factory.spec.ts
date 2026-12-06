import { MailboxFactory } from '../mailbox-factory.ts';
import { MailboxKind } from '../mailbox-kind.enum.ts';
import { MailpitMailbox } from '../mailpit-mailbox.ts';
import { MotoSesMailbox } from '../moto-ses-mailbox.ts';
import { SesInboxMailbox } from '../ses-inbox-mailbox.ts';
import { SmokeSettings } from '../smoke-settings.ts';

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

  it("opens Moto's sent emails for the moto-ses mailbox", () => {
    const mailbox = new MailboxFactory().open(
      SmokeSettings.from({
        ...base,
        SMOKE_MAILBOX: MailboxKind.MotoSes,
        SMOKE_MOTO_URL: 'http://127.0.0.1:5000',
      }),
    );

    expect(mailbox).toBeInstanceOf(MotoSesMailbox);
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
});
