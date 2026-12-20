import { PublishCommand, type SNSClient } from '@aws-sdk/client-sns';
import type { AwsErrorTranslator } from '../aws-error-translator.ts';
import { AwsOperation } from '../aws-operation.enum.ts';

/**
 * Sends text messages to phone numbers with SNS, as transactional SMS so a carrier delivers them ahead of marketing
 * traffic. An SDK error comes out as `PLATFORM.MESSAGING.TRANSPORT_FAILED`, retryable if it is throttling, network or
 * a server fault; the phone number never goes in the message. It shares the SNS client of the bus, so it does not
 * close it.
 */
export class SnsSmsClient {
  private static readonly SMS_TYPE = 'AWS.SNS.SMS.SMSType';
  private static readonly TRANSACTIONAL = 'Transactional';

  constructor(
    private readonly client: SNSClient,
    private readonly errors: AwsErrorTranslator,
  ) {}

  /**
   * Sends one text message and returns the id SNS assigns to it.
   * @param phone Number in E.164 format, such as `+573001234567`.
   * @param text Body of the message.
   * @returns The message id.
   */
  async send(phone: string, text: string): Promise<string> {
    try {
      const output = await this.client.send(
        new PublishCommand({
          PhoneNumber: phone,
          Message: text,
          MessageAttributes: {
            [SnsSmsClient.SMS_TYPE]: {
              DataType: 'String',
              StringValue: SnsSmsClient.TRANSACTIONAL,
            },
          },
        }),
      );
      return output.MessageId ?? '';
    } catch (error) {
      throw this.errors.translate(AwsOperation.PublishSms, error);
    }
  }
}
