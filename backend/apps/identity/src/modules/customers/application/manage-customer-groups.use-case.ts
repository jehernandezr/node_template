import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  IdentityLimits,
  type AddCustomerGroupMemberRequest,
  type CreateCustomerGroupRequest,
  type CustomerGroup as CustomerGroupView,
  type CustomerGroupList,
  type CustomerGroupMemberPage,
  type ListCustomerGroupMembersRequest,
  type UpdateCustomerGroupRequest,
} from '@contracts/identity';
import { Pagination } from '@contracts/platform';
import { IdCursor } from '@platform/criteria';
import { Clock, IdGenerator } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { CustomerGroup } from '../domain/customer-group.ts';
import { CustomerAccessRepository } from '../ports/customer-access.repository.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerAccessExpiry } from './customer-access-expiry.ts';
import { CustomerAccessViews } from './customer-access-views.ts';

/** The customer groups of a business and the customers added to them, each until an expiry if it has one. */
@Injectable()
export class ManageCustomerGroupsUseCase {
  constructor(
    private readonly rules: CustomerAccessRepository,
    private readonly accounts: CustomerAccountRepository,
    private readonly cursors: IdCursor,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Reads the customer groups of a business.
   * @param tenantId Business.
   * @returns Its customer groups, by name.
   */
  async list(tenantId: string): Promise<CustomerGroupList> {
    const groups = await this.rules.forTenant(tenantId).listGroups();
    return { items: groups.map((group) => CustomerAccessViews.group(group)) };
  }

  /**
   * Creates a customer group.
   * @param tenantId Business.
   * @param request Name and whether it holds every customer.
   * @returns The group.
   * @throws IdentityError `IDENTITY.ACCESS.NAME_TAKEN` or `IDENTITY.CUSTOMER_ACCESS.LIMIT_REACHED`.
   */
  async create(
    tenantId: string,
    request: CreateCustomerGroupRequest,
  ): Promise<CustomerGroupView> {
    const rules = this.rules.forTenant(tenantId);
    if ((await rules.listGroups()).length >= IdentityLimits.maxCustomerGroups) {
      throw new IdentityError(IdentityErrorCode.CustomerAccessLimitReached);
    }
    const group: CustomerGroup = {
      id: this.ids.next().toString(),
      tenantId,
      name: request.name,
      everyCustomer: request.everyCustomer,
    };
    if (!(await rules.insertGroup(group))) {
      throw new IdentityError(IdentityErrorCode.AccessNameTaken);
    }
    return CustomerAccessViews.group(group);
  }

  /**
   * Replaces the name of a group and whether it holds every customer.
   * @param tenantId Business.
   * @param request Group, name and whether it holds every customer.
   * @returns The group.
   * @throws IdentityError `IDENTITY.ACCESS.NAME_TAKEN`, or not found if there is no such group.
   */
  async update(
    tenantId: string,
    request: UpdateCustomerGroupRequest,
  ): Promise<CustomerGroupView> {
    const rules = this.rules.forTenant(tenantId);
    const next: CustomerGroup = {
      ...(await this.groupOf(tenantId, request.groupId)),
      name: request.name,
      everyCustomer: request.everyCustomer,
    };
    if (!(await rules.updateGroup(next))) {
      throw new IdentityError(IdentityErrorCode.AccessNameTaken);
    }
    return CustomerAccessViews.group(next);
  }

  /**
   * Deletes a group with its members and grants.
   * @param tenantId Business.
   * @param groupId Group.
   * @throws IdentityError not found if there is no such group.
   */
  async delete(tenantId: string, groupId: string): Promise<void> {
    if (!(await this.rules.forTenant(tenantId).deleteGroup(groupId))) {
      throw IdentityError.notFound();
    }
  }

  /**
   * A page of the customers added to a group, newest first.
   * @param tenantId Business.
   * @param request Group, page size and cursor.
   * @returns The page.
   * @throws IdentityError not found if there is no such group.
   * @throws CriteriaError `InvalidValue` for a malformed or tampered cursor.
   */
  async members(
    tenantId: string,
    request: ListCustomerGroupMembersRequest,
  ): Promise<CustomerGroupMemberPage> {
    await this.groupOf(tenantId, request.groupId);
    const limit = request.limit ?? Pagination.defaultLimit;
    const read = await this.rules
      .forTenant(tenantId)
      .pageMembers(
        request.groupId,
        this.cursors.idOf(request.after),
        limit + 1,
      );
    const items = read.slice(0, limit);
    const last = items.at(-1);
    return {
      items: items.map((member) => CustomerAccessViews.member(member)),
      nextCursor:
        read.length > limit && last !== undefined
          ? this.cursors.after(last.id)
          : null,
    };
  }

  /**
   * Adds a customer of the business to a group, or replaces the expiry of a member.
   * @param tenantId Business.
   * @param request Group, customer and optional expiry.
   * @throws IdentityError `IDENTITY.CUSTOMER_ACCESS.EXPIRY_IN_PAST`, or not found for an unknown group or customer.
   */
  async addMember(
    tenantId: string,
    request: AddCustomerGroupMemberRequest,
  ): Promise<void> {
    const expiresAt = CustomerAccessExpiry.future(
      request.expiresAt,
      this.clock.now(),
    );
    await this.groupOf(tenantId, request.groupId);
    if (
      (await this.accounts.forTenant(tenantId).find(request.customerId)) ===
      null
    ) {
      throw IdentityError.notFound();
    }
    await this.rules.forTenant(tenantId).saveMember({
      id: this.ids.next().toString(),
      tenantId,
      groupId: request.groupId,
      customerId: request.customerId,
      addedAt: this.clock.now(),
      expiresAt,
    });
  }

  /**
   * Takes a customer out of a group.
   * @param tenantId Business.
   * @param groupId Group.
   * @param customerId Customer.
   * @throws IdentityError not found if the customer was not in the group.
   */
  async removeMember(
    tenantId: string,
    groupId: string,
    customerId: string,
  ): Promise<void> {
    if (
      !(await this.rules.forTenant(tenantId).deleteMember(groupId, customerId))
    ) {
      throw IdentityError.notFound();
    }
  }

  private async groupOf(
    tenantId: string,
    groupId: string,
  ): Promise<CustomerGroup> {
    const group = (await this.rules.forTenant(tenantId).listGroups()).find(
      (candidate) => candidate.id === groupId,
    );
    if (group === undefined) {
      throw IdentityError.notFound();
    }
    return group;
  }
}
