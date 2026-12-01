import { ConfigSection } from '@platform/config';
import { z } from 'zod';

/** `{"<logical shard>": "<instance>"}` as JSON in a variable. */
const shardInstancesSchema = z
  .string()
  .default('{}')
  .transform((raw, ctx) => {
    try {
      return z
        .record(z.string().trim().min(1), z.string().trim().min(1))
        .parse(JSON.parse(raw));
    } catch {
      ctx.addIssue({
        code: 'custom',
        message:
          'expected a JSON object of logical shards to non-empty instance names',
      });
      return z.NEVER;
    }
  });

export const shardDeclarationConfigSchema = z.object({
  /**
   * The logical shards of the service with the instance of `DB_INSTANCES` that holds each one, which the migrate
   * entry registers in the catalog directory. `service-base` sets it on the migrate task from `db_services` of the
   * data stack; empty registers nothing.
   */
  MIGRATE_SHARD_INSTANCES: shardInstancesSchema,
});

export type ShardDeclarationSettings = z.output<
  typeof shardDeclarationConfigSchema
>;

export const ShardDeclarationConfig =
  new ConfigSection<ShardDeclarationSettings>(
    'shard-declaration',
    shardDeclarationConfigSchema,
  );
