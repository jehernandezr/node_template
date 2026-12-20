/** Format of phone numbers: E.164, a plus sign and up to fifteen digits with the country code first. */
export const PhoneNumberFormat = {
  /** Regular expression of a phone number in E.164. */
  pattern: '^\\+[1-9]\\d{6,14}$',
} as const;
