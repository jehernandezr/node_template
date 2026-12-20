import { PublishCommand } from '@aws-sdk/client-sns';
import { MessagingErrorCode } from '@platform/messaging';
import { AwsErrorTranslator } from '../../aws-error-translator.ts';
import { FakeSnsClient } from '../../__tests__/utils/index.ts';
import { SnsSmsClient } from '../sns-sms-client.ts';

const PHONE = '+573001234567';

class ThrottlingError extends Error {
  readonly $fault = 'client';
  readonly $retryable = { throttling: true };
}

class InvalidParameterError extends Error {
  readonly $fault = 'client';
}

describe('SnsSmsClient', () => {
  it('publishes one transactional SMS to the number and returns the SNS id', async () => {
    const sns = new FakeSnsClient().on(PublishCommand, () => ({
      MessageId: 'sms-1',
    }));

    const id = await new SnsSmsClient(sns, new AwsErrorTranslator()).send(
      PHONE,
      'Your code is 123456',
    );

    expect(id).toBe('sms-1');
    expect(sns.sentOf(PublishCommand).map((command) => command.input)).toEqual([
      {
        PhoneNumber: PHONE,
        Message: 'Your code is 123456',
        MessageAttributes: {
          'AWS.SNS.SMS.SMSType': {
            DataType: 'String',
            StringValue: 'Transactional',
          },
        },
      },
    ]);
  });

  it('reports throttling as a retryable transport failure without the phone number', async () => {
    const sns = new FakeSnsClient().once(PublishCommand, () => {
      throw new ThrottlingError('Throttling');
    });

    const sending = new SnsSmsClient(sns, new AwsErrorTranslator()).send(
      PHONE,
      'Your code is 123456',
    );

    await expect(sending).rejects.toMatchObject({
      code: MessagingErrorCode.TransportFailed,
      retryable: true,
    });
    await expect(sending).rejects.not.toThrow(/3001234567/);
  });

  it('reports an invalid number as a permanent failure', async () => {
    const sns = new FakeSnsClient().once(PublishCommand, () => {
      throw new InvalidParameterError('InvalidParameter');
    });

    await expect(
      new SnsSmsClient(sns, new AwsErrorTranslator()).send(PHONE, 'Code'),
    ).rejects.toMatchObject({ retryable: false });
  });
});
