import { Injectable } from '@nestjs/common';
import { CustomerGrantSubject } from '@contracts/identity';
import {
  EntityQueries,
  PostgresFailureClassifier,
  PostgresSqlState,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import { In, IsNull, MoreThan, type EntityTarget } from 'typeorm';
import type { CustomerGrant } from '../domain/customer-grant.ts';
import type { CustomerGroup } from '../domain/customer-group.ts';
import type { CustomerGroupMember } from '../domain/customer-group-member.ts';
import type { CustomerPermission } from '../domain/customer-permission.ts';
import type { CustomerRuleSet } from '../domain/customer-rule-set.ts';
import {
  CustomerAccessRepository,
  type CustomerReach,
} from '../ports/customer-access.repository.ts';
import { CustomerGrantEntity } from './entities/customer-grant.entity.ts';
import { CustomerGroupMemberEntity } from './entities/customer-group-member.entity.ts';
import { CustomerGroupEntity } from './entities/customer-group.entity.ts';
import { CustomerPermissionEntity } from './entities/customer-permission.entity.ts';
import { CustomerRuleSetEntity } from './entities/customer-rule-set.entity.ts';

/** `CustomerAccessRepository` over the customer access tables of the business's shard. */
@Injectable()
export class TypeOrmCustomerAccessRepository
  extends TenantIsolatedRepository
  implements CustomerAccessRepository
{
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async listPermissions(): Promise<readonly CustomerPermission[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(CustomerPermissionEntity, {
        where: { tenantId },
        order: { key: 'ASC' },
      }),
    );
    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      key: row.key,
      description: row.description,
    }));
  }

  async savePermission(
    permission: CustomerPermission,
  ): Promise<CustomerPermission> {
    const tenantId = this.tenantId();
    const actor = this.actorId();
    const rows = await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        CustomerPermissionEntity,
        {
          id: permission.id,
          version: 1,
          tenantId,
          createdBy: actor,
          updatedBy: actor,
          key: permission.key,
          description: permission.description,
        },
        {
          conflict: ['tenantId', 'key'],
          overwrite: ['description', 'updatedBy'],
          returning: ['id'],
        },
      ),
    );
    return {
      ...permission,
      tenantId,
      id: String(rows[0]?.['id'] ?? permission.id),
    };
  }

  async deletePermission(key: string): Promise<boolean> {
    return this.deleteWhere(CustomerPermissionEntity, { key });
  }

  async isPermissionUsed(key: string): Promise<boolean> {
    const tenantId = this.tenantId();
    return this.readPrimary(async (manager) => {
      const granted = await manager.exists(CustomerGrantEntity, {
        where: { tenantId, permission: key },
      });
      if (granted) {
        return true;
      }
      const sets = await manager.find(CustomerRuleSetEntity, {
        where: { tenantId },
      });
      return sets.some((set) => set.permissions.includes(key));
    });
  }

  async listRuleSets(): Promise<readonly CustomerRuleSet[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(CustomerRuleSetEntity, {
        where: { tenantId },
        order: { name: 'ASC' },
      }),
    );
    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      name: row.name,
      permissions: row.permissions,
      ...(row.version === undefined ? {} : { version: row.version }),
    }));
  }

  async insertRuleSet(ruleSet: CustomerRuleSet): Promise<boolean> {
    return this.unlessNameTaken(() =>
      this.insertOwned(
        CustomerRuleSetEntity,
        TypeOrmCustomerAccessRepository.ruleSetRow(ruleSet),
      ),
    );
  }

  async updateRuleSet(ruleSet: CustomerRuleSet): Promise<boolean> {
    return this.unlessNameTaken(() =>
      this.updateOwned(
        CustomerRuleSetEntity,
        TypeOrmCustomerAccessRepository.ruleSetRow(ruleSet),
      ),
    );
  }

  async deleteRuleSet(ruleSetId: string): Promise<boolean> {
    return this.deleteWhere(CustomerRuleSetEntity, { id: ruleSetId });
  }

  async listGroups(): Promise<readonly CustomerGroup[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(CustomerGroupEntity, {
        where: { tenantId },
        order: { name: 'ASC' },
      }),
    );
    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      name: row.name,
      everyCustomer: row.everyCustomer,
      ...(row.version === undefined ? {} : { version: row.version }),
    }));
  }

  async insertGroup(group: CustomerGroup): Promise<boolean> {
    return this.unlessNameTaken(() =>
      this.insertOwned(
        CustomerGroupEntity,
        TypeOrmCustomerAccessRepository.groupRow(group),
      ),
    );
  }

  async updateGroup(group: CustomerGroup): Promise<boolean> {
    return this.unlessNameTaken(() =>
      this.updateOwned(
        CustomerGroupEntity,
        TypeOrmCustomerAccessRepository.groupRow(group),
      ),
    );
  }

  async deleteGroup(groupId: string): Promise<boolean> {
    return this.deleteWhere(CustomerGroupEntity, { id: groupId });
  }

  async pageMembers(
    groupId: string,
    afterId: string | null,
    limit: number,
  ): Promise<readonly CustomerGroupMember[]> {
    const rows = await this.read((manager) =>
      this.pageOwned(
        manager,
        CustomerGroupMemberEntity,
        { afterId, limit },
        { groupId },
      ),
    );
    return rows.map((row) => TypeOrmCustomerAccessRepository.memberOf(row));
  }

  async saveMember(member: CustomerGroupMember): Promise<void> {
    const tenantId = this.tenantId();
    const actor = this.actorId();
    await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        CustomerGroupMemberEntity,
        {
          id: member.id,
          version: 1,
          tenantId,
          createdBy: actor,
          updatedBy: actor,
          groupId: member.groupId,
          customerId: member.customerId,
          expiresAt: member.expiresAt,
        },
        {
          conflict: ['groupId', 'customerId'],
          overwrite: ['expiresAt', 'updatedBy'],
        },
      ),
    );
  }

  async deleteMember(groupId: string, customerId: string): Promise<boolean> {
    return this.deleteWhere(CustomerGroupMemberEntity, {
      groupId,
      customerId,
    });
  }

  async listGrants(
    subject: CustomerGrantSubject,
    subjectId: string,
  ): Promise<readonly CustomerGrant[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(CustomerGrantEntity, {
        where:
          subject === CustomerGrantSubject.Group
            ? { tenantId, groupId: subjectId }
            : { tenantId, customerId: subjectId },
        order: { id: 'DESC' },
      }),
    );
    return rows.map((row) => TypeOrmCustomerAccessRepository.grantOf(row));
  }

  async insertGrant(grant: CustomerGrant): Promise<void> {
    const row = new CustomerGrantEntity();
    row.id = grant.id;
    row.groupId =
      grant.subject === CustomerGrantSubject.Group ? grant.subjectId : null;
    row.customerId =
      grant.subject === CustomerGrantSubject.Customer ? grant.subjectId : null;
    row.ruleSetId = grant.ruleSetId;
    row.permission = grant.permission;
    row.expiresAt = grant.expiresAt;
    row.createdAt = grant.createdAt;
    await this.insertOwned(CustomerGrantEntity, row);
  }

  async deleteGrant(grantId: string): Promise<boolean> {
    return this.deleteWhere(CustomerGrantEntity, { id: grantId });
  }

  async reachOf(customerId: string, now: Date): Promise<CustomerReach> {
    const tenantId = this.tenantId();
    return this.readPrimary(async (manager) => {
      const memberships = await manager.find(CustomerGroupMemberEntity, {
        where: [
          { tenantId, customerId, expiresAt: IsNull() },
          { tenantId, customerId, expiresAt: MoreThan(now) },
        ],
      });
      const everyone = await manager.find(CustomerGroupEntity, {
        where: { tenantId, everyCustomer: true },
      });
      const groupIds = [
        ...new Set([
          ...memberships.map((member) => member.groupId),
          ...everyone.map((group) => group.id),
        ]),
      ].sort();
      const grants = await manager.find(CustomerGrantEntity, {
        where: [
          { tenantId, customerId },
          ...(groupIds.length === 0
            ? []
            : [{ tenantId, groupId: In(groupIds) }]),
        ],
        order: { id: 'DESC' },
      });
      return {
        groupIds,
        grants: grants.map((row) =>
          TypeOrmCustomerAccessRepository.grantOf(row),
        ),
      };
    });
  }

  private actorId(): string | null {
    return this.kit.context.current().actorId ?? null;
  }

  private async deleteWhere<T extends { tenantId: string }>(
    target: EntityTarget<T>,
    where: Partial<T>,
  ): Promise<boolean> {
    const tenantId = this.tenantId();
    const result = await this.write((manager) =>
      manager.delete(target, { ...where, tenantId } as never),
    );
    return (result.affected ?? 0) > 0;
  }

  private async unlessNameTaken(write: () => Promise<void>): Promise<boolean> {
    try {
      await write();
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

  private static ruleSetRow(ruleSet: CustomerRuleSet): CustomerRuleSetEntity {
    const row = new CustomerRuleSetEntity();
    row.id = ruleSet.id;
    row.name = ruleSet.name;
    row.permissions = [...ruleSet.permissions];
    if (ruleSet.version !== undefined) {
      row.version = ruleSet.version;
    }
    return row;
  }

  private static groupRow(group: CustomerGroup): CustomerGroupEntity {
    const row = new CustomerGroupEntity();
    row.id = group.id;
    row.name = group.name;
    row.everyCustomer = group.everyCustomer;
    if (group.version !== undefined) {
      row.version = group.version;
    }
    return row;
  }

  private static memberOf(row: CustomerGroupMemberEntity): CustomerGroupMember {
    return {
      id: row.id,
      tenantId: row.tenantId,
      groupId: row.groupId,
      customerId: row.customerId,
      addedAt: row.createdAt ?? new Date(0),
      expiresAt: row.expiresAt,
    };
  }

  private static grantOf(row: CustomerGrantEntity): CustomerGrant {
    return {
      id: row.id,
      tenantId: row.tenantId,
      subject:
        row.groupId === null
          ? CustomerGrantSubject.Customer
          : CustomerGrantSubject.Group,
      subjectId: row.groupId ?? row.customerId ?? '',
      ruleSetId: row.ruleSetId,
      permission: row.permission,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt ?? new Date(0),
    };
  }
}
