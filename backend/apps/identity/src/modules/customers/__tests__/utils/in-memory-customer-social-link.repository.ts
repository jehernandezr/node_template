import type { SocialProvider } from '@contracts/identity';
import type { CustomerSocialLink } from '../../domain/customer-social-link.ts';
import { CustomerSocialLinkRepository } from '../../ports/customer-social-link.repository.ts';

/** Social links in memory, shared by every business and filtered by the pinned one, like the shard with RLS. */
export class InMemoryCustomerSocialLinkRepository extends CustomerSocialLinkRepository {
  constructor(
    private readonly rows: CustomerSocialLink[] = [],
    private readonly tenantId: string | null = null,
  ) {
    super();
  }

  override forTenant(tenantId: string): InMemoryCustomerSocialLinkRepository {
    return new InMemoryCustomerSocialLinkRepository(this.rows, tenantId);
  }

  override async findBySubject(
    provider: SocialProvider,
    subject: string,
  ): Promise<CustomerSocialLink | null> {
    return (
      this.owned().find(
        (link) => link.provider === provider && link.subject === subject,
      ) ?? null
    );
  }

  override async listOf(
    customerId: string,
  ): Promise<readonly CustomerSocialLink[]> {
    return this.owned().filter((link) => link.customerId === customerId);
  }

  override async insert(link: CustomerSocialLink): Promise<boolean> {
    const taken = this.owned().some(
      (row) =>
        row.provider === link.provider &&
        (row.subject === link.subject || row.customerId === link.customerId),
    );
    if (taken) {
      return false;
    }
    this.rows.push(link);
    return true;
  }

  override async delete(
    customerId: string,
    provider: SocialProvider,
  ): Promise<void> {
    const index = this.rows.findIndex(
      (link) =>
        link.tenantId === this.tenantId &&
        link.customerId === customerId &&
        link.provider === provider,
    );
    if (index >= 0) {
      this.rows.splice(index, 1);
    }
  }

  private owned(): CustomerSocialLink[] {
    if (this.tenantId === null) {
      throw new Error('Pin a business with forTenant first');
    }
    return this.rows.filter((link) => link.tenantId === this.tenantId);
  }
}
