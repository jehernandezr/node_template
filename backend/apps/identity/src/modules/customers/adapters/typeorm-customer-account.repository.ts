import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { CustomerStatus } from '@contracts/identity';
import {
  PostgresFailureClassifier,
  PostgresSqlState,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import { CustomerAccount } from '../domain/customer-account.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerAccountEntity } from './entities/customer-account.entity.ts';

/** `CustomerAccountRepository` over `customer_accounts` of the business's shard. */
@Injectable()
export class TypeOrmCustomerAccountRepository
  extends TenantIsolatedRepository
  implements CustomerAccountRepository
{
  private static readonly REGISTERED: readonly CustomerStatus[] = [
    CustomerStatus.PendingVerification,
    CustomerStatus.Active,
  ];

  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async find(customerId: string): Promise<CustomerAccount | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(CustomerAccountEntity, { id: customerId, tenantId }),
    );
    return row === null ? null : TypeOrmCustomerAccountRepository.toDomain(row);
  }

  async findByEmail(email: string): Promise<CustomerAccount | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(CustomerAccountEntity, {
        email,
        tenantId,
        status: In(TypeOrmCustomerAccountRepository.REGISTERED),
      }),
    );
    return row === null ? null : TypeOrmCustomerAccountRepository.toDomain(row);
  }

  async findByPhone(phone: string): Promise<CustomerAccount | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(CustomerAccountEntity, {
        phone,
        tenantId,
        status: CustomerStatus.Active,
      }),
    );
    return row === null ? null : TypeOrmCustomerAccountRepository.toDomain(row);
  }

  async findGuests(email: string): Promise<readonly CustomerAccount[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(CustomerAccountEntity, {
        where: { email, tenantId, status: CustomerStatus.Guest },
        order: { id: 'ASC' },
      }),
    );
    return rows.map((row) => TypeOrmCustomerAccountRepository.toDomain(row));
  }

  async insert(account: CustomerAccount): Promise<boolean> {
    try {
      await this.insertOwned(
        CustomerAccountEntity,
        TypeOrmCustomerAccountRepository.toRow(account),
      );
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

  async update(account: CustomerAccount): Promise<void> {
    await this.updateOwned(
      CustomerAccountEntity,
      TypeOrmCustomerAccountRepository.toRow(account),
    );
  }

  async page(
    afterId: string | null,
    limit: number,
  ): Promise<readonly CustomerAccount[]> {
    const rows = await this.read((manager) =>
      this.pageOwned(manager, CustomerAccountEntity, { afterId, limit }),
    );
    return rows.map((row) => TypeOrmCustomerAccountRepository.toDomain(row));
  }

  private static toDomain(row: CustomerAccountEntity): CustomerAccount {
    return CustomerAccount.rehydrate({
      id: row.id,
      tenantId: row.tenantId,
      email: row.email,
      displayName: row.displayName,
      locale: row.locale,
      status: row.status as CustomerStatus,
      passwordHash: row.passwordHash,
      ...(row.emailVerifiedAt === null
        ? {}
        : { emailVerifiedAt: row.emailVerifiedAt }),
      ...(row.phone === null ? {} : { phone: row.phone }),
      ...(row.phoneVerifiedAt === null
        ? {}
        : { phoneVerifiedAt: row.phoneVerifiedAt }),
      ...(row.claimedBy === null ? {} : { claimedBy: row.claimedBy }),
      ...(row.claimedAt === null ? {} : { claimedAt: row.claimedAt }),
      createdAt: row.createdAt ?? new Date(0),
      ...(row.version === undefined ? {} : { version: row.version }),
    });
  }

  private static toRow(account: CustomerAccount): CustomerAccountEntity {
    const state = account.snapshot();
    const row = new CustomerAccountEntity();
    row.id = state.id;
    row.tenantId = state.tenantId;
    row.email = state.email;
    row.displayName = state.displayName;
    row.locale = state.locale;
    row.status = state.status;
    row.passwordHash = state.passwordHash;
    row.emailVerifiedAt = state.emailVerifiedAt ?? null;
    row.phone = state.phone ?? null;
    row.phoneVerifiedAt = state.phoneVerifiedAt ?? null;
    row.claimedBy = state.claimedBy ?? null;
    row.claimedAt = state.claimedAt ?? null;
    row.createdAt = state.createdAt;
    if (state.version !== undefined) {
      row.version = state.version;
    }
    return row;
  }
}
