import type { DatabaseSetDefinition } from '../../../model/database-set-definition.ts';
import { PlatformPersistenceMigrations } from '../../../migrations/platform-persistence-migrations.ts';
import { ProbeEntity } from './probe.entity.ts';

/**
 * Sample definition of the `migration-generate` target. It does not include the `probes` table migration,
 * so the generator creates it as a pending change.
 */
const definition: DatabaseSetDefinition = {
  entities: [ProbeEntity],
  migrations: [...PlatformPersistenceMigrations.shard],
};

export default definition;
