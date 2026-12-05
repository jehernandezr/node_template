import type { UserRef } from '@contracts/platform';
import type { EntityManager, EntityTarget } from 'typeorm';
import type { VersionedEntity } from './entities/versioned-entity.js';
import { PersistenceError } from './errors/persistence-error.js';
import { PersistenceErrorCode } from './errors/persistence-error-code.enum.js';
import { ManagerIntent } from './model/manager-intent.enum.js';
import type { ShardTarget } from './model/shard-target.js';
import type { RepositoryKit } from './repository-kit.js';
import { ShardTargets } from './shard-targets.js';

/**
 * Base of the repositories of user data, which has no tenant column, so it does not use `TenantIsolatedRepository`.
 * Every query routes to the shard of the user `forUser` names, in the group of their home tenant; there is no ambient
 * user. While a `ShardScope` is open and nothing is pinned, the scope's target is used.
 */
export abstract class UserShardRepository {
  private pinnedTarget: ShardTarget | undefined;

  protected constructor(protected readonly kit: RepositoryKit) {}

  /**
   * A view of this repository on one user's data.
   * @param user User and their home tenant.
   * @returns The view.
   * @throws PersistenceError `PersistenceUserRequired` for a reference without a user or a home tenant.
   */
  forUser(user: UserRef): this {
    if (user.userId === '' || user.homeTenantId === '') {
      throw UserShardRepository.userRequired();
    }
    return this.pin(ShardTargets.user(user));
  }

  /**
   * A view of this repository routed by another target, such as the configured default tenant of an anonymous flow.
   * @param target Target of the view.
   * @returns The view.
   */
  protected pin(target: ShardTarget): this {
    const view = Object.create(this) as this;
    view.pinnedTarget = target;
    return view;
  }

  /** Reads from the primary: the authentication flows read what they just wrote. */
  protected async read<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const target = this.target();
    return this.kit.provider.run(
      { target, intent: ManagerIntent.ReadPrimary },
      fn,
    );
  }

  /** Writes in the open transaction or in its own. */
  protected async write<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const target = this.target();
    return this.kit.provider.run({ target, intent: ManagerIntent.Write }, fn);
  }

  /** @throws OptimisticLockError if the row changed since it was read. */
  protected updateVersioned<T extends VersionedEntity>(
    target: EntityTarget<T>,
    entity: T,
    scope: Readonly<Record<string, unknown>> = {},
  ): Promise<void> {
    return this.write((manager) =>
      this.kit.writer.update(manager, target, entity, scope),
    );
  }

  /** @throws PersistenceError `PersistenceUserRequired` without a pinned target or an open scope. */
  private target(): ShardTarget {
    const target = this.pinnedTarget ?? this.kit.scope.target();
    if (target === undefined) {
      throw UserShardRepository.userRequired();
    }
    return target;
  }

  private static userRequired(): PersistenceError {
    return new PersistenceError(
      PersistenceErrorCode.UserRequired,
      'A user repository needs a user: call forUser',
    );
  }
}
