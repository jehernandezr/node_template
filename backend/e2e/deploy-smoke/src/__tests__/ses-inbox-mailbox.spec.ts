import { AwsErrorTranslator, SesInboxQueue } from '@platform/adapters-aws';
import {
  FakeSqsClient,
  ReceiveMessageCommand,
  SesInboxMessages,
  type TestEmail,
} from '@platform/adapters-aws/test-utils';
import { FixedClock } from '@platform/kernel/test-utils';
import { SesInboxMailbox } from '../ses-inbox-mailbox.ts';

describe('SesInboxMailbox', () => {
  const setup = () => {
    const sqs = new FakeSqsClient();
    const clock = new FixedClock();
    const mailbox = new SesInboxMailbox(
      new SesInboxQueue(
        sqs,
        'https://sqs.us-east-1.amazonaws.com/000000000000/smoke-inbox',
        clock,
        new AwsErrorTranslator(),
      ),
      'inbox.example.com',
    );
    return { sqs, clock, mailbox };
  };
  const delivered = (...emails: TestEmail[]) => ({
    Messages: emails.map((email, index) => ({
      MessageId: `m-${index}`,
      ReceiptHandle: `rh-${index}`,
      Body: SesInboxMessages.snsBody(email),
    })),
  });

  it('gives a fresh plus address in its domain each time', () => {
    const { mailbox } = setup();

    expect(mailbox.newAddress()).toMatch(
      /^smoke\+[0-9a-f-]{36}@inbox\.example\.com$/,
    );
    expect(mailbox.newAddress()).not.toBe(mailbox.newAddress());
  });

  it('returns the matching email to the address, skipping emails to other runs', async () => {
    const { sqs, mailbox } = setup();
    const to = mailbox.newAddress();
    sqs.once(ReceiveMessageCommand, () =>
      delivered(
        {
          to: 'smoke+other@inbox.example.com',
          subject: 'Your sign-in code',
          text: 'Your one-time code is 111111.',
        },
        { to, subject: 'Confirm your email', text: 'Not this one.' },
        {
          to: to.toUpperCase(),
          subject: 'Your sign-in code',
          text: 'Your one-time code is 222222.',
        },
      ),
    );

    const message = await mailbox.waitFor(
      to,
      (candidate) => candidate.subject === 'Your sign-in code',
      5_000,
    );

    expect(message).toEqual({
      to: [to.toUpperCase()],
      subject: 'Your sign-in code',
      text: 'Your one-time code is 222222.',
    });
  });

  it('fails naming the address when nothing matches in time', async () => {
    const { sqs, clock, mailbox } = setup();
    sqs.on(ReceiveMessageCommand, () => {
      clock.advance(20);
      return {};
    });

    await expect(
      mailbox.waitFor('smoke+1@inbox.example.com', () => true, 50),
    ).rejects.toThrow(
      'A matching email to smoke+1@inbox.example.com did not arrive within 50 ms',
    );
  });

  it('closes the SQS client', () => {
    const { sqs, mailbox } = setup();

    mailbox.close();

    expect(sqs.closes).toBe(1);
  });
});
