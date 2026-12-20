import type { SnsSmsClient } from '@platform/adapters-aws';
import { SmsSender } from '../ports/sms-sender.ts';

/** Text messages through SNS on AWS, as transactional SMS. */
export class SnsSmsSender extends SmsSender {
  constructor(private readonly sns: SnsSmsClient) {
    super();
  }

  override send(to: string, text: string): Promise<string> {
    return this.sns.send(to, text);
  }
}
