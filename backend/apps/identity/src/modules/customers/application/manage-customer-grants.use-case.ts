import { Injectable } from '@nestjs/common';
import {
  CustomerGrantSubject,
  IdentityErrorCode,
  IdentityLimits,
  type CreateCustomerGrantRequest,
  type CustomerGrant as CustomerGrantView,
  type CustomerGrantList,
  type ListCustomerGrantsRequest,
} from '@contracts/identity';
import { Clock, IdGenerator } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { CustomerGrant } from '../domain/customer-grant.ts';
import { CustomerAccessRepository } from '../ports/customer-access.repository.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerAccessExpiry } from './customer-access-expiry.ts';
import { CustomerAccessViews } from './customer-access-views.ts';

/**
 * Grants of a business: a whole rule set or one catalog permission given to a group or to one customer, until an
 * expiry if it has one. Several grants add up; there is no grant that takes a permission away.
 */
@Injectable()
export class ManageCustomerGrantsUseCase {
  constructor(
    private readonly rules: CustomerAccessRepository,
    private readonly accounts: CustomerAccountRepository,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Reads the grants given to one group or one customer.
   * @param tenantId Business.
   * @param request Group or customer.
   * @returns Its grants, newest first, expired ones included.
   */
  async list(
    tenantId: string,
    request: ListCustomerGrantsRequest,
  ): Promise<CustomerGrantList> {
    const grants = await this.rules
      .forTenant(tenantId)
      .listGrants(request.subject, request.subjectId);
    return { items: grants.map((grant) => CustomerAccessViews.grant(grant)) };
  }

  /**
   * Gives a rule set or one catalog permission to a group or a customer of the business.
   * @param tenantId Business.
   * @param request Subject, the rule set or the permission, and the optional expiry.
   * @returns The grant.
   * @throws IdentityError `IDENTITY.CUSTOMER_ACCESS.GRANT_INVALID`, `IDENTITY.CUSTOMER_ACCESS.EXPIRY_IN_PAST`,
   *   `IDENTITY.CUSTOMER_ACCESS.PERMISSION_UNKNOWN`, `IDENTITY.CUSTOMER_ACCESS.LIMIT_REACHED`, or not found for an
   *   unknown subject or rule set.
   */
  async create(
    tenantId: string,
    request: CreateCustomerGrantRequest,
  ): Promise<CustomerGrantView> {
    if (
      (request.ruleSetId === undefined) ===
      (request.permission === undefined)
    ) {
      throw new IdentityError(IdentityErrorCode.CustomerAccessGrantInvalid);
    }
    const now = this.clock.now();
    const expiresAt = CustomerAccessExpiry.future(request.expiresAt, now);
    await this.assertSubject(tenantId, request.subject, request.subjectId);
    await this.assertContent(tenantId, request);
    const rules = this.rules.forTenant(tenantId);
    const given = await rules.listGrants(request.subject, request.subjectId);
    if (given.length >= IdentityLimits.maxCustomerGrantsPerSubject) {
      throw new IdentityError(IdentityErrorCode.CustomerAccessLimitReached);
    }
    const grant: CustomerGrant = {
      id: this.ids.next().toString(),
      tenantId,
      subject: request.subject,
      subjectId: request.subjectId,
      ruleSetId: request.ruleSetId ?? null,
      permission: request.permission ?? null,
      expiresAt,
      createdAt: now,
    };
    await rules.insertGrant(grant);
    return CustomerAccessViews.grant(grant);
  }

  /**
   * Takes a grant back.
   * @param tenantId Business.
   * @param grantId Grant.
   * @throws IdentityError not found if there is no such grant.
   */
  async revoke(tenantId: string, grantId: string): Promise<void> {
    if (!(await this.rules.forTenant(tenantId).deleteGrant(grantId))) {
      throw IdentityError.notFound();
    }
  }

  private async assertSubject(
    tenantId: string,
    subject: CustomerGrantSubject,
    subjectId: string,
  ): Promise<void> {
    const exists =
      subject === CustomerGrantSubject.Group
        ? (await this.rules.forTenant(tenantId).listGroups()).some(
            (group) => group.id === subjectId,
          )
        : (await this.accounts.forTenant(tenantId).find(subjectId)) !== null;
    if (!exists) {
      throw IdentityError.notFound();
    }
  }

  private async assertContent(
    tenantId: string,
    request: CreateCustomerGrantRequest,
  ): Promise<void> {
    const rules = this.rules.forTenant(tenantId);
    if (request.ruleSetId !== undefined) {
      const sets = await rules.listRuleSets();
      if (!sets.some((set) => set.id === request.ruleSetId)) {
        throw IdentityError.notFound();
      }
      return;
    }
    const catalog = await rules.listPermissions();
    if (!catalog.some((permission) => permission.key === request.permission)) {
      throw new IdentityError(
        IdentityErrorCode.CustomerAccessPermissionUnknown,
      );
    }
  }
}
