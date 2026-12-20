import type { SocialProvider } from '@contracts/identity';
import type { CustomerSocialLink } from '../domain/customer-social-link.ts';

/** Provider accounts linked to customer accounts, in the shard of the business. */
export abstract class CustomerSocialLinkRepository {
  /**
   * The repository pinned to one business.
   * @param tenantId Business.
   * @returns The pinned repository.
   */
  abstract forTenant(tenantId: string): CustomerSocialLinkRepository;

  /**
   * Reads the link of a provider account at the business.
   * @param provider Provider.
   * @param subject The provider's id of the person.
   * @returns The link, or `null`.
   */
  abstract findBySubject(
    provider: SocialProvider,
    subject: string,
  ): Promise<CustomerSocialLink | null>;

  /**
   * Lists the links of a customer, oldest first.
   * @param customerId Customer.
   * @returns The links.
   */
  abstract listOf(customerId: string): Promise<readonly CustomerSocialLink[]>;

  /**
   * Stores a link. Returns `false` if the provider account, or that provider for the customer, is already linked.
   * @param link Link to store.
   * @returns Whether it was stored.
   */
  abstract insert(link: CustomerSocialLink): Promise<boolean>;

  /**
   * Removes the link of a provider from a customer.
   * @param customerId Customer.
   * @param provider Provider.
   */
  abstract delete(customerId: string, provider: SocialProvider): Promise<void>;
}
