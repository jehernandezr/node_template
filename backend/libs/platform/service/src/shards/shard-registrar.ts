import type { LoggerPort } from '@platform/observability';
import {
  ShardRegistrationOutcome,
  type ShardInstanceRegistry,
  type ShardRegistration,
} from '@platform/sharding';

/**
 * Registers the declared logical shards of a service in its catalog directory, between the catalog migration and the
 * shard migrations. It only inserts: a shard that already names another instance keeps it and is logged as a warning.
 */
export class ShardRegistrar {
  /**
   * @param registry Insert-only registry of the catalog directory.
   * @param declared Logical shard to the instance that holds it.
   * @param logger Logger of the migrate entry.
   */
  constructor(
    private readonly registry: ShardInstanceRegistry,
    private readonly declared: Readonly<Record<string, string>>,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Registers every declared shard, in name order.
   * @returns One registration per declared shard.
   */
  async register(): Promise<readonly ShardRegistration[]> {
    const registrations: ShardRegistration[] = [];
    for (const [logicalShard, instance] of Object.entries(this.declared).sort(
      ([a], [b]) => a.localeCompare(b),
    )) {
      const registration = await this.registry.register(logicalShard, instance);
      this.report(registration);
      registrations.push(registration);
    }
    return registrations;
  }

  private report(registration: ShardRegistration): void {
    const fields = {
      logical_shard: registration.logicalShard,
      declared_instance: registration.declared,
      stored_instance: registration.stored,
    };
    switch (registration.outcome) {
      case ShardRegistrationOutcome.Registered:
        this.logger.info('shard registered', fields);
        return;
      case ShardRegistrationOutcome.Present:
        return;
      case ShardRegistrationOutcome.Conflict:
        this.logger.warn(
          'shard already registered on another instance; kept',
          fields,
        );
        return;
    }
  }
}
