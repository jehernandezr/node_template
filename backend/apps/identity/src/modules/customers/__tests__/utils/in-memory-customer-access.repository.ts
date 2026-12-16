import { CustomerGrantSubject } from '@contracts/identity';
import { CustomerPermissionCalculator } from '../../domain/customer-permission-calculator.ts';
import type { CustomerGrant } from '../../domain/customer-grant.ts';
import type { CustomerGroup } from '../../domain/customer-group.ts';
import type { CustomerGroupMember } from '../../domain/customer-group-member.ts';
import type { CustomerPermission } from '../../domain/customer-permission.ts';
import type { CustomerRuleSet } from '../../domain/customer-rule-set.ts';
import {
  CustomerAccessRepository,
  type CustomerReach,
} from '../../ports/customer-access.repository.ts';

/** Rows of every business, shared by the tenant views of the in-memory repository. */
class CustomerAccessRows {
  permissions: CustomerPermission[] = [];
  ruleSets: CustomerRuleSet[] = [];
  groups: CustomerGroup[] = [];
  members: CustomerGroupMember[] = [];
  grants: CustomerGrant[] = [];
}

/**
 * Customer access rules in memory, filtered by the pinned business like the shard with RLS. Deleting a rule set or a
 * group takes its grants and members with it, like the foreign keys.
 */
export class InMemoryCustomerAccessRepository extends CustomerAccessRepository {
  constructor(
    private readonly rows: CustomerAccessRows = new CustomerAccessRows(),
    private readonly tenantId: string | null = null,
  ) {
    super();
  }

  override forTenant(tenantId: string): InMemoryCustomerAccessRepository {
    return new InMemoryCustomerAccessRepository(this.rows, tenantId);
  }

  override async listPermissions(): Promise<readonly CustomerPermission[]> {
    return this.owned(this.rows.permissions).sort((a, b) =>
      a.key.localeCompare(b.key),
    );
  }

  override async savePermission(
    permission: CustomerPermission,
  ): Promise<CustomerPermission> {
    const tenantId = this.pinned();
    const current = this.owned(this.rows.permissions).find(
      (candidate) => candidate.key === permission.key,
    );
    const saved = {
      ...permission,
      tenantId,
      id: current?.id ?? permission.id,
    };
    this.rows.permissions = [
      ...this.rows.permissions.filter((row) => row !== current),
      saved,
    ];
    return saved;
  }

  override async deletePermission(key: string): Promise<boolean> {
    return this.remove('permissions', (row) => row.key === key);
  }

  override async isPermissionUsed(key: string): Promise<boolean> {
    return (
      this.owned(this.rows.grants).some((grant) => grant.permission === key) ||
      this.owned(this.rows.ruleSets).some((set) =>
        set.permissions.includes(key),
      )
    );
  }

  override async listRuleSets(): Promise<readonly CustomerRuleSet[]> {
    return this.owned(this.rows.ruleSets).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }

  override async insertRuleSet(ruleSet: CustomerRuleSet): Promise<boolean> {
    if (this.nameTaken(this.rows.ruleSets, ruleSet)) {
      return false;
    }
    this.rows.ruleSets.push({ ...ruleSet, tenantId: this.pinned() });
    return true;
  }

  override async updateRuleSet(ruleSet: CustomerRuleSet): Promise<boolean> {
    if (this.nameTaken(this.rows.ruleSets, ruleSet)) {
      return false;
    }
    this.rows.ruleSets = this.rows.ruleSets.map((row) =>
      row.id === ruleSet.id ? { ...ruleSet, tenantId: this.pinned() } : row,
    );
    return true;
  }

  override async deleteRuleSet(ruleSetId: string): Promise<boolean> {
    this.rows.grants = this.rows.grants.filter(
      (grant) => grant.ruleSetId !== ruleSetId,
    );
    return this.remove('ruleSets', (row) => row.id === ruleSetId);
  }

  override async listGroups(): Promise<readonly CustomerGroup[]> {
    return this.owned(this.rows.groups).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }

  override async insertGroup(group: CustomerGroup): Promise<boolean> {
    if (this.nameTaken(this.rows.groups, group)) {
      return false;
    }
    this.rows.groups.push({ ...group, tenantId: this.pinned() });
    return true;
  }

  override async updateGroup(group: CustomerGroup): Promise<boolean> {
    if (this.nameTaken(this.rows.groups, group)) {
      return false;
    }
    this.rows.groups = this.rows.groups.map((row) =>
      row.id === group.id ? { ...group, tenantId: this.pinned() } : row,
    );
    return true;
  }

  override async deleteGroup(groupId: string): Promise<boolean> {
    this.rows.members = this.rows.members.filter(
      (member) => member.groupId !== groupId,
    );
    this.rows.grants = this.rows.grants.filter(
      (grant) =>
        grant.subject !== CustomerGrantSubject.Group ||
        grant.subjectId !== groupId,
    );
    return this.remove('groups', (row) => row.id === groupId);
  }

  override async pageMembers(
    groupId: string,
    afterId: string | null,
    limit: number,
  ): Promise<readonly CustomerGroupMember[]> {
    return this.owned(this.rows.members)
      .filter((member) => member.groupId === groupId)
      .filter((member) => afterId === null || member.id < afterId)
      .sort((a, b) => b.id.localeCompare(a.id))
      .slice(0, limit);
  }

  override async saveMember(member: CustomerGroupMember): Promise<void> {
    const current = this.owned(this.rows.members).find(
      (row) =>
        row.groupId === member.groupId && row.customerId === member.customerId,
    );
    this.rows.members = [
      ...this.rows.members.filter((row) => row !== current),
      current === undefined
        ? { ...member, tenantId: this.pinned() }
        : { ...current, expiresAt: member.expiresAt },
    ];
  }

  override async deleteMember(
    groupId: string,
    customerId: string,
  ): Promise<boolean> {
    return this.remove(
      'members',
      (row) => row.groupId === groupId && row.customerId === customerId,
    );
  }

  override async listGrants(
    subject: CustomerGrantSubject,
    subjectId: string,
  ): Promise<readonly CustomerGrant[]> {
    return this.owned(this.rows.grants)
      .filter(
        (grant) => grant.subject === subject && grant.subjectId === subjectId,
      )
      .sort((a, b) => b.id.localeCompare(a.id));
  }

  override async insertGrant(grant: CustomerGrant): Promise<void> {
    this.rows.grants.push({ ...grant, tenantId: this.pinned() });
  }

  override async deleteGrant(grantId: string): Promise<boolean> {
    return this.remove('grants', (row) => row.id === grantId);
  }

  override async reachOf(
    customerId: string,
    now: Date,
  ): Promise<CustomerReach> {
    const groupIds = [
      ...new Set([
        ...this.owned(this.rows.members)
          .filter(
            (member) =>
              member.customerId === customerId &&
              CustomerPermissionCalculator.isCurrent(member.expiresAt, now),
          )
          .map((member) => member.groupId),
        ...this.owned(this.rows.groups)
          .filter((group) => group.everyCustomer)
          .map((group) => group.id),
      ]),
    ].sort();
    const grants = this.owned(this.rows.grants).filter((grant) =>
      grant.subject === CustomerGrantSubject.Customer
        ? grant.subjectId === customerId
        : groupIds.includes(grant.subjectId),
    );
    return { groupIds, grants };
  }

  private pinned(): string {
    if (this.tenantId === null) {
      throw new Error('A tenant repository needs a tenant');
    }
    return this.tenantId;
  }

  private owned<T extends { readonly tenantId: string }>(
    rows: readonly T[],
  ): T[] {
    const tenantId = this.pinned();
    return rows.filter((row) => row.tenantId === tenantId);
  }

  private nameTaken(
    rows: readonly { id: string; tenantId: string; name: string }[],
    entry: { id: string; name: string },
  ): boolean {
    return this.owned(rows).some(
      (row) => row.name === entry.name && row.id !== entry.id,
    );
  }

  private remove<K extends keyof CustomerAccessRows>(
    table: K,
    matches: (row: CustomerAccessRows[K][number]) => boolean,
  ): boolean {
    const tenantId = this.pinned();
    const before = this.rows[table].length;
    this.rows[table] = this.rows[table].filter(
      (row) => row.tenantId !== tenantId || !matches(row as never),
    ) as CustomerAccessRows[K];
    return this.rows[table].length < before;
  }
}
