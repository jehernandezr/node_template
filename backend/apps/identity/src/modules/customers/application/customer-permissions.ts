import { Injectable } from '@nestjs/common';
import type { CustomerAccess } from '@contracts/identity';
import { Clock } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { CustomerPermissionCalculator } from '../domain/customer-permission-calculator.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import { CustomerAccessRepository } from '../ports/customer-access.repository.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerAccessViews } from './customer-access-views.ts';

/** The effective permissions of a business's customer, computed from its current groups and grants. */
@Injectable()
export class CustomerPermissions {
  private readonly calculator = new CustomerPermissionCalculator();

  constructor(
    private readonly rules: CustomerAccessRepository,
    private readonly accounts: CustomerAccountRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * The permissions a customer has now; an unknown or inactive customer has none.
   * @param ref Customer and business.
   * @returns The permissions, sorted.
   */
  async of(ref: CustomerRef): Promise<readonly string[]> {
    const account = await this.accounts
      .forTenant(ref.tenantId)
      .find(ref.customerId);
    if (account === null || !account.isActive()) {
      return [];
    }
    return (await this.compute(ref)).permissions;
  }

  /**
   * A customer's permissions with the groups it is in and the current grants behind them, for the business staff.
   * @param tenantId Business.
   * @param customerId Customer.
   * @returns The access; an inactive customer shows its groups and grants but no permissions.
   * @throws IdentityError not found if the business has no such customer.
   */
  async explain(tenantId: string, customerId: string): Promise<CustomerAccess> {
    const account = await this.accounts.forTenant(tenantId).find(customerId);
    if (account === null) {
      throw IdentityError.notFound();
    }
    const access = await this.compute({ tenantId, customerId });
    return {
      ...access,
      permissions: account.isActive() ? access.permissions : [],
    };
  }

  private async compute(ref: CustomerRef): Promise<CustomerAccess> {
    const now = this.clock.now();
    const rules = this.rules.forTenant(ref.tenantId);
    const reach = await rules.reachOf(ref.customerId, now);
    const current = reach.grants.filter((grant) =>
      CustomerPermissionCalculator.isCurrent(grant.expiresAt, now),
    );
    const usesRuleSets = current.some((grant) => grant.ruleSetId !== null);
    const ruleSets = usesRuleSets ? await rules.listRuleSets() : [];
    const catalog = new Set(
      current.length === 0
        ? []
        : (await rules.listPermissions()).map((permission) => permission.key),
    );
    return {
      customerId: ref.customerId,
      permissions: [
        ...this.calculator.calculate(current, ruleSets, catalog, now),
      ],
      groupIds: [...reach.groupIds],
      grants: current.map((grant) => CustomerAccessViews.grant(grant)),
    };
  }
}
