import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  IdentityLimits,
  type CreateCustomerRuleSetRequest,
  type CustomerPermissionDefinition,
  type CustomerPermissionList,
  type CustomerRuleSet as CustomerRuleSetView,
  type CustomerRuleSetList,
  type DefineCustomerPermissionRequest,
  type UpdateCustomerRuleSetRequest,
} from '@contracts/identity';
import { IdGenerator } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { CustomerRuleSet } from '../domain/customer-rule-set.ts';
import { CustomerAccessRepository } from '../ports/customer-access.repository.ts';
import { CustomerAccessViews } from './customer-access-views.ts';

/**
 * The permission catalog a business defines for its customers and the rule sets it builds from it. A rule set names
 * only catalog permissions, and a permission still in a rule set or a grant is not removed.
 */
@Injectable()
export class ManageCustomerCatalogUseCase {
  constructor(
    private readonly rules: CustomerAccessRepository,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Reads the catalog of customer permissions of a business.
   * @param tenantId Business.
   * @returns Its catalog, by key.
   */
  async listPermissions(tenantId: string): Promise<CustomerPermissionList> {
    const permissions = await this.rules.forTenant(tenantId).listPermissions();
    return {
      items: permissions.map(({ key, description }) => ({ key, description })),
    };
  }

  /**
   * Adds a permission to the catalog, or changes the description of one it has.
   * @param tenantId Business.
   * @param request Key and description.
   * @returns The permission.
   * @throws IdentityError `IDENTITY.CUSTOMER_ACCESS.LIMIT_REACHED` for a new key in a full catalog.
   */
  async definePermission(
    tenantId: string,
    request: DefineCustomerPermissionRequest,
  ): Promise<CustomerPermissionDefinition> {
    const rules = this.rules.forTenant(tenantId);
    const catalog = await rules.listPermissions();
    if (
      !catalog.some((permission) => permission.key === request.key) &&
      catalog.length >= IdentityLimits.maxCustomerPermissions
    ) {
      throw new IdentityError(IdentityErrorCode.CustomerAccessLimitReached);
    }
    const saved = await rules.savePermission({
      id: this.ids.next().toString(),
      tenantId,
      key: request.key,
      description: request.description,
    });
    return { key: saved.key, description: saved.description };
  }

  /**
   * Removes a permission no rule set or grant uses.
   * @param tenantId Business.
   * @param key Key of the permission.
   * @throws IdentityError `IDENTITY.CUSTOMER_ACCESS.PERMISSION_IN_USE`, or not found if the catalog lacks it.
   */
  async deletePermission(tenantId: string, key: string): Promise<void> {
    const rules = this.rules.forTenant(tenantId);
    if (await rules.isPermissionUsed(key)) {
      throw new IdentityError(IdentityErrorCode.CustomerAccessPermissionInUse);
    }
    if (!(await rules.deletePermission(key))) {
      throw IdentityError.notFound();
    }
  }

  /**
   * Reads the rule sets of a business.
   * @param tenantId Business.
   * @returns Its rule sets, by name.
   */
  async listRuleSets(tenantId: string): Promise<CustomerRuleSetList> {
    const sets = await this.rules.forTenant(tenantId).listRuleSets();
    return { items: sets.map((set) => CustomerAccessViews.ruleSet(set)) };
  }

  /**
   * Creates a rule set from catalog permissions.
   * @param tenantId Business.
   * @param request Name and permissions.
   * @returns The rule set.
   * @throws IdentityError `IDENTITY.ACCESS.NAME_TAKEN`, `IDENTITY.CUSTOMER_ACCESS.PERMISSION_UNKNOWN` or
   *   `IDENTITY.CUSTOMER_ACCESS.LIMIT_REACHED`.
   */
  async createRuleSet(
    tenantId: string,
    request: CreateCustomerRuleSetRequest,
  ): Promise<CustomerRuleSetView> {
    const rules = this.rules.forTenant(tenantId);
    const sets = await rules.listRuleSets();
    if (sets.length >= IdentityLimits.maxCustomerRuleSets) {
      throw new IdentityError(IdentityErrorCode.CustomerAccessLimitReached);
    }
    const ruleSet: CustomerRuleSet = {
      id: this.ids.next().toString(),
      tenantId,
      name: request.name,
      permissions: await this.catalogPermissions(tenantId, request.permissions),
    };
    if (!(await rules.insertRuleSet(ruleSet))) {
      throw new IdentityError(IdentityErrorCode.AccessNameTaken);
    }
    return CustomerAccessViews.ruleSet(ruleSet);
  }

  /**
   * Replaces the name and permissions of a rule set; its grants give the new permissions from then on.
   * @param tenantId Business.
   * @param request Rule set, name and permissions.
   * @returns The rule set.
   * @throws IdentityError `IDENTITY.ACCESS.NAME_TAKEN`, `IDENTITY.CUSTOMER_ACCESS.PERMISSION_UNKNOWN` or not found.
   */
  async updateRuleSet(
    tenantId: string,
    request: UpdateCustomerRuleSetRequest,
  ): Promise<CustomerRuleSetView> {
    const rules = this.rules.forTenant(tenantId);
    const current = (await rules.listRuleSets()).find(
      (set) => set.id === request.ruleSetId,
    );
    if (current === undefined) {
      throw IdentityError.notFound();
    }
    const next: CustomerRuleSet = {
      ...current,
      name: request.name,
      permissions: await this.catalogPermissions(tenantId, request.permissions),
    };
    if (!(await rules.updateRuleSet(next))) {
      throw new IdentityError(IdentityErrorCode.AccessNameTaken);
    }
    return CustomerAccessViews.ruleSet(next);
  }

  /**
   * Deletes a rule set and takes back its grants.
   * @param tenantId Business.
   * @param ruleSetId Rule set.
   * @throws IdentityError not found if there is no such rule set.
   */
  async deleteRuleSet(tenantId: string, ruleSetId: string): Promise<void> {
    if (!(await this.rules.forTenant(tenantId).deleteRuleSet(ruleSetId))) {
      throw IdentityError.notFound();
    }
  }

  private async catalogPermissions(
    tenantId: string,
    permissions: readonly string[],
  ): Promise<readonly string[]> {
    const catalog = new Set(
      (await this.rules.forTenant(tenantId).listPermissions()).map(
        (permission) => permission.key,
      ),
    );
    if (permissions.some((key) => !catalog.has(key))) {
      throw new IdentityError(
        IdentityErrorCode.CustomerAccessPermissionUnknown,
      );
    }
    return [...new Set(permissions)].sort();
  }
}
