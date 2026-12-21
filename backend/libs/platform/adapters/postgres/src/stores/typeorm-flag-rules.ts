import { FlagRules, type FlagRule } from '@platform/flags';
import type { Clock } from '@platform/kernel';
import type { CatalogEntityManagers } from '../database/catalog-entity-managers.ts';
import { FeatureFlagEntity } from '../entities/feature-flag.entity.ts';

/** `FlagRules` over the `feature_flags` table of the service catalog. */
export class TypeOrmFlagRules extends FlagRules {
  /**
   * @param catalog Managers of the catalog.
   * @param clock Time of each change.
   */
  constructor(
    private readonly catalog: CatalogEntityManagers,
    private readonly clock: Clock,
  ) {
    super();
  }

  override async all(): Promise<readonly FlagRule[]> {
    const rows = await this.catalog.read((manager) =>
      manager.find(FeatureFlagEntity, {
        order: { flag: 'ASC' },
        take: FlagRules.MAX_RULES,
      }),
    );
    return rows.map((row) => TypeOrmFlagRules.toRule(row));
  }

  override async put(rule: FlagRule): Promise<void> {
    await this.catalog.write((manager) =>
      manager.upsert(
        FeatureFlagEntity,
        {
          flag: rule.flag,
          enabled: rule.enabled,
          rolloutPercent: rule.rolloutPercent,
          users: rule.users === undefined ? null : [...rule.users],
          tenants: rule.tenants === undefined ? null : [...rule.tenants],
          plans: rule.plans === undefined ? null : [...rule.plans],
          groups: rule.groups === undefined ? null : [...rule.groups],
          variant: rule.variant ?? null,
          updatedAt: this.clock.now(),
        },
        ['flag'],
      ),
    );
  }

  override async remove(flag: string): Promise<boolean> {
    const result = await this.catalog.write((manager) =>
      manager.delete(FeatureFlagEntity, { flag }),
    );
    return (result.affected ?? 0) > 0;
  }

  private static toRule(row: FeatureFlagEntity): FlagRule {
    return {
      flag: row.flag,
      enabled: row.enabled,
      rolloutPercent: row.rolloutPercent,
      ...(row.users === null ? {} : { users: row.users }),
      ...(row.tenants === null ? {} : { tenants: row.tenants }),
      ...(row.plans === null ? {} : { plans: row.plans }),
      ...(row.groups === null ? {} : { groups: row.groups }),
      ...(row.variant === null ? {} : { variant: row.variant }),
    };
  }
}
