import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import { ApiKeyRepository } from '../../domain/ports/api-key.repository.js';
import { ApiKeyUsageBuffer } from '../../domain/ports/api-key-usage-buffer.js';

/** Flushes to each shard the last use of the API keys accumulated in the buffer. */
@Injectable()
export class FlushApiKeyUsageUseCase {
  constructor(
    private readonly buffer: ApiKeyUsageBuffer,
    private readonly repository: ApiKeyRepository,
    private readonly scopes: ShardScopes,
  ) {}

  /** Drains the buffer and writes each last use in the shard of its tenant. */
  async execute(): Promise<void> {
    for (const usage of await this.buffer.drain()) {
      await this.scopes.inTenantShard(usage.tenantId, () =>
        this.repository.touchLastUsed(usage.apiKeyId, usage.lastUsedAt),
      );
    }
  }
}
