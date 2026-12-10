import { AwsErrorTranslator, SesEmailClient } from '@platform/adapters-aws';
import { FakeSesClient } from '@platform/adapters-aws/test-utils';
import { ConfigValidationError } from '@platform/config';
import { EmailSenderKind } from '../../../../shared/enums/email-sender-kind.enum.ts';
import { EmailSenderSelector } from '../email-sender-selector.ts';
import { InMemoryEmailSender } from '../in-memory-email-sender.ts';
import { SesEmailSender } from '../ses-email-sender.ts';

class SelectionFixture {
  readonly ses = new FakeSesClient();

  select(kind: EmailSenderKind) {
    return new EmailSenderSelector(
      new SesEmailClient(this.ses, new AwsErrorTranslator()),
    ).select({ NOTIFICATIONS_EMAIL_SENDER: kind });
  }

  selectWithoutAws(kind: EmailSenderKind) {
    return new EmailSenderSelector(undefined).select({
      NOTIFICATIONS_EMAIL_SENDER: kind,
    });
  }
}

describe('EmailSenderSelector', () => {
  it('keeps the email in memory when the kind is memory', () => {
    expect(
      new SelectionFixture().select(EmailSenderKind.Memory),
    ).toBeInstanceOf(InMemoryEmailSender);
  });

  it('sends through SES with the client of the AWS adapter', async () => {
    const fixture = new SelectionFixture();

    const sender = fixture.select(EmailSenderKind.Ses);
    await sender.send({
      from: 'noreply@example.test',
      to: 'user@example.test',
      subject: 'Subject',
      text: 'Text',
      html: '<p>Html</p>',
    });

    expect(sender).toBeInstanceOf(SesEmailSender);
    expect(fixture.ses.sentEmails()).toHaveLength(1);
  });

  it('fails with ConfigValidationError when SES is asked for without the AWS adapter', () => {
    expect(() =>
      new SelectionFixture().selectWithoutAws(EmailSenderKind.Ses),
    ).toThrow(ConfigValidationError);
  });
});
