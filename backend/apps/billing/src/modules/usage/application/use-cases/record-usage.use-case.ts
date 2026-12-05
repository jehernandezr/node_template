import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import type { RecordUsagePayload } from '@contracts/billing';
import { IdGenerator, TransactionManager } from '@platform/kernel';
import { UsageLedger } from '../../domain/ports/usage-ledger.js';

/**
 * Applies a usage batch from another service in one transaction: each record counts only once by its key,
 * even if the batch arrives again or the key is repeated in another batch.
 */
@Injectable()
export class RecordUsageUseCase {
  constructor(
    private readonly ledger: UsageLedger,
    private readonly shard: ShardScopes,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Records a batch of metered usage, ignoring records whose key was already stored.
   * @param batch Usage records of one tenant.
   * @returns How many records were new.
   */
  execute(batch: RecordUsagePayload): Promise<number> {
    return this.shard.inTenantShard(batch.tenantId, () =>
      this.transactions.runInTransaction(async () => {
        let applied = 0;
        for (const record of batch.records) {
          const windowStart = new Date(record.windowStart);
          const fresh = await this.ledger.claim({
            id: this.ids.next().toString(),
            key: record.key,
            metric: record.metric,
            quantity: record.quantity,
            windowStart,
          });
          if (fresh) {
            await this.ledger.accumulate(
              windowStart.toISOString().slice(0, 10),
              record.metric,
              record.quantity,
            );
            applied += 1;
          }
        }
        return applied;
      }),
    );
  }
}
