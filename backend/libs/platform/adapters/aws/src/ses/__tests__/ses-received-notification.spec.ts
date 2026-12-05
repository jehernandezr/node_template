import { SesContentEncoding } from '../ses-content-encoding.enum.js';
import { SesReceivedNotification } from '../ses-received-notification.js';
import { SesInboxMessages } from '../../__tests__/utils/index.js';

describe('SesReceivedNotification', () => {
  const email = {
    to: 'smoke+1@inbox.example.com',
    subject: 'Your sign-in code',
    text: 'Your one-time code is 123456.',
  };

  it('reads the email from the SNS envelope', () => {
    expect(
      SesReceivedNotification.parse(SesInboxMessages.snsBody(email)),
    ).toEqual({
      destination: [email.to],
      subject: email.subject,
      text: email.text,
    });
  });

  it('reads the email delivered raw, without the SNS envelope', () => {
    expect(
      SesReceivedNotification.parse(
        JSON.stringify(SesInboxMessages.notification(email)),
      ),
    ).toMatchObject({ destination: [email.to], text: email.text });
  });

  it('decodes base64 content', () => {
    const body = SesInboxMessages.snsBody(email, SesContentEncoding.Base64);

    expect(SesReceivedNotification.parse(body)?.text).toBe(email.text);
  });

  it.each([
    ['text that is not JSON', 'hello'],
    [
      'an SNS subscription confirmation',
      JSON.stringify({
        Type: 'SubscriptionConfirmation',
        Message: 'You have chosen to subscribe',
      }),
    ],
    [
      'an SES bounce notification',
      JSON.stringify({
        Message: JSON.stringify({ notificationType: 'Bounce', mail: {} }),
      }),
    ],
  ])('ignores %s', (_name, body) => {
    expect(SesReceivedNotification.parse(body)).toBeUndefined();
  });
});
