import type { EntityManager, EntityTarget } from 'typeorm';
import type { AuditedEntity } from './entities/audited-entity.js';
import { SessionSetting } from './enums.js';
import { PersistenceError } from './errors/persistence-error.js';
import { PersistenceErrorCode } from './errors/persistence-error-code.enum.js';
import { ManagerIntent } from './model/manager-intent.enum.js';
import type { ShardTarget } from './model/shard-target.js';
import type { RepositoryKit } from './repository-kit.js';
import { ShardTargets } from './shard-targets.js';

/** The tenant a tenant repository works on and the target its queries route by. */
interface TenantRouting {
  readonly tenantId: string;
  readonly target: ShardTarget;
}

/**
 * Base of the repositories of tenant tables with RLS (`TenantIsolationSql`). The tenant is the one `forTenant` pinned,
 * else the one of an open `ShardScope`, else the tenant of the request context the entry opened. Every query routes to
 * that tenant's shard and also filters by it: a shard hosts several. Each query runs in a transaction with
 * `app.tenant_id` set, because RLS fails closed without it. Reads outside an open transaction go to the replica in a
 * read-only transaction; those that must see what was just committed use `readPrimary`. Without a tenant a read, like
 * a write, throws `TENANT_REQUIRED` instead of binding an empty tenant that RLS would answer with no rows.
 */
export abstract class TenantIsolatedRepository {
  private pinnedTenant: string | undefined;

  protected constructor(protected readonly kit: RepositoryKit) {}

  /**
   * A view of this repository on another tenant: its queries route by, filter by and set that tenant. Other
   * repositories called meanwhile keep the context tenant.
   * @param tenantId Tenant of the view.
   * @returns The view.
   * @throws PersistenceError `PersistenceTenantRequired` for an empty tenant.
   */
  forTenant(tenantId: string): this {
    if (tenantId === '') {
      throw TenantIsolatedRepository.tenantRequired();
    }
    const view = Object.create(this) as this;
    view.pinnedTenant = tenantId;
    return view;
  }

  protected read<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.inTenantSession(ManagerIntent.Read, fn);
  }

  protected readPrimary<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.inTenantSession(ManagerIntent.ReadPrimary, fn);
  }

  protected write<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.inTenantSession(ManagerIntent.Write, fn);
  }

  /** @throws PersistenceError `PersistenceTenantRequired` without a pinned, scope or context tenant. */
  protected tenantId(): string {
    return this.routing().tenantId;
  }

  /** Inserts with the repository tenant and the context actor as author. */
  protected async insertOwned<T extends AuditedEntity>(
    target: EntityTarget<T>,
    entity: T,
  ): Promise<void> {
    entity.tenantId = this.tenantId();
    entity.createdBy = this.kit.context.current().actorId ?? null;
    entity.updatedBy = entity.createdBy;
    await this.write((manager) => manager.insert(target, entity as never));
  }

  /** @throws OptimisticLockError if the row changed since it was read. */
  protected async updateOwned<T extends AuditedEntity>(
    target: EntityTarget<T>,
    entity: T,
  ): Promise<void> {
    const tenantId = this.tenantId();
    entity.tenantId = tenantId;
    entity.updatedBy = this.kit.context.current().actorId ?? null;
    await this.write((manager) =>
      this.kit.writer.update(manager, target, entity, { tenantId }),
    );
  }

  private routing(): TenantRouting {
    if (this.pinnedTenant !== undefined) {
      return {
        tenantId: this.pinnedTenant,
        target: ShardTargets.tenant(this.pinnedTenant),
      };
    }
    const scope = this.kit.scope.current();
    if (scope !== undefined) {
      return {
        tenantId: scope.tenantId,
        target: this.kit.scope.target() ?? ShardTargets.tenant(scope.tenantId),
      };
    }
    const tenantId = this.kit.context.current().tenantId;
    if (tenantId === undefined) {
      throw TenantIsolatedRepository.tenantRequired();
    }
    return { tenantId, target: ShardTargets.tenant(tenantId) };
  }

  private async inTenantSession<T>(
    intent: ManagerIntent,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const { tenantId, target } = this.routing();
    return this.kit.provider.run({ target, intent }, async (manager) => {
      if (manager.queryRunner?.isTransactionActive === true) {
        await TenantIsolatedRepository.bindTenant(manager, tenantId);
        return fn(manager);
      }
      return manager.transaction(async (transaction) => {
        await transaction.query('SET TRANSACTION READ ONLY');
        await TenantIsolatedRepository.bindTenant(transaction, tenantId);
        return fn(transaction);
      });
    });
  }

  private static tenantRequired(): PersistenceError {
    return new PersistenceError(
      PersistenceErrorCode.TenantRequired,
      'A tenant repository needs a tenant: the context one or a forTenant pin',
    );
  }

  private static async bindTenant(
    manager: EntityManager,
    tenantId: string,
  ): Promise<void> {
    await manager.query('SELECT set_config($1, $2, true)', [
      SessionSetting.TenantId,
      tenantId,
    ]);
  }
}
