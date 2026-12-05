import { Injectable } from '@nestjs/common';
import {
  RepositoryKit,
  ShardTargets,
  UserShardRepository,
} from '@platform/persistence';
import type { LoginAttempt } from '../../domain/login-attempt.js';
import { LoginAttemptRepository } from '../../domain/ports/login-attempt.repository.js';
import { LoginAttemptEntity } from './entities/login-attempt.entity.js';

/** `LoginAttemptRepository` over `login_attempts`. */
@Injectable()
export class TypeOrmLoginAttemptRepository
  extends UserShardRepository
  implements LoginAttemptRepository
{
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /**
   * A view routed to the shard of a tenant, for attempts that name no known user.
   * @param tenantId Tenant whose shard keeps them.
   * @returns The view.
   */
  forAnonymous(tenantId: string): this {
    return this.pin(ShardTargets.tenant(tenantId));
  }

  /** {@inheritDoc LoginAttemptRepository.record} */
  async record(attempt: LoginAttempt): Promise<void> {
    await this.write((manager) =>
      manager.insert(LoginAttemptEntity, {
        id: attempt.id,
        userId: attempt.userId,
        result: attempt.result,
        reason: attempt.reason ?? null,
        ip: attempt.ip,
        deviceId: attempt.deviceId ?? null,
        traceId: attempt.traceId ?? null,
        attemptedAt: attempt.attemptedAt,
      }),
    );
  }

  /** {@inheritDoc LoginAttemptRepository.forget} */
  async forget(userId: string): Promise<void> {
    await this.write((manager) =>
      manager.delete(LoginAttemptEntity, { userId }),
    );
  }
}
