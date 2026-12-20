import { SmsTemplate } from '@contracts/notifications';

/**
 * The text of each SMS template in the languages the platform ships, with the code in place. A locale is read by its
 * language (`es-CO` is `es`) and an unknown language falls back to English. Texts stay short and plain, one SMS
 * segment, and tell the person never to share the code.
 */
export class SmsText {
  private static readonly FALLBACK = 'en';
  private static readonly TEXTS: Readonly<
    Record<string, Readonly<Record<SmsTemplate, string>>>
  > = {
    en: {
      [SmsTemplate.SignInCode]:
        'Your sign-in code is {code}. Do not share it with anyone.',
      [SmsTemplate.PhoneVerification]:
        'Your code to verify this phone is {code}. Do not share it with anyone.',
    },
    es: {
      [SmsTemplate.SignInCode]:
        'Tu código para iniciar sesión es {code}. No lo compartas con nadie.',
      [SmsTemplate.PhoneVerification]:
        'Tu código para verificar este teléfono es {code}. No lo compartas con nadie.',
    },
  };

  /**
   * The text of a template in a locale, with the code in place.
   * @param template Template of the message.
   * @param locale Locale of the person, such as `es-CO`.
   * @param code One-time code.
   * @returns The text to send.
   */
  static render(template: SmsTemplate, locale: string, code: string): string {
    const language = locale.split('-')[0]?.toLowerCase() ?? SmsText.FALLBACK;
    const texts = SmsText.TEXTS[language] ?? SmsText.TEXTS[SmsText.FALLBACK];
    return (texts?.[template] ?? '').replace('{code}', code);
  }
}
