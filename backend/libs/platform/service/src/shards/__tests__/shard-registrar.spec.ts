import { ShardRegistrationOutcome } from '@platform/sharding';
import { InMemoryShardRegistry } from '../../__tests__/utils/index.ts';
import { ShardRegistrar } from '../shard-registrar.ts';
import { LogLevel } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';

describe('ShardRegistrar', () => {
  const declared = { svc_shard_1: 'main', svc_shard_0: 'main' };

  it('registers every declared shard in name order', async () => {
    const registry = new InMemoryShardRegistry();
    const logger = new RecordingLogger();

    const registrations = await new ShardRegistrar(
      registry,
      declared,
      logger,
    ).register();

    expect(registrations.map((r) => [r.logicalShard, r.outcome])).toEqual([
      ['svc_shard_0', ShardRegistrationOutcome.Registered],
      ['svc_shard_1', ShardRegistrationOutcome.Registered],
    ]);
    expect(Object.fromEntries(registry.instances)).toEqual(declared);
    expect(logger.infos).toHaveLength(2);
  });

  it('changes nothing on a second run', async () => {
    const registry = new InMemoryShardRegistry(declared);
    const logger = new RecordingLogger();

    const registrations = await new ShardRegistrar(
      registry,
      declared,
      logger,
    ).register();

    expect(registrations.map((r) => r.outcome)).toEqual([
      ShardRegistrationOutcome.Present,
      ShardRegistrationOutcome.Present,
    ]);
    expect(logger.infos).toEqual([]);
    expect(logger.warnings).toEqual([]);
  });

  it('keeps a shard that names another instance and warns about it', async () => {
    const registry = new InMemoryShardRegistry({ svc_shard_0: 'other' });
    const logger = new RecordingLogger();

    await new ShardRegistrar(registry, declared, logger).register();

    expect(registry.instances.get('svc_shard_0')).toBe('other');
    expect(logger.warnings).toEqual([
      {
        level: LogLevel.Warn,
        message: 'shard already registered on another instance; kept',
        fields: {
          logical_shard: 'svc_shard_0',
          declared_instance: 'main',
          stored_instance: 'other',
        },
      },
    ]);
  });

  it('registers nothing without a declaration', async () => {
    const registry = new InMemoryShardRegistry();

    await expect(
      new ShardRegistrar(registry, {}, new RecordingLogger()).register(),
    ).resolves.toEqual([]);
  });
});
