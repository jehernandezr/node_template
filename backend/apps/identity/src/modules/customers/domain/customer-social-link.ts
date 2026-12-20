import type { SocialProvider } from '@contracts/identity';

/** A provider account that signs in to a customer account of a business. */
export interface CustomerSocialLink {
  readonly id: string;
  readonly tenantId: string;
  readonly customerId: string;
  readonly provider: SocialProvider;
  readonly subject: string;
  /** The email the provider gave when the link was made. */
  readonly email?: string;
  readonly linkedAt: Date;
}
