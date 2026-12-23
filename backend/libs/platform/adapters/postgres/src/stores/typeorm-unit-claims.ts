import type { UnitClaims } from '@platform/holds';
import type { IdGenerator } from '@platform/kernel';
import {
  PostgresFailureClassifier,
  PostgresSqlState,
  TenantIsolatedRepository,
  type RepositoryKit,
} from '@platform/persistence';
import { In, type EntityManager } from 'typeorm';
import { UnitClaimEntity } from '../entities/unit-claim.entity.ts';

/**
 * `UnitClaims` over `unit_claims` of the tenant's shard. A claim reads the units first and inserts the missing ones in
 * one statement, so the unique index takes all of them or none. When another owner wins the race between the read and
 * the insert, its units are read back; if the transaction cannot read any more, every unit counts as taken.
 */
export class TypeOrmUnitClaims
  extends TenantIsolatedRepository
  implements UnitClaims
{
  /**
   * @param kit Repository kit of the feature that registers the hold entities.
   * @param ids Gives the row ids.
   */
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async claim(
    resource: string,
    units: readonly string[],
    ownerRef: string,
  ): Promise<readonly string[]> {
    const tenantId = this.tenantId();
    const current = await this.taken(resource, units);
    const others = units.filter(
      (unit) => current.has(unit) && current.get(unit) !== ownerRef,
    );
    const missing = units.filter((unit) => !current.has(unit));
    if (others.length > 0 || missing.length === 0) {
      return others;
    }
    const actor = this.kit.context.current().actorId ?? null;
    try {
      await this.write((manager) =>
        manager.insert(
          UnitClaimEntity,
          missing.map((unit) => {
            const row = new UnitClaimEntity();
            row.id = this.ids.next().toString();
            row.version = 1;
            row.tenantId = tenantId;
            row.createdBy = actor;
            row.updatedBy = actor;
            row.resource = resource;
            row.unit = unit;
            row.ownerRef = ownerRef;
            return row;
          }),
        ),
      );
      return [];
    } catch (error) {
      if (
        !PostgresFailureClassifier.hasSqlState(
          error,
          PostgresSqlState.UniqueViolation,
        )
      ) {
        throw error;
      }
      return this.takenByOthers(resource, missing, ownerRef);
    }
  }

  async taken(
    resource: string,
    units: readonly string[],
  ): Promise<ReadonlyMap<string, string>> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      TypeOrmUnitClaims.rowsOf(manager, tenantId, resource, units),
    );
    return new Map(rows.map((row) => [row.unit, row.ownerRef]));
  }

  async free(
    resource: string,
    units: readonly string[],
    ownerRef: string,
  ): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      manager.delete(UnitClaimEntity, {
        tenantId,
        resource,
        unit: In([...units]),
        ownerRef,
      }),
    );
  }

  private async takenByOthers(
    resource: string,
    units: readonly string[],
    ownerRef: string,
  ): Promise<readonly string[]> {
    try {
      const taken = await this.taken(resource, units);
      const others = units.filter(
        (unit) => taken.has(unit) && taken.get(unit) !== ownerRef,
      );
      return others.length > 0 ? others : units;
    } catch {
      return units;
    }
  }

  private static rowsOf(
    manager: EntityManager,
    tenantId: string,
    resource: string,
    units: readonly string[],
  ): Promise<UnitClaimEntity[]> {
    return manager.findBy(UnitClaimEntity, {
      tenantId,
      resource,
      unit: In([...units]),
    });
  }
}
