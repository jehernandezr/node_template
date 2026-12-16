import type { CustomerGrant } from './customer-grant.ts';
import type { CustomerRuleSet } from './customer-rule-set.ts';

/**
 * Effective permissions of a customer: the union of the current grants that reach it, each one a whole rule set or a
 * single permission, kept to the keys the catalog still defines.
 */
export class CustomerPermissionCalculator {
  /**
   * Whether an entry with this expiry still counts.
   * @param expiresAt Expiry of a grant or a membership; `null` never expires.
   * @param now Instant of the check.
   * @returns `true` before the expiry.
   */
  static isCurrent(expiresAt: Date | null, now: Date): boolean {
    return expiresAt === null || expiresAt.getTime() > now.getTime();
  }

  /**
   * Computes the permissions the grants give.
   * @param grants Grants that reach the customer, directly or through its groups.
   * @param ruleSets Rule sets of the business.
   * @param catalog Keys the business catalog defines.
   * @param now Instant of the check.
   * @returns The permissions, sorted and without repeats.
   */
  calculate(
    grants: readonly CustomerGrant[],
    ruleSets: readonly CustomerRuleSet[],
    catalog: ReadonlySet<string>,
    now: Date,
  ): readonly string[] {
    const sets = new Map(ruleSets.map((set) => [set.id, set.permissions]));
    const permissions = grants
      .filter((grant) =>
        CustomerPermissionCalculator.isCurrent(grant.expiresAt, now),
      )
      .flatMap((grant) =>
        grant.ruleSetId === null
          ? [grant.permission ?? '']
          : [...(sets.get(grant.ruleSetId) ?? [])],
      )
      .filter((key) => catalog.has(key));
    return [...new Set(permissions)].sort();
  }
}
