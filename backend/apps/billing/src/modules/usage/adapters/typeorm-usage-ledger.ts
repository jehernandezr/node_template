import { Injectable } from '@nestjs/common';
import { UsageMetric } from '@contracts/billing';
import { IdGenerator } from '@platform/kernel';
import {
  EntityQueries,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import { UsageAggregations } from '../domain/usage-aggregations.ts';
import {
  UsageLedger,
  type MeteredUsage,
  type UsageLevel,
} from '../ports/usage-ledger.ts';
import { UsageRecordEntity } from './entities/usage-record.entity.ts';
import { UsageTotalEntity } from './entities/usage-total.entity.ts';

/** `UsageLedger` over `usage_records` and `usage_totals` of the tenant shard. */
@Injectable()
export class TypeOrmUsageLedger
  extends TenantIsolatedRepository
  implements UsageLedger
{
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async claim(usage: MeteredUsage): Promise<boolean> {
    const tenantId = this.tenantId();
    const result = await this.write((manager) =>
      manager
        .createQueryBuilder()
        .insert()
        .into(UsageRecordEntity)
        .values({
          id: usage.id,
          tenantId,
          key: usage.key,
          metric: usage.metric,
          quantity: String(usage.quantity),
          windowStart: usage.windowStart,
        })
        .orIgnore()
        .returning(['id'])
        .execute(),
    );
    return result.raw.length > 0;
  }

  async accumulate(
    day: string,
    metric: UsageMetric,
    quantity: number,
  ): Promise<void> {
    const tenantId = this.tenantId();
    const merge = UsageAggregations.isSum(metric)
      ? { accumulate: ['quantity' as const] }
      : { greatest: ['quantity' as const] };
    await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        UsageTotalEntity,
        {
          id: this.ids.next().toString(),
          tenantId,
          day,
          metric,
          quantity: String(quantity),
        },
        { conflict: ['tenantId', 'day', 'metric'], ...merge },
      ),
    );
  }

  async levels(from: string, to: string): Promise<readonly UsageLevel[]> {
    const tenantId = this.tenantId();
    const rows = await this.read((manager) =>
      EntityQueries.aggregate(manager, UsageTotalEntity, {
        where: { tenantId },
        during: { property: 'day', from, to },
        groupBy: ['metric'],
        sum: { sum: 'quantity' },
        max: { max: 'quantity' },
      }),
    );
    return rows.map((row) => {
      const metric = row['metric'] as UsageMetric;
      return {
        metric,
        used: Number(UsageAggregations.isSum(metric) ? row['sum'] : row['max']),
      };
    });
  }
}
