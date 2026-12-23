import type { IdGenerator } from '@platform/kernel';
import {
  EntrySide,
  Journal,
  LedgerError,
  type AccountBalance,
  type DailyMovement,
  type JournalEntry,
  type Ledger,
  type LedgerAccount,
  type PostedEntry,
  type ReversalRequest,
} from '@platform/ledger';
import {
  AdvisoryLock,
  AtMost,
  EntityQueries,
  TenantIsolatedRepository,
  type RepositoryKit,
} from '@platform/persistence';
import { Between, In, IsNull, type EntityManager } from 'typeorm';
import { LedgerAccountEntity } from '../entities/ledger-account.entity.ts';
import { LedgerEntryEntity } from '../entities/ledger-entry.entity.ts';
import { LedgerLineEntity } from '../entities/ledger-line.entity.ts';
import { LedgerPeriodEntity } from '../entities/ledger-period.entity.ts';
import { LedgerTotalEntity } from '../entities/ledger-total.entity.ts';

/**
 * `Ledger` over the `ledger_*` tables of the tenant's shard. A post adds its lines to the day totals with an additive
 * upsert, so two posts on one account never lose an amount, and holds the tenant's book lock shared while a close
 * holds it exclusive, so no entry lands on a day as it closes. A repeated entry id inserts nothing and is compared with
 * the entry already posted.
 */
export class TypeOrmLedger extends TenantIsolatedRepository implements Ledger {
  private static readonly LOCK_SPACE = 0x4c47;

  /**
   * @param kit Repository kit of the feature that registers the ledger entities.
   * @param ids Generator of the row ids.
   */
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async openAccount(account: LedgerAccount): Promise<void> {
    const tenantId = this.tenantId();
    await this.write(async (manager) => {
      await EntityQueries.insertIfAbsent(manager, LedgerAccountEntity, {
        id: this.ids.next().toString(),
        version: 1,
        tenantId,
        code: account.code,
        name: account.name,
        normalSide: account.normalSide,
        currency: account.currency,
      });
      const open = await manager.findOneByOrFail(LedgerAccountEntity, {
        tenantId,
        code: account.code,
      });
      if (!Journal.sameAccount(TypeOrmLedger.accountOf(open), account)) {
        throw LedgerError.accountConflict(account.code);
      }
    });
  }

  async accounts(): Promise<readonly LedgerAccount[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(LedgerAccountEntity, {
        where: { tenantId },
        order: { code: 'ASC' },
      }),
    );
    return rows.map((row) => TypeOrmLedger.accountOf(row));
  }

  post(entry: JournalEntry, postedAt: Date): Promise<PostedEntry> {
    return this.write((manager) => this.append(manager, entry, null, postedAt));
  }

  reverse(
    entryId: string,
    request: ReversalRequest,
    postedAt: Date,
  ): Promise<PostedEntry> {
    const tenantId = this.tenantId();
    return this.write(async (manager) => {
      const original = await manager.findOne(LedgerEntryEntity, {
        where: { tenantId, id: entryId },
        lock: { mode: 'pessimistic_write' },
      });
      if (original === null) {
        throw LedgerError.unknownEntry(entryId);
      }
      const posted = await this.postedOf(manager, original);
      if (original.reversedBy !== null) {
        if (original.reversedBy !== request.entryId) {
          throw LedgerError.alreadyReversed(entryId);
        }
        return this.append(
          manager,
          Journal.reversal(posted, request),
          entryId,
          postedAt,
        );
      }
      const reversal = await this.append(
        manager,
        Journal.reversal(posted, request),
        entryId,
        postedAt,
      );
      await manager.update(
        LedgerEntryEntity,
        { tenantId, id: entryId, reversedBy: IsNull() },
        { reversedBy: reversal.entryId },
      );
      return reversal;
    });
  }

  async find(entryId: string): Promise<PostedEntry | null> {
    const tenantId = this.tenantId();
    return this.readPrimary(async (manager) => {
      const row = await manager.findOneBy(LedgerEntryEntity, {
        tenantId,
        id: entryId,
      });
      return row === null ? null : this.postedOf(manager, row);
    });
  }

  async balance(accountCode: string, asOf: string): Promise<AccountBalance> {
    const tenantId = this.tenantId();
    return this.readPrimary(async (manager) => {
      const account = await manager.findOneBy(LedgerAccountEntity, {
        tenantId,
        code: accountCode,
      });
      if (account === null) {
        throw LedgerError.unknownAccount(accountCode);
      }
      const totals = await this.totals(manager, asOf, accountCode);
      return TypeOrmLedger.balanceOf(account, totals);
    });
  }

  async movements(
    accountCode: string,
    from: string,
    to: string,
  ): Promise<readonly DailyMovement[]> {
    const tenantId = this.tenantId();
    const rows = await this.readPrimary((manager) =>
      manager.find(LedgerTotalEntity, {
        where: { tenantId, accountCode, day: Between(from, to) },
        order: { day: 'ASC' },
      }),
    );
    return rows.map((row) => ({
      day: row.day,
      debitMinor: Number(row.debitMinor),
      creditMinor: Number(row.creditMinor),
    }));
  }

  async trialBalance(asOf: string): Promise<readonly AccountBalance[]> {
    const tenantId = this.tenantId();
    return this.readPrimary(async (manager) => {
      const accounts = await manager.find(LedgerAccountEntity, {
        where: { tenantId },
        order: { code: 'ASC' },
      });
      const totals = await this.totals(manager, asOf, null);
      return accounts.map((account) =>
        TypeOrmLedger.balanceOf(account, totals),
      );
    });
  }

  async closePeriod(through: string): Promise<void> {
    Journal.checkDay(through);
    const tenantId = this.tenantId();
    await this.write(async (manager) => {
      await EntityQueries.lock(manager, this.bookLock(tenantId), {
        transaction: true,
      });
      await EntityQueries.upsert(
        manager,
        LedgerPeriodEntity,
        {
          id: this.ids.next().toString(),
          version: 1,
          tenantId,
          closedThrough: through,
        },
        { conflict: ['tenantId'], greatest: ['closedThrough'] },
      );
    });
  }

  async closedThrough(): Promise<string | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(LedgerPeriodEntity, { tenantId }),
    );
    return row?.closedThrough ?? null;
  }

  private async append(
    manager: EntityManager,
    entry: JournalEntry,
    reversalOf: string | null,
    postedAt: Date,
  ): Promise<PostedEntry> {
    const tenantId = this.tenantId();
    await EntityQueries.lock(manager, this.bookLock(tenantId), {
      shared: true,
      transaction: true,
    });
    const known = await manager.findOneBy(LedgerEntryEntity, {
      tenantId,
      id: entry.entryId,
    });
    if (known !== null) {
      return this.repeated(manager, known, entry, reversalOf);
    }
    const accounts = await manager.findBy(LedgerAccountEntity, {
      tenantId,
      code: In([...new Set(entry.lines.map((line) => line.accountCode))]),
    });
    const period = await manager.findOneBy(LedgerPeriodEntity, { tenantId });
    Journal.check(
      entry,
      new Map(accounts.map((row) => [row.code, TypeOrmLedger.accountOf(row)])),
      period?.closedThrough ?? null,
    );
    const inserted = await EntityQueries.insertIfAbsent(
      manager,
      LedgerEntryEntity,
      {
        id: entry.entryId,
        version: 1,
        tenantId,
        valueDate: entry.valueDate,
        description: entry.description,
        reference: entry.reference,
        reversalOf,
        reversedBy: null,
        postedAt,
      },
    );
    if (!inserted) {
      return this.repeated(
        manager,
        await manager.findOneByOrFail(LedgerEntryEntity, {
          tenantId,
          id: entry.entryId,
        }),
        entry,
        reversalOf,
      );
    }
    await manager.insert(
      LedgerLineEntity,
      entry.lines.map((line, position) => ({
        id: this.ids.next().toString(),
        version: 1,
        tenantId,
        entryId: entry.entryId,
        position,
        accountCode: line.accountCode,
        side: line.side,
        amountMinor: String(line.amountMinor),
      })),
    );
    for (const line of entry.lines) {
      const debit = line.side === EntrySide.Debit ? line.amountMinor : 0;
      await EntityQueries.upsert(
        manager,
        LedgerTotalEntity,
        {
          id: this.ids.next().toString(),
          version: 1,
          tenantId,
          accountCode: line.accountCode,
          day: entry.valueDate,
          debitMinor: String(debit),
          creditMinor: String(line.amountMinor - debit),
        },
        {
          conflict: ['tenantId', 'accountCode', 'day'],
          accumulate: ['debitMinor', 'creditMinor'],
        },
      );
    }
    return {
      ...entry,
      lines: entry.lines.map((line) => ({ ...line })),
      reversalOf,
      reversedBy: null,
      postedAt,
    };
  }

  private async repeated(
    manager: EntityManager,
    known: LedgerEntryEntity,
    entry: JournalEntry,
    reversalOf: string | null,
  ): Promise<PostedEntry> {
    const posted = await this.postedOf(manager, known);
    if (!Journal.sameEntry(posted, entry) || posted.reversalOf !== reversalOf) {
      throw LedgerError.entryConflict(entry.entryId);
    }
    return posted;
  }

  private async postedOf(
    manager: EntityManager,
    row: LedgerEntryEntity,
  ): Promise<PostedEntry> {
    const lines = await manager.find(LedgerLineEntity, {
      where: { tenantId: row.tenantId, entryId: row.id },
      order: { position: 'ASC' },
    });
    return {
      entryId: row.id,
      valueDate: row.valueDate,
      description: row.description,
      reference: row.reference,
      lines: lines.map((line) => ({
        accountCode: line.accountCode,
        side: line.side as EntrySide,
        amountMinor: Number(line.amountMinor),
      })),
      reversalOf: row.reversalOf,
      reversedBy: row.reversedBy,
      postedAt: row.postedAt,
    };
  }

  private async totals(
    manager: EntityManager,
    asOf: string,
    accountCode: string | null,
  ): Promise<ReadonlyMap<string, { debit: number; credit: number }>> {
    const rows = await EntityQueries.aggregate(manager, LedgerTotalEntity, {
      where: {
        tenantId: this.tenantId(),
        day: new AtMost(asOf),
        ...(accountCode === null ? {} : { accountCode }),
      },
      groupBy: ['accountCode'],
      sum: { debit: 'debitMinor', credit: 'creditMinor' },
    });
    return new Map(
      rows.map((row) => [
        String(row['accountCode']),
        { debit: Number(row['debit']), credit: Number(row['credit']) },
      ]),
    );
  }

  private bookLock(tenantId: string): AdvisoryLock {
    return AdvisoryLock.inSpace(TypeOrmLedger.LOCK_SPACE, tenantId);
  }

  private static balanceOf(
    row: LedgerAccountEntity,
    totals: ReadonlyMap<string, { debit: number; credit: number }>,
  ): AccountBalance {
    const total = totals.get(row.code);
    return Journal.balance(
      TypeOrmLedger.accountOf(row),
      total?.debit ?? 0,
      total?.credit ?? 0,
    );
  }

  private static accountOf(row: LedgerAccountEntity): LedgerAccount {
    return {
      code: row.code,
      name: row.name,
      normalSide: row.normalSide as EntrySide,
      currency: row.currency,
    };
  }
}
