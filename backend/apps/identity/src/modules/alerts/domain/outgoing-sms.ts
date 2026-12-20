import type { SmsTemplate } from '@contracts/notifications';

/** A one-time code by SMS: template, phone in E.164, language of the person and the code. */
export interface OutgoingSms {
  readonly template: SmsTemplate;
  readonly to: string;
  readonly locale: string;
  readonly code: string;
}
