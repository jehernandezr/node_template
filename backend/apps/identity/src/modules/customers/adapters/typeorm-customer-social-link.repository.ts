import { Injectable } from '@nestjs/common';
import type { SocialProvider } from '@contracts/identity';
import {
  PostgresFailureClassifier,
  PostgresSqlState,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import type { CustomerSocialLink } from '../domain/customer-social-link.ts';
import { CustomerSocialLinkRepository } from '../ports/customer-social-link.repository.ts';
import { CustomerSocialIdentityEntity } from './entities/customer-social-identity.entity.ts';

/** `CustomerSocialLinkRepository` over `customer_social_identities` of the business's shard. */
@Injectable()
export class TypeOrmCustomerSocialLinkRepository
  extends TenantIsolatedRepository
  implements CustomerSocialLinkRepository
{
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async findBySubject(
    provider: SocialProvider,
    subject: string,
  ): Promise<CustomerSocialLink | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(CustomerSocialIdentityEntity, {
        tenantId,
        provider,
        subject,
      }),
    );
    return row === null
      ? null
      : TypeOrmCustomerSocialLinkRepository.toDomain(row);
  }

  async listOf(customerId: string): Promise<readonly CustomerSocialLink[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(CustomerSocialIdentityEntity, {
        where: { tenantId, customerId },
        order: { id: 'ASC' },
      }),
    );
    return rows.map((row) => TypeOrmCustomerSocialLinkRepository.toDomain(row));
  }

  async insert(link: CustomerSocialLink): Promise<boolean> {
    const row = new CustomerSocialIdentityEntity();
    row.id = link.id;
    row.tenantId = link.tenantId;
    row.customerId = link.customerId;
    row.provider = link.provider;
    row.subject = link.subject;
    row.email = link.email ?? null;
    row.createdAt = link.linkedAt;
    try {
      await this.insertOwned(CustomerSocialIdentityEntity, row);
      return true;
    } catch (error) {
      if (
        PostgresFailureClassifier.hasSqlState(
          error,
          PostgresSqlState.UniqueViolation,
        )
      ) {
        return false;
      }
      throw error;
    }
  }

  async delete(customerId: string, provider: SocialProvider): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.delete(CustomerSocialIdentityEntity, {
        tenantId,
        customerId,
        provider,
      }),
    );
  }

  private static toDomain(
    row: CustomerSocialIdentityEntity,
  ): CustomerSocialLink {
    return {
      id: row.id,
      tenantId: row.tenantId,
      customerId: row.customerId,
      provider: row.provider as SocialProvider,
      subject: row.subject,
      ...(row.email === null ? {} : { email: row.email }),
      linkedAt: row.createdAt ?? new Date(0),
    };
  }
}
