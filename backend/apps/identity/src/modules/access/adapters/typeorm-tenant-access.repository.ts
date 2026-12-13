import { Injectable } from '@nestjs/common';
import type { Permission, TenantRole } from '@contracts/identity';
import {
  EntityQueries,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import { IsNull, MoreThan, Not } from 'typeorm';
import { TenantAccessRepository } from '../ports/tenant-access.repository.ts';
import type { Group } from '../domain/group.ts';
import type { Membership } from '../domain/membership.ts';
import type { Role } from '../domain/role.ts';
import { GroupEntity } from './entities/group.entity.ts';
import { RoleEntity } from './entities/role.entity.ts';
import { TenantAccessVersionEntity } from './entities/tenant-access-version.entity.ts';
import { TenantMemberEntity } from './entities/tenant-member.entity.ts';

/**
 * `TenantAccessRepository` over the access tables of the tenant shard. A removed member stays as a
 * soft-deleted row that keeps its last permission version: TypeORM reads hide it.
 */
@Injectable()
export class TypeOrmTenantAccessRepository
  extends TenantIsolatedRepository
  implements TenantAccessRepository
{
  private static readonly TENANT_ENTITIES = [
    TenantMemberEntity,
    GroupEntity,
    RoleEntity,
    TenantAccessVersionEntity,
  ];

  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /** {@inheritDoc TenantAccessRepository.findMembership} */
  async findMembership(userId: string): Promise<Membership | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(TenantMemberEntity, { tenantId, userId }),
    );
    return row === null ? null : this.membershipOf(row);
  }

  /** {@inheritDoc TenantAccessRepository.listMemberships} */
  async listMemberships(): Promise<readonly Membership[]> {
    const tenantId = this.tenantId();
    const rows = await this.read((manager) =>
      manager.find(TenantMemberEntity, {
        where: { tenantId },
        order: { joinedAt: 'ASC' },
      }),
    );
    return rows.map((row) => this.membershipOf(row));
  }

  /** {@inheritDoc TenantAccessRepository.listMembershipsAfter} */
  async listMembershipsAfter(
    after: string | undefined,
    limit: number,
  ): Promise<readonly Membership[]> {
    const tenantId = this.tenantId();
    const rows = await this.read((manager) =>
      manager.find(TenantMemberEntity, {
        where:
          after === undefined
            ? { tenantId }
            : { tenantId, userId: MoreThan(after) },
        order: { userId: 'ASC' },
        take: limit,
      }),
    );
    return rows.map((row) => this.membershipOf(row));
  }

  /** {@inheritDoc TenantAccessRepository.insertMembership} */
  async insertMembership(membership: Membership): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.delete(TenantMemberEntity, {
        tenantId,
        userId: membership.userId,
        deletedAt: Not(IsNull()),
      }),
    );
    await this.insertOwned(TenantMemberEntity, this.memberRow(membership));
  }

  /** {@inheritDoc TenantAccessRepository.updateMembership} */
  async updateMembership(membership: Membership): Promise<void> {
    await this.updateOwned(TenantMemberEntity, this.memberRow(membership));
  }

  /** {@inheritDoc TenantAccessRepository.removeMembership} */
  async removeMembership(userId: string, finalVersion: number): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.update(
        TenantMemberEntity,
        { tenantId, userId, deletedAt: IsNull() },
        { permissionVersion: finalVersion, deletedAt: new Date() },
      ),
    );
  }

  /** {@inheritDoc TenantAccessRepository.removedVersion} */
  async removedVersion(userId: string): Promise<number | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOne(TenantMemberEntity, {
        where: { tenantId, userId, deletedAt: Not(IsNull()) },
        withDeleted: true,
      }),
    );
    return row?.permissionVersion ?? null;
  }

  /** {@inheritDoc TenantAccessRepository.purgeMembership} */
  async purgeMembership(userId: string): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.delete(TenantMemberEntity, { tenantId, userId }),
    );
  }

  /** {@inheritDoc TenantAccessRepository.purgeTenant} */
  async purgeTenant(): Promise<void> {
    const tenantId = this.tenantId();
    await this.write(async (manager) => {
      for (const entity of TypeOrmTenantAccessRepository.TENANT_ENTITIES) {
        await manager.delete(entity, { tenantId });
      }
    });
  }

  /** {@inheritDoc TenantAccessRepository.listGroups} */
  async listGroups(): Promise<readonly Group[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(GroupEntity, {
        where: { tenantId },
        order: { name: 'ASC' },
      }),
    );
    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      name: row.name,
      systemRole: row.systemRole as TenantRole | null,
      roleIds: row.roleIds,
      ...(row.version === undefined ? {} : { version: row.version }),
    }));
  }

  /** {@inheritDoc TenantAccessRepository.insertGroup} */
  async insertGroup(group: Group): Promise<void> {
    await this.insertOwned(GroupEntity, this.groupRow(group));
  }

  /** {@inheritDoc TenantAccessRepository.updateGroup} */
  async updateGroup(group: Group): Promise<void> {
    await this.updateOwned(GroupEntity, this.groupRow(group));
  }

  /** {@inheritDoc TenantAccessRepository.deleteGroup} */
  async deleteGroup(groupId: string): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.delete(GroupEntity, { tenantId, id: groupId }),
    );
  }

  /** {@inheritDoc TenantAccessRepository.listRoles} */
  async listRoles(): Promise<readonly Role[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(RoleEntity, { where: { tenantId }, order: { name: 'ASC' } }),
    );
    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      name: row.name,
      systemRole: row.systemRole as TenantRole | null,
      permissions: row.permissions as Permission[],
      ...(row.version === undefined ? {} : { version: row.version }),
    }));
  }

  /** {@inheritDoc TenantAccessRepository.insertRole} */
  async insertRole(role: Role): Promise<void> {
    await this.insertOwned(RoleEntity, this.roleRow(role));
  }

  /** {@inheritDoc TenantAccessRepository.updateRole} */
  async updateRole(role: Role): Promise<void> {
    await this.updateOwned(RoleEntity, this.roleRow(role));
  }

  /** {@inheritDoc TenantAccessRepository.deleteRole} */
  async deleteRole(roleId: string): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.delete(RoleEntity, { tenantId, id: roleId }),
    );
  }

  /**
   * The lock is the tenant row in `tenant_access_versions`: it is created at zero if missing (the version
   * starts counting at the first change) and locked until the transaction ends.
   */
  async lockForChanges(): Promise<void> {
    const tenantId = this.tenantId();
    await this.write(async (manager) => {
      await EntityQueries.insertIfAbsent(manager, TenantAccessVersionEntity, {
        id: tenantId,
        tenantId,
        permissionVersion: 0,
      });
      await manager.findOne(TenantAccessVersionEntity, {
        where: { id: tenantId },
        lock: { mode: 'pessimistic_write' },
      });
    });
  }

  /** {@inheritDoc TenantAccessRepository.tenantVersion} */
  async tenantVersion(): Promise<number> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(TenantAccessVersionEntity, { id: tenantId, tenantId }),
    );
    return row?.permissionVersion ?? 0;
  }

  /** A single atomic upsert: two concurrent changes never end on the same version. */
  async bumpTenantVersion(): Promise<number> {
    const tenantId = this.tenantId();
    const rows = await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        TenantAccessVersionEntity,
        { id: tenantId, tenantId, permissionVersion: 1 },
        {
          conflict: ['id'],
          increment: { permissionVersion: 1 },
          returning: ['permissionVersion'],
        },
      ),
    );
    return Number(rows[0]?.['permissionVersion'] ?? 0);
  }

  private membershipOf(row: TenantMemberEntity): Membership {
    return {
      id: row.id,
      tenantId: row.tenantId,
      userId: row.userId,
      homeTenantId: row.homeTenantId,
      groupIds: row.groupIds,
      permissionVersion: row.permissionVersion,
      joinedAt: row.joinedAt,
      leavingSince: row.leavingSince,
      ...(row.version === undefined ? {} : { version: row.version }),
    };
  }

  private memberRow(membership: Membership): TenantMemberEntity {
    const row = new TenantMemberEntity();
    row.id = membership.id;
    row.userId = membership.userId;
    row.homeTenantId = membership.homeTenantId;
    row.groupIds = [...membership.groupIds];
    row.permissionVersion = membership.permissionVersion;
    row.joinedAt = membership.joinedAt;
    row.leavingSince = membership.leavingSince;
    if (membership.version !== undefined) {
      row.version = membership.version;
    }
    return row;
  }

  private groupRow(group: Group): GroupEntity {
    const row = new GroupEntity();
    row.id = group.id;
    row.name = group.name;
    row.systemRole = group.systemRole;
    row.roleIds = [...group.roleIds];
    if (group.version !== undefined) {
      row.version = group.version;
    }
    return row;
  }

  private roleRow(role: Role): RoleEntity {
    const row = new RoleEntity();
    row.id = role.id;
    row.name = role.name;
    row.systemRole = role.systemRole;
    row.permissions = [...role.permissions];
    if (role.version !== undefined) {
      row.version = role.version;
    }
    return row;
  }
}
