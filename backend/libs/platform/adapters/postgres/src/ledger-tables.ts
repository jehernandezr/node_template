import type { EntityClass, MigrationClass } from '@platform/persistence';
import { LedgerAccountEntity } from './entities/ledger-account.entity.ts';
import { LedgerEntryEntity } from './entities/ledger-entry.entity.ts';
import { LedgerLineEntity } from './entities/ledger-line.entity.ts';
import { LedgerPeriodEntity } from './entities/ledger-period.entity.ts';
import { LedgerTotalEntity } from './entities/ledger-total.entity.ts';
import { CreateLedgerTables1794800001201 } from './migrations/ledger/1794800001201-CreateLedgerTables.ts';

/**
 * The shard tables of `TypeOrmLedger`, for a service that keeps a book: it registers the entities in its feature, runs
 * the migrations with its shard migrations and moves the tables with its tenants.
 */
export class LedgerTables {
  /** Entities of the book. */
  static readonly entities: readonly EntityClass[] = [
    LedgerAccountEntity,
    LedgerEntryEntity,
    LedgerLineEntity,
    LedgerTotalEntity,
    LedgerPeriodEntity,
  ];

  /** Shard migrations of the book, in timestamp order. */
  static readonly shardMigrations: readonly MigrationClass[] = [
    CreateLedgerTables1794800001201,
  ];

  /** Tables of the book with a `tenant_id` column, parents first. */
  static readonly tables: readonly string[] = [
    'ledger_accounts',
    'ledger_entries',
    'ledger_lines',
    'ledger_daily_totals',
    'ledger_periods',
  ];
}
