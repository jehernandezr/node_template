import { z } from 'zod';
import { PhoneNumberFormat } from '../constants/phone-number.constants.ts';

/** Phone number in E.164, such as `+573001234567`. */
export const PhoneNumberSchema = z
  .string()
  .regex(new RegExp(PhoneNumberFormat.pattern))
  .describe(
    'Phone number in E.164: a plus sign, the country code and the number, up to fifteen digits.',
  ) satisfies z.ZodType<string>;
