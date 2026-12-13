import type { LoggerPort, TenantContext } from '@platform/observability';
import {
  PersistenceContextProvider,
  PersistenceError,
  PersistenceErrorCode,
} from '@platform/persistence';
import {
  In,
  Not,
  type DataSource,
  type EntityManager,
  type QueryDeepPartialEntity,
} from 'typeorm';
import { SagaError, SagaErrorCode } from '../application/saga-error.ts';
import {
  SagaInstance,
  type StepLogEntry,
} from '../application/saga-instance.ts';
import {
  SagaStore,
  type DispatchWrite,
  type FencedWrite,
  type SagaDirectoryEntry,
  type SagaPurge,
} from '../application/saga-store.ts';
import { SagaStatus, StepStatus } from '../domain/saga.enum.ts';
import { SagaDirectoryEntity } from './entities/saga-directory.entity.ts';
import { SagaInstanceEntity } from './entities/saga-instance.entity.ts';
import { SagaStepLogEntity } from './entities/saga-step-log.entity.ts';
import type { SagaInstanceMapper } from './saga-instance.mapper.ts';
import type { SagaLogDatabase } from './saga-log-database.ts';
import type { SagaStepLogMapper } from './saga-step-log.mapper.ts';

/** Collaborators of `TypeOrmSagaStore`. */
export interface TypeOrmSagaStoreDeps {
  readonly database: SagaLogDatabase;
  readonly context: PersistenceContextProvider;
  readonly instances: SagaInstanceMapper;
  readonly steps: SagaStepLogMapper;
  /** Opens the saga tenant in the request context for `runIn`. */
  readonly tenants: TenantContext;
  readonly logger?: LoggerPort;
}

/** Log columns that a new attempt replaces in the upsert. */
const STEP_OVERWRITE_COLUMNS: readonly string[] = [
  'call_id',
  'status',
  'idempotency_key',
  'input',
  'output',
  'error_code',
  'traceparent',
  'started_at',
  'finished_at',
  'forward_only',
  'compensation_call_id',
  'compensation_input',
  'compensation_ready',
];

/** Log key columns, for the upsert. */
const STEP_CONFLICT_COLUMNS: readonly string[] = [
  'saga_id',
  'step_index',
  'direction',
];

/** Statuses that a run still has to handle, and the ones the recoverer handles. */
const RUNNABLE_STATUSES: readonly SagaStatus[] = [
  SagaStatus.Running,
  SagaStatus.Compensating,
];

/** Settled statuses: a saga in one of them changes nothing any more. */
const SETTLED_STATUSES: readonly SagaStatus[] = [
  SagaStatus.Completed,
  SagaStatus.Compensated,
  SagaStatus.Resolved,
];

/**
 * `SagaStore` on TypeORM and Postgres, over the saga log database set (`SagaLogDatabase`), apart from the database of
 * the service that runs the saga. `create` places the saga on a shard by its id and records it in the catalog's saga
 * directory with its tenant, requester, idempotency key and shard; every later read or write of the saga goes to that
 * shard, found in the directory (cached) or, for a saga whose directory entry was never written, by the same
 * placement. Queries are scoped to the tenant `forTenant` pinned or, without a pin, the tenant of the request context,
 * which `runIn` and `SagaManager.start` open for the saga. Each guarded write is an `UPDATE ... WHERE id = :id AND
 * version = :v AND lease_token = :t`, and the instance and its step are saved in the same transaction. Every read
 * goes to the primary, because fencing needs freshly committed data. Recovery, retention and the unsettled list walk
 * every shard of the set.
 */
export class TypeOrmSagaStore extends SagaStore {
  /** Saga shards remembered at most, so the directory is read once per saga and process. */
  static readonly MAX_REMEMBERED = 10_000;

  private pinnedTenant: string | null = null;
  private readonly remembered = new Map<string, string>();

  constructor(private readonly deps: TypeOrmSagaStoreDeps) {
    super();
  }

  /**
   * Runs `body` with the instance tenant in the request context, so every RPC of the run acts for it.
   * @param instance Saga instance.
   * @param body Work to run.
   * @returns What `body` returns.
   * @throws PersistenceError `PersistenceTenantRequired` if the saga has no tenant.
   */
  override runIn<T>(
    instance: SagaInstance,
    body: () => Promise<T>,
  ): Promise<T> {
    const tenantId = instance.tenantId;
    if (tenantId === null) {
      return Promise.reject(
        new PersistenceError(
          PersistenceErrorCode.TenantRequired,
          'The saga has no tenant to route it',
        ),
      );
    }
    return this.deps.tenants.run({ tenantId }, body);
  }

  /**
   * A view of this store on the sagas of another tenant.
   * @param tenantId Tenant of the view.
   * @returns The view.
   * @throws PersistenceError `PersistenceTenantRequired` for an empty tenant.
   */
  override forTenant(tenantId: string): this {
    if (tenantId === '') {
      throw TypeOrmSagaStore.tenantRequired();
    }
    const view = Object.create(this) as this;
    view.pinnedTenant = tenantId;
    return view;
  }

  /**
   * Inserts the instance on the shard its id places it on, then records it in the directory. A repeated id or a
   * repeated key in the tenant is caught by the directory across every shard: the instance just inserted is deleted
   * and the saga rejected. `ON CONFLICT DO NOTHING` does not abort the caller's transaction, unlike a uniqueness error.
   * @throws SagaError `DuplicateSaga` if the id or the key already exist.
   * @throws PersistenceError `PersistenceTenantRequired` without a tenant in the instance, a pin or the context.
   */
  override async create(instance: SagaInstance): Promise<void> {
    const tenantId = instance.tenantId ?? this.tenantId();
    const location = await this.deps.database.place(instance.id);
    const shard = await this.deps.database.shard(location.logicalShard);
    const row = this.deps.instances.toPersistence(instance, tenantId);
    const inserted = await shard
      .createQueryBuilder()
      .insert()
      .into(SagaInstanceEntity)
      .values(row as QueryDeepPartialEntity<SagaInstanceEntity>)
      .orIgnore()
      .returning('id')
      .execute();
    if (inserted.raw.length === 0) {
      throw TypeOrmSagaStore.duplicate(instance.id);
    }
    const catalog = await this.deps.database.catalog();
    const recorded = await catalog
      .createQueryBuilder()
      .insert()
      .into(SagaDirectoryEntity)
      .values({
        sagaId: instance.id,
        type: instance.type,
        tenantId,
        requestedBy: instance.context?.actorId ?? null,
        idempotencyKey: instance.idempotencyKey,
        logicalShard: location.logicalShard,
      })
      .orIgnore()
      .returning('saga_id')
      .execute();
    if (recorded.raw.length === 0) {
      await shard
        .createQueryBuilder()
        .delete()
        .from(SagaInstanceEntity)
        .where('"id" = :id', { id: instance.id })
        .execute();
      throw TypeOrmSagaStore.duplicate(instance.id);
    }
    this.remember(instance.id, location.logicalShard);
  }

  override async get(id: string): Promise<SagaInstance | null> {
    const tenantId = this.tenantId();
    const entity = await this.read(id, (manager) =>
      manager.findOneBy(SagaInstanceEntity, { id, tenantId }),
    );
    return entity === null ? null : this.deps.instances.toDomain(entity);
  }

  override async findByIdempotencyKey(
    key: string,
  ): Promise<SagaInstance | null> {
    const tenantId = this.tenantId();
    const catalog = await this.deps.database.catalog();
    const entry = await catalog.manager.findOneBy(SagaDirectoryEntity, {
      tenantId,
      idempotencyKey: key,
    });
    if (entry === null) {
      return null;
    }
    this.remember(entry.sagaId, entry.logicalShard);
    return this.get(entry.sagaId);
  }

  override async entry(sagaId: string): Promise<SagaDirectoryEntry | null> {
    const catalog = await this.deps.database.catalog();
    const row = await catalog.manager.findOneBy(SagaDirectoryEntity, {
      sagaId,
    });
    return row === null
      ? null
      : {
          sagaId: row.sagaId,
          type: row.type,
          tenantId: row.tenantId,
          requestedBy: row.requestedBy,
        };
  }

  override commitStep(write: FencedWrite): Promise<SagaInstance> {
    return this.fencedWrite(write);
  }

  /** @throws SagaError `InvalidState` if the entry is not in `Dispatched`. */
  override dispatchStep(write: DispatchWrite): Promise<SagaInstance> {
    if (write.step.status !== StepStatus.Dispatched) {
      return Promise.reject(
        new SagaError(
          SagaErrorCode.InvalidState,
          'dispatchStep requires a step in Dispatched status',
        ),
      );
    }
    return this.fencedWrite(write);
  }

  /**
   * Returns the saga log. As text, `forward` sorts after `compensate`:
   * ordering `direction` descending puts forward first.
   */
  override async steps(sagaId: string): Promise<StepLogEntry[]> {
    const tenantId = this.tenantId();
    const rows = await this.read(sagaId, (manager) =>
      manager
        .createQueryBuilder(SagaStepLogEntity, 's')
        .innerJoin(SagaInstanceEntity, 'i', 'i.id = s.sagaId')
        .where('s.sagaId = :sagaId AND i.tenantId = :tenantId', {
          sagaId,
          tenantId,
        })
        .orderBy('s.stepIndex', 'ASC')
        .addOrderBy('s.direction', 'DESC')
        .getMany(),
    );
    return rows.map((row) => this.deps.steps.toDomain(row));
  }

  /** The unfinished sagas of the store's tenant, newest first, from every shard of the set. */
  override async unsettled(limit: number): Promise<SagaInstance[]> {
    const tenantId = this.tenantId();
    const rows = await this.everyShard('saga unsettled list', (shard) =>
      shard.manager.find(SagaInstanceEntity, {
        where: { tenantId, status: Not(In([...SETTLED_STATUSES])) },
        order: { createdAt: 'DESC', id: 'DESC' },
        take: limit,
      }),
    );
    return rows
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime() ||
          b.id.localeCompare(a.id),
      )
      .slice(0, limit)
      .map((row) => this.deps.instances.toDomain(row));
  }

  /**
   * Returns the instances that need a run, from every shard of the set. Each shard is queried with
   * `FOR UPDATE SKIP LOCKED`, so rows another node is writing are skipped. There is no request, so it does not use
   * the context tenant: the row's tenant completes the candidate for `runIn`.
   */
  override async findRecoverable(
    now: Date,
    limit: number,
    types: readonly string[] | null,
  ): Promise<SagaInstance[]> {
    const rows = await this.everyShard('saga recovery', (shard) =>
      shard.transaction((manager) => {
        const query = manager
          .createQueryBuilder(SagaInstanceEntity, 'i')
          .setLock('pessimistic_write')
          .setOnLocked('skip_locked')
          .where(
            '((i.status IN (:...running) AND (i.leaseUntil IS NULL OR i.leaseUntil <= :now)) OR (i.status = :suspended AND i.nextAttemptAt IS NOT NULL AND i.nextAttemptAt <= :now))',
            {
              running: RUNNABLE_STATUSES,
              suspended: SagaStatus.Suspended,
              now,
            },
          )
          .orderBy('i.updatedAt', 'ASC')
          .addOrderBy('i.id', 'ASC')
          .limit(limit);
        return (
          types === null
            ? query
            : query.andWhere('i.type IN (:...types)', { types })
        ).getMany();
      }),
    );
    return rows
      .sort(
        (a, b) =>
          a.updatedAt.getTime() - b.updatedAt.getTime() ||
          a.id.localeCompare(b.id),
      )
      .slice(0, limit)
      .map((row) => this.recoverable(row));
  }

  override tryAcquireLease(
    id: string,
    token: string,
    until: Date,
    now: Date,
  ): Promise<boolean> {
    const tenantId = this.tenantId();
    return this.write(id, async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(SagaInstanceEntity)
        .set({ leaseToken: token, leaseUntil: until })
        .where(
          '"id" = :id AND "tenant_id" = :tenantId AND ("lease_token" IS NULL OR "lease_until" IS NULL OR "lease_until" <= :now)',
          { id, tenantId, now },
        )
        .execute();
      return result.affected === 1;
    });
  }

  override renewLease(
    id: string,
    token: string,
    until: Date,
  ): Promise<boolean> {
    const tenantId = this.tenantId();
    return this.write(id, async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(SagaInstanceEntity)
        .set({ leaseUntil: until })
        .where(
          '"id" = :id AND "tenant_id" = :tenantId AND "lease_token" = :token',
          { id, tenantId, token },
        )
        .execute();
      return result.affected === 1;
    });
  }

  override async releaseLease(id: string, token: string): Promise<void> {
    const tenantId = this.tenantId();
    await this.write(id, (manager) =>
      manager
        .createQueryBuilder()
        .update(SagaInstanceEntity)
        .set({ leaseToken: null, leaseUntil: null })
        .where(
          '"id" = :id AND "tenant_id" = :tenantId AND "lease_token" = :token',
          { id, tenantId, token },
        )
        .execute(),
    );
  }

  /**
   * Deletes old sagas finished successfully, with their log, shard by shard until `limit` sagas are gone, and then
   * their directory entries. A shard that fails is logged and skipped until the next pass.
   */
  override async purge(options: SagaPurge): Promise<number> {
    let remaining = options.limit ?? SagaStore.DEFAULT_PURGE_LIMIT;
    const ids: string[] = [];
    for (const location of await this.deps.database.shards()) {
      if (remaining <= 0) {
        break;
      }
      try {
        const shard = await this.deps.database.shard(location.logicalShard);
        const purged = await TypeOrmSagaStore.purgeShard(
          shard,
          options.before,
          remaining,
        );
        ids.push(...purged);
        remaining -= purged.length;
      } catch (error) {
        this.deps.logger?.warn('saga purge skipped a shard', {
          shard: location.logicalShard,
          error,
        });
      }
    }
    if (ids.length > 0) {
      const catalog = await this.deps.database.catalog();
      await catalog
        .createQueryBuilder()
        .delete()
        .from(SagaDirectoryEntity)
        .where('"saga_id" IN (:...ids)', { ids })
        .execute();
      for (const id of ids) {
        this.remembered.delete(id);
      }
    }
    return ids.length;
  }

  /** Deletes at most `limit` settled sagas older than `before` from one shard, with their log, and returns their ids. */
  private static purgeShard(
    shard: DataSource,
    before: Date,
    limit: number,
  ): Promise<string[]> {
    return shard.transaction(async (manager) => {
      const doomed = await manager
        .createQueryBuilder(SagaInstanceEntity, 'i')
        .select(['i.id'])
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .where('i.status IN (:...statuses) AND i.updatedAt < :before', {
          statuses: SETTLED_STATUSES,
          before,
        })
        .orderBy('i.updatedAt', 'ASC')
        .limit(limit)
        .getMany();
      const ids = doomed.map((row) => row.id);
      if (ids.length === 0) {
        return [];
      }
      await manager
        .createQueryBuilder()
        .delete()
        .from(SagaStepLogEntity)
        .where('"saga_id" IN (:...ids)', { ids })
        .execute();
      await manager
        .createQueryBuilder()
        .delete()
        .from(SagaInstanceEntity)
        .where('"id" IN (:...ids)', { ids })
        .execute();
      return ids;
    });
  }

  /**
   * Guarded write of the instance and, if present, of its log entry,
   * in a single transaction. If the `UPDATE` does not affect a row, the
   * cause is looked up and the error is thrown inside the transaction, which is thereby rolled back.
   */
  private fencedWrite(write: FencedWrite): Promise<SagaInstance> {
    const tenantId = this.tenantId();
    const instance = write.instance;
    const props = instance.toProps();
    return this.write(instance.id, async (manager) => {
      const update = await manager
        .createQueryBuilder()
        .update(SagaInstanceEntity)
        .set({
          status: props.status,
          state: (props.state === undefined
            ? null
            : props.state) as QueryDeepPartialEntity<unknown>,
          currentStep: props.currentStep,
          direction: props.direction,
          attempts: props.attempts,
          suspendedSince: props.suspendedSince,
          nextAttemptAt: props.nextAttemptAt,
          deadlineAt: props.deadlineAt,
          lastErrorCode: props.lastErrorCode,
          lastErrorDetail: props.lastErrorDetail,
          context: props.context,
          updatedAt: props.updatedAt,
          version: () => '"version" + 1',
        })
        .where(
          '"id" = :id AND "tenant_id" = :tenantId AND "version" = :expectedVersion AND "lease_token" = :leaseToken',
          {
            id: instance.id,
            tenantId,
            expectedVersion: write.expectedVersion,
            leaseToken: write.leaseToken,
          },
        )
        .execute();
      if (update.affected !== 1) {
        await this.throwFenceFailure(
          manager,
          instance.id,
          tenantId,
          write.leaseToken,
        );
      }
      if (write.step !== undefined) {
        await this.upsertStep(manager, write.step);
      }
      const saved = await manager.findOneByOrFail(SagaInstanceEntity, {
        id: instance.id,
        tenantId,
      });
      return this.deps.instances.toDomain(saved);
    });
  }

  /**
   * Explains why the `UPDATE` did not affect the row: the saga does not exist, another
   * process holds the lease, or the version changed.
   * @throws SagaError `NotFound`, `LeaseLost` or `ConcurrentModification`
   */
  private async throwFenceFailure(
    manager: EntityManager,
    id: string,
    tenantId: string,
    leaseToken: string,
  ): Promise<never> {
    const current = await manager.findOneBy(SagaInstanceEntity, {
      id,
      tenantId,
    });
    if (current === null) {
      throw new SagaError(SagaErrorCode.NotFound, `Saga ${id} not found`);
    }
    if (current.leaseToken !== leaseToken) {
      throw new SagaError(
        SagaErrorCode.LeaseLost,
        `Lease on saga ${id} was lost`,
      );
    }
    throw new SagaError(
      SagaErrorCode.ConcurrentModification,
      `Saga ${id} was modified by another run`,
    );
  }

  /** Replaces the attempt of the same step and direction, or inserts it. */
  private async upsertStep(
    manager: EntityManager,
    step: StepLogEntry,
  ): Promise<void> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(SagaStepLogEntity)
      .values(
        this.deps.steps.toPersistence(
          step,
        ) as QueryDeepPartialEntity<SagaStepLogEntity>,
      )
      .orUpdate([...STEP_OVERWRITE_COLUMNS], [...STEP_CONFLICT_COLUMNS])
      .execute();
  }

  /**
   * Returns the instance that is a candidate for a run. If its context had no tenant, the row's tenant completes it for routing.
   * This candidate only serves so `runIn` opens its tenant. The engine reads the instance again with `get`, which keeps the original context.
   */
  private recoverable(row: SagaInstanceEntity): SagaInstance {
    const instance = this.deps.instances.toDomain(row);
    if (instance.tenantId !== null) {
      return instance;
    }
    return SagaInstance.rehydrate({
      ...instance.toProps(),
      context: { ...(instance.context ?? {}), tenantId: row.tenantId },
    });
  }

  private tenantId(): string {
    const tenantId =
      this.pinnedTenant ?? this.deps.context.current().tenantId ?? null;
    if (tenantId === null) {
      throw TypeOrmSagaStore.tenantRequired();
    }
    return tenantId;
  }

  private async read<T>(
    sagaId: string,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const shard = await this.shardOf(sagaId);
    const runner = shard.createQueryRunner('master');
    try {
      return await fn(runner.manager);
    } finally {
      await runner.release();
    }
  }

  private async write<T>(
    sagaId: string,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const shard = await this.shardOf(sagaId);
    return shard.transaction(fn);
  }

  /** The shard of a saga: remembered, in the directory, or where its id places it when the directory has no entry. */
  private async shardOf(sagaId: string): Promise<DataSource> {
    let logicalShard = this.remembered.get(sagaId) ?? null;
    if (logicalShard === null) {
      const catalog = await this.deps.database.catalog();
      const entry = await catalog.manager.findOneBy(SagaDirectoryEntity, {
        sagaId,
      });
      logicalShard =
        entry?.logicalShard ??
        (await this.deps.database.place(sagaId)).logicalShard;
      if (entry !== null) {
        this.remember(sagaId, logicalShard);
      }
    }
    return this.deps.database.shard(logicalShard);
  }

  private remember(sagaId: string, logicalShard: string): void {
    if (this.remembered.size >= TypeOrmSagaStore.MAX_REMEMBERED) {
      this.remembered.clear();
    }
    this.remembered.set(sagaId, logicalShard);
  }

  /** Runs `query` on every shard of the set and joins the rows; a shard that fails is logged and skipped. */
  private async everyShard<T>(
    work: string,
    query: (shard: DataSource) => Promise<T[]>,
  ): Promise<T[]> {
    const shards = await this.deps.database.shards();
    const results = await Promise.allSettled(
      shards.map(async (location) =>
        query(await this.deps.database.shard(location.logicalShard)),
      ),
    );
    const failures = results.flatMap((result, index) =>
      result.status === 'rejected'
        ? [
            {
              shard: shards[index].logicalShard,
              error: result.reason as unknown,
            },
          ]
        : [],
    );
    if (failures.length > 0) {
      this.deps.logger?.warn(`${work} skipped shards`, { failures });
    }
    return results.flatMap((result) =>
      result.status === 'fulfilled' ? result.value : [],
    );
  }

  private static duplicate(id: string): SagaError {
    return new SagaError(
      SagaErrorCode.DuplicateSaga,
      `Saga ${id} or its idempotency key already exists`,
    );
  }

  private static tenantRequired(): PersistenceError {
    return new PersistenceError(
      PersistenceErrorCode.TenantRequired,
      'The saga store needs a tenant: the instance, a forTenant pin or the context',
    );
  }
}
