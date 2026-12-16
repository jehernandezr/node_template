import { Injectable } from '@nestjs/common';
import {
  AdvisoryLock,
  CatalogDataSource,
  EntityQueries,
} from '@platform/persistence';
import type { EntityManager } from 'typeorm';
import { CustomerLoginJoin } from '../domain/customer-login-join.ts';
import type { CustomerLoginMember } from '../domain/customer-login-member.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import {
  CustomerLoginDirectory,
  type CustomerLoginJoinInput,
} from '../ports/customer-login-directory.ts';
import { CustomerLoginAccountEntity } from './entities/customer-login-account.entity.ts';

/**
 * `CustomerLoginDirectory` over `customer_login_accounts` in the catalog. A join or a leave takes a transaction lock
 * on the login id before it counts, so concurrent links to one login cannot pass the cap together; a row lock would
 * miss the rows another link inserts meanwhile. The customer primary key keeps an account in one login at most.
 */
@Injectable()
export class TypeOrmCustomerLoginDirectory extends CustomerLoginDirectory {
  private static readonly LOGIN_LOCK_SPACE = 0x434c;

  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  override async loginOf(customerId: string): Promise<string | null> {
    const row = await this.catalog.read((manager) =>
      manager.findOneBy(CustomerLoginAccountEntity, { customerId }),
    );
    return row?.loginId ?? null;
  }

  override async members(
    loginId: string,
  ): Promise<readonly CustomerLoginMember[]> {
    const rows = await this.catalog.read((manager) =>
      manager.find(CustomerLoginAccountEntity, {
        where: { loginId },
        order: { linkedAt: 'ASC', customerId: 'ASC' },
      }),
    );
    return rows.map((row) => TypeOrmCustomerLoginDirectory.toMember(row));
  }

  override join(input: CustomerLoginJoinInput): Promise<CustomerLoginJoin> {
    return this.catalog.write(async (manager) => {
      const joinerLogin = await this.loginIn(manager, input.joiner.customerId);
      const holderLogin = await this.loginIn(manager, input.holder.customerId);
      if (joinerLogin !== null) {
        return joinerLogin === holderLogin
          ? CustomerLoginJoin.AlreadyMember
          : CustomerLoginJoin.OtherLogin;
      }
      const loginId =
        holderLogin ??
        (await this.place(manager, input.newLoginId, input.holder, input.at));
      await this.lock(manager, loginId);
      const accounts = await manager.countBy(CustomerLoginAccountEntity, {
        loginId,
      });
      if (accounts >= input.maxAccounts) {
        return CustomerLoginJoin.Full;
      }
      const placed = await this.place(manager, loginId, input.joiner, input.at);
      if (placed === loginId) {
        return CustomerLoginJoin.Joined;
      }
      await this.dissolveIfAlone(manager, loginId);
      return CustomerLoginJoin.OtherLogin;
    });
  }

  override leave(loginId: string, customerId: string): Promise<boolean> {
    return this.catalog.write(async (manager) => {
      await this.lock(manager, loginId);
      const result = await manager.delete(CustomerLoginAccountEntity, {
        loginId,
        customerId,
      });
      if ((result.affected ?? 0) === 0) {
        return false;
      }
      await this.dissolveIfAlone(manager, loginId);
      return true;
    });
  }

  private async lock(manager: EntityManager, loginId: string): Promise<void> {
    await EntityQueries.lock(
      manager,
      AdvisoryLock.inSpace(
        TypeOrmCustomerLoginDirectory.LOGIN_LOCK_SPACE,
        loginId,
      ),
      { transaction: true },
    );
  }

  private async loginIn(
    manager: EntityManager,
    customerId: string,
  ): Promise<string | null> {
    const row = await manager.findOneBy(CustomerLoginAccountEntity, {
      customerId,
    });
    return row?.loginId ?? null;
  }

  private async place(
    manager: EntityManager,
    loginId: string,
    account: CustomerRef,
    at: Date,
  ): Promise<string> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(CustomerLoginAccountEntity)
      .values({
        customerId: account.customerId,
        loginId,
        tenantId: account.tenantId,
        linkedAt: at,
      })
      .orIgnore()
      .execute();
    const placed = await this.loginIn(manager, account.customerId);
    return placed ?? loginId;
  }

  private async dissolveIfAlone(
    manager: EntityManager,
    loginId: string,
  ): Promise<void> {
    if ((await manager.countBy(CustomerLoginAccountEntity, { loginId })) <= 1) {
      await manager.delete(CustomerLoginAccountEntity, { loginId });
    }
  }

  private static toMember(
    row: CustomerLoginAccountEntity,
  ): CustomerLoginMember {
    return {
      loginId: row.loginId,
      tenantId: row.tenantId,
      customerId: row.customerId,
      linkedAt: row.linkedAt,
    };
  }
}
