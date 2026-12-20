import { SmsTemplate } from '@contracts/notifications';
import { RpcOutcome } from '@platform/primitives';
import { InMemorySmsSender } from '../../adapters/in-memory-sms-sender.ts';
import { SmsInternalHandler } from '../sms.internal.ts';

const PHONE = '+573001234567';

describe('SmsInternalHandler', () => {
  it('sends the text of the template in the locale of the person', async () => {
    const sender = new InMemorySmsSender();

    const result = await new SmsInternalHandler(sender).send({
      template: SmsTemplate.SignInCode,
      to: PHONE,
      locale: 'es-CO',
      code: '123456',
    });

    expect(result).toEqual({ outcome: RpcOutcome.success({}) });
    expect(sender.sent).toEqual([
      {
        to: PHONE,
        text: 'Tu código para iniciar sesión es 123456. No lo compartas con nadie.',
      },
    ]);
  });

  it('uses the default locale when the request carries none', async () => {
    const sender = new InMemorySmsSender();

    await new SmsInternalHandler(sender).send({
      template: SmsTemplate.PhoneVerification,
      to: PHONE,
      code: '4242',
    });

    expect(sender.sent[0]?.text).toContain('4242');
  });
});
