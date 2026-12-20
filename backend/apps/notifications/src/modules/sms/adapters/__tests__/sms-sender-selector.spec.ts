import { AwsErrorTranslator, SnsSmsClient } from '@platform/adapters-aws';
import { FakeSnsClient } from '@platform/adapters-aws/test-utils';
import { ConfigValidationError } from '@platform/config';
import { SmsSenderKind } from '../../../../shared/enums/sms-sender-kind.enum.ts';
import { InMemorySmsSender } from '../in-memory-sms-sender.ts';
import { SmsSenderSelector } from '../sms-sender-selector.ts';
import { SnsSmsSender } from '../sns-sms-sender.ts';

const PHONE = '+573001234567';

class SelectionFixture {
  readonly sns = new FakeSnsClient();

  select(kind: SmsSenderKind) {
    return new SmsSenderSelector(
      new SnsSmsClient(this.sns, new AwsErrorTranslator()),
    ).select({ NOTIFICATIONS_SMS_SENDER: kind });
  }

  selectWithoutAws(kind: SmsSenderKind) {
    return new SmsSenderSelector(undefined).select({
      NOTIFICATIONS_SMS_SENDER: kind,
    });
  }
}

describe('SmsSenderSelector', () => {
  it('keeps the messages in memory when the kind is memory', async () => {
    const sender = new SelectionFixture().select(SmsSenderKind.Memory);

    await expect(sender.send(PHONE, 'Code 1234')).resolves.toBe('memory-sms-1');
    expect(sender).toBeInstanceOf(InMemorySmsSender);
    expect((sender as InMemorySmsSender).sent).toEqual([
      { to: PHONE, text: 'Code 1234' },
    ]);
  });

  it('sends through SNS with the client of the AWS adapter', async () => {
    const fixture = new SelectionFixture();

    const sender = fixture.select(SmsSenderKind.Sns);

    await sender.send(PHONE, 'Code 1234');
    expect(sender).toBeInstanceOf(SnsSmsSender);
    expect(fixture.sns.sent).toHaveLength(1);
  });

  it('fails with ConfigValidationError when SNS is asked for without the AWS adapter', () => {
    expect(() =>
      new SelectionFixture().selectWithoutAws(SmsSenderKind.Sns),
    ).toThrow(ConfigValidationError);
  });
});
