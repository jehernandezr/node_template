import { shardDeclarationConfigSchema } from '../shard-declaration.config.ts';

describe('shardDeclarationConfigSchema', () => {
  it('reads the logical shards with their instance', () => {
    expect(
      shardDeclarationConfigSchema.parse({
        MIGRATE_SHARD_INSTANCES: '{"svc_shard_0":"main"}',
      }).MIGRATE_SHARD_INSTANCES,
    ).toEqual({ svc_shard_0: 'main' });
  });

  it('declares no shard without the variable', () => {
    expect(
      shardDeclarationConfigSchema.parse({}).MIGRATE_SHARD_INSTANCES,
    ).toEqual({});
  });

  it.each(['[]', '{"svc_shard_0":""}', '{"svc_shard_0":1}', 'not json'])(
    'rejects %s',
    (value) => {
      expect(
        shardDeclarationConfigSchema.safeParse({
          MIGRATE_SHARD_INSTANCES: value,
        }).success,
      ).toBe(false);
    },
  );
});
