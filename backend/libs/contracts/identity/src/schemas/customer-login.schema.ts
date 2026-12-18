import { z } from 'zod';
import { IdSchema, TimestampSchema } from '@contracts/platform';
import { IdentityLimits } from '../constants/identity.constants.ts';
import type {
  CustomerLinkedAccount,
  CustomerLinkList,
  LinkCustomerAccountRequest,
  SwitchCustomerBusinessRequest,
  UnlinkCustomerAccountRequest,
} from '../types/customer-login.type.ts';
import { TenantSlugSchema } from './tenant.schema.ts';

export const CustomerLinkedAccountSchema = z
  .object({
    tenantId: IdSchema,
    tenantSlug: TenantSlugSchema,
    tenantName: z.string().min(1).max(IdentityLimits.tenantNameMaxLength),
    customerId: IdSchema,
    linkedAt: TimestampSchema,
    current: z.boolean(),
  })
  .describe(
    'A customer account at one business, joined to the login.',
  ) satisfies z.ZodType<CustomerLinkedAccount>;

export const CustomerLinkListSchema = z
  .object({
    items: z
      .array(CustomerLinkedAccountSchema)
      .max(IdentityLimits.maxCustomerLoginAccounts),
  })
  .describe(
    'The accounts joined under the login; empty while the account stands alone.',
  ) satisfies z.ZodType<CustomerLinkList>;

export const LinkCustomerAccountRequestSchema = z
  .strictObject({
    tenant: TenantSlugSchema,
    password: z.string().min(1).max(IdentityLimits.passwordMaxLength),
  })
  .describe(
    'The business, by slug, whose account with the same email joins the login, and that account password.',
  ) satisfies z.ZodType<LinkCustomerAccountRequest>;

export const UnlinkCustomerAccountRequestSchema = z
  .strictObject({ tenantId: IdSchema })
  .describe(
    'Business whose account leaves the login.',
  ) satisfies z.ZodType<UnlinkCustomerAccountRequest>;

export const SwitchCustomerBusinessRequestSchema = z
  .strictObject({ tenantId: IdSchema })
  .describe(
    'Business of the login where the customer opens a session.',
  ) satisfies z.ZodType<SwitchCustomerBusinessRequest>;
