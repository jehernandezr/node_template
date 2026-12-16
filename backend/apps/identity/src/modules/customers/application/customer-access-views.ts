import type {
  CustomerGrant as CustomerGrantView,
  CustomerGroup as CustomerGroupView,
  CustomerGroupMember as CustomerGroupMemberView,
  CustomerRuleSet as CustomerRuleSetView,
} from '@contracts/identity';
import type { CustomerGrant } from '../domain/customer-grant.ts';
import type { CustomerGroup } from '../domain/customer-group.ts';
import type { CustomerGroupMember } from '../domain/customer-group-member.ts';
import type { CustomerRuleSet } from '../domain/customer-rule-set.ts';

/** How the customer access rules of a business read in the contract. */
export class CustomerAccessViews {
  /**
   * A rule set as the contract shows it.
   * @param ruleSet Rule set of the business.
   * @returns Its contract view.
   */
  static ruleSet(ruleSet: CustomerRuleSet): CustomerRuleSetView {
    return {
      id: ruleSet.id,
      name: ruleSet.name,
      permissions: [...ruleSet.permissions],
    };
  }

  /**
   * A customer group as the contract shows it.
   * @param group Customer group of the business.
   * @returns Its contract view.
   */
  static group(group: CustomerGroup): CustomerGroupView {
    return {
      id: group.id,
      name: group.name,
      everyCustomer: group.everyCustomer,
    };
  }

  /**
   * A group member as the contract shows it.
   * @param member Member of a customer group.
   * @returns Its contract view.
   */
  static member(member: CustomerGroupMember): CustomerGroupMemberView {
    return {
      customerId: member.customerId,
      addedAt: member.addedAt.toISOString(),
      ...(member.expiresAt === null
        ? {}
        : { expiresAt: member.expiresAt.toISOString() }),
    };
  }

  /**
   * A grant as the contract shows it.
   * @param grant Grant to a group or a customer.
   * @returns Its contract view.
   */
  static grant(grant: CustomerGrant): CustomerGrantView {
    return {
      id: grant.id,
      subject: grant.subject,
      subjectId: grant.subjectId,
      ...(grant.ruleSetId === null ? {} : { ruleSetId: grant.ruleSetId }),
      ...(grant.permission === null ? {} : { permission: grant.permission }),
      ...(grant.expiresAt === null
        ? {}
        : { expiresAt: grant.expiresAt.toISOString() }),
      createdAt: grant.createdAt.toISOString(),
    };
  }
}
