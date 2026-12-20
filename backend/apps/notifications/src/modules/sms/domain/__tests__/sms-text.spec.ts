import { SmsTemplate } from '@contracts/notifications';
import { SmsText } from '../sms-text.ts';

describe('SmsText', () => {
  it.each([
    [
      SmsTemplate.SignInCode,
      'en',
      'Your sign-in code is 123456. Do not share it with anyone.',
    ],
    [
      SmsTemplate.PhoneVerification,
      'en-US',
      'Your code to verify this phone is 123456. Do not share it with anyone.',
    ],
    [
      SmsTemplate.SignInCode,
      'es-CO',
      'Tu código para iniciar sesión es 123456. No lo compartas con nadie.',
    ],
    [
      SmsTemplate.PhoneVerification,
      'ES',
      'Tu código para verificar este teléfono es 123456. No lo compartas con nadie.',
    ],
  ])('renders %s in %s with the code', (template, locale, text) => {
    expect(SmsText.render(template, locale, '123456')).toBe(text);
  });

  it('falls back to English for a language it does not ship', () => {
    expect(SmsText.render(SmsTemplate.SignInCode, 'fr-FR', '4242')).toBe(
      'Your sign-in code is 4242. Do not share it with anyone.',
    );
  });
});
