import { z } from 'zod';
import {
  IdSchema,
  pageOf,
  PhoneNumberSchema,
  TimestampSchema,
} from '@contracts/platform';
import { IdentityLimits } from '../constants/identity.constants.ts';
import { CustomerStatus } from '../enums/customer.enum.ts';
import type {
  CustomerCodeSignInRequest,
  CustomerGuestClaims,
  CustomerGuestSessionRequest,
  CustomerPage,
  CustomerPhoneCodeRequest,
  CustomerPhoneVerificationRequest,
  CustomerProfile,
  CustomerSignInCodeRequest,
  CustomerSignInRequest,
  CustomerSignUpRequest,
} from '../types/customer.type.ts';
import { TenantSlugSchema } from './tenant.schema.ts';
import {
  DisplayNameFieldSchema,
  EmailFieldSchema,
  LocaleFieldSchema,
  PasswordFieldSchema,
} from './user.schema.ts';

export const CustomerStatusSchema = z
  .enum(CustomerStatus)
  .describe(
    'Status of a customer account of a business.',
  ) satisfies z.ZodType<CustomerStatus>;

export const CustomerSignUpRequestSchema = z
  .strictObject({
    tenant: TenantSlugSchema,
    email: EmailFieldSchema,
    password: PasswordFieldSchema,
    displayName: DisplayNameFieldSchema,
    locale: LocaleFieldSchema,
  })
  .describe(
    'Sign-up of a customer at the business of the tenant named by its slug.',
  ) satisfies z.ZodType<CustomerSignUpRequest>;

export const CustomerSignInRequestSchema = z
  .strictObject({
    tenant: TenantSlugSchema,
    email: z.email().max(IdentityLimits.emailMaxLength),
    password: z.string().min(1).max(IdentityLimits.passwordMaxLength),
  })
  .describe(
    'Sign-in of a customer at the business of the tenant named by its slug.',
  ) satisfies z.ZodType<CustomerSignInRequest>;

const PhoneCodeSchema = z
  .string()
  .regex(new RegExp(`^\\d{${IdentityLimits.phoneCodeLength}}$`))
  .describe('One-time code received by SMS.');

export const CustomerPhoneVerificationRequestSchema = z
  .strictObject({ phone: PhoneNumberSchema })
  .describe(
    'A phone the signed-in customer wants to verify, in E.164.',
  ) satisfies z.ZodType<CustomerPhoneVerificationRequest>;

export const CustomerPhoneCodeRequestSchema = z
  .strictObject({ code: PhoneCodeSchema })
  .describe(
    'The code the customer received by SMS.',
  ) satisfies z.ZodType<CustomerPhoneCodeRequest>;

export const CustomerSignInCodeRequestSchema = z
  .strictObject({ tenant: TenantSlugSchema, phone: PhoneNumberSchema })
  .describe(
    'Request of a sign-in code by SMS to the verified phone of a customer of the business named by its slug.',
  ) satisfies z.ZodType<CustomerSignInCodeRequest>;

export const CustomerCodeSignInRequestSchema = z
  .strictObject({
    tenant: TenantSlugSchema,
    phone: PhoneNumberSchema,
    code: PhoneCodeSchema,
  })
  .describe(
    'Sign-in of a customer with the code sent by SMS to their verified phone.',
  ) satisfies z.ZodType<CustomerCodeSignInRequest>;

export const CustomerGuestSessionRequestSchema = z
  .strictObject({
    tenant: TenantSlugSchema,
    email: EmailFieldSchema,
    displayName: DisplayNameFieldSchema,
    locale: LocaleFieldSchema,
  })
  .describe(
    'Start of a guest session at the business of the tenant named by its slug, to buy without an account.',
  ) satisfies z.ZodType<CustomerGuestSessionRequest>;

export const CustomerGuestClaimsSchema = z
  .object({
    guestIds: z.array(IdSchema),
  })
  .describe(
    'The guests taken into the account: those that bought with its email at the business.',
  ) satisfies z.ZodType<CustomerGuestClaims>;

export const CustomerProfileSchema = z
  .object({
    id: IdSchema,
    tenantId: IdSchema,
    email: EmailFieldSchema,
    displayName: DisplayNameFieldSchema,
    locale: LocaleFieldSchema,
    status: CustomerStatusSchema,
    createdAt: TimestampSchema,
    emailVerifiedAt: TimestampSchema.optional(),
    phone: PhoneNumberSchema.optional(),
    phoneVerifiedAt: TimestampSchema.optional(),
  })
  .describe(
    'A customer account of a business.',
  ) satisfies z.ZodType<CustomerProfile>;

export const CustomerPageSchema = pageOf(CustomerProfileSchema).describe(
  'Page of the customers of a business.',
) satisfies z.ZodType<CustomerPage>;
