import { Injectable, Module } from '@nestjs/common';
import {
  Compensation,
  defineEvent,
  defineCall,
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantMoveCalls,
  IdSchema,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { IdGenerator } from '@platform/kernel';
import { Subscribe } from '@platform/messaging/nest';
import { RequestContextStore } from '@platform/observability';
import {
  EntityManagerProvider,
  ManagerIntent,
  PersistenceError,
  PersistenceErrorCode,
  ShardTargets,
} from '@platform/persistence';
import { CallOutcome } from '@platform/primitives';
import type { ServiceDefinition } from '@platform/service';
import { ServiceDefinitionBuilder } from '@platform/service/test-utils';
import { z } from 'zod';
import { LedgerManifest } from '../../../__tests__/utils/index.ts';
import { tenantMoveErrorCatalog } from '../../../errors/tenant-move-error-catalog.ts';
import { TenantDirectoryModule } from '../../tenant-directory.module.ts';
import { TenantMoveModule } from '../../tenant-move.module.ts';
import { LedgerShardMigration1900000000030 } from './ledger-shard-migration.ts';

export const LedgerTenantMoveCalls = defineTenantMoveCalls('ledger');

export const LedgerTenantDirectoryCalls = defineTenantDirectoryCalls('ledger');

/** Opens a ledger with a new id on each run: repeating it without idempotency would leave two rows. */
export const OpenLedgerCall = defineCall({
  id: 'ledger.ledgers.open.v1',
  input: z.object({ name: z.string().min(1) }),
  output: z.object({ id: IdSchema }),
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason: 'Test service call, outside any saga.',
  timeoutMs: 3_000,
  description: 'Opens a ledger for the calling tenant.',
});

/** Adds to a ledger total: processing it twice would leave the total doubled. */
export const LedgerCredited = defineEvent({
  type: 'ledger.ledgers.credited.v1',
  payload: z.object({
    ledgerId: IdSchema,
    amount: z.number().int().positive(),
  }),
  description: 'An amount was credited to a ledger.',
});

export const ledgerContract = defineServiceContract({
  service: 'ledger',
  description: 'Test service with tenant data that is moved.',
  calls: {
    ...LedgerTenantMoveCalls,
    ...LedgerTenantDirectoryCalls,
    openLedger: OpenLedgerCall,
  },
});

/** Runs the ledger statements of a call or a delivery on the shard of the tenant in its request context. */
@Injectable()
export class LedgerStatements {
  constructor(
    private readonly provider: EntityManagerProvider,
    private readonly requests: RequestContextStore,
  ) {}

  /**
   * Runs one statement in the open transaction, or in its own.
   * @param sql Statement.
   * @param parameters Its parameters.
   * @returns What the statement returns.
   * @throws PersistenceError `PersistenceTenantRequired` without a tenant in the request context.
   */
  write(sql: string, parameters: readonly unknown[]): Promise<unknown> {
    const tenantId = this.requests.current()?.tenantId;
    if (tenantId === undefined) {
      throw new PersistenceError(
        PersistenceErrorCode.TenantRequired,
        'A ledger statement needs a tenant in the request context',
      );
    }
    return this.provider.run(
      { target: ShardTargets.tenant(tenantId), intent: ManagerIntent.Write },
      (manager) => manager.query(sql, [...parameters]),
    );
  }
}

/** The handler of the call that opens ledgers, in the transaction the internal API opens for the call. */
@Injectable()
export class LedgerOpenings {
  constructor(
    private readonly statements: LedgerStatements,
    private readonly ids: IdGenerator,
  ) {}

  @InternalHandler(OpenLedgerCall)
  async open(input: {
    readonly name: string;
  }): Promise<HandlerResult<{ id: string }>> {
    const id = this.ids.next().toString();
    await this.statements.write(
      "INSERT INTO ledgers (id, tenant_id, name, total) VALUES ($1, current_setting('app.tenant_id')::uuid, $2, 0)",
      [id, input.name],
    );
    return { outcome: CallOutcome.success({ id }) };
  }
}

/** The credits consumer, on the shard of the message tenant. */
@Injectable()
export class LedgerCredits {
  constructor(private readonly statements: LedgerStatements) {}

  @Subscribe(LedgerCredited)
  async credit(data: {
    readonly ledgerId: string;
    readonly amount: number;
  }): Promise<void> {
    await this.statements.write(
      'UPDATE ledgers SET total = total + $2 WHERE id = $1',
      [data.ledgerId, data.amount],
    );
  }
}

/**
 * The business of the test service: its move and directory calls, the one that opens ledgers and the credits
 * consumer.
 */
@Module({
  imports: [
    TenantMoveModule.forFeature({
      calls: LedgerTenantMoveCalls,
      manifests: [new LedgerManifest()],
    }),
    TenantDirectoryModule.forFeature({
      service: ledgerContract.service,
      calls: LedgerTenantDirectoryCalls,
      manifests: [new LedgerManifest()],
    }),
  ],
  providers: [LedgerStatements, LedgerOpenings, LedgerCredits],
})
export class LedgerRootModule {}

/** The test service definition, with its tables on the shards. */
export class LedgerService {
  static definition(): ServiceDefinition {
    return ServiceDefinitionBuilder.aDefinition(ledgerContract.service)
      .with({
        contract: ledgerContract,
        rootModule: LedgerRootModule,
        migrations: {
          catalog: { entities: [], migrations: [] },
          shard: {
            entities: [],
            migrations: [LedgerShardMigration1900000000030],
          },
        },
        errorCatalogs: [tenantMoveErrorCatalog],
      })
      .build();
  }
}
