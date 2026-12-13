import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SystemClock } from '@platform/kernel';
import {
  ContainerRuntime,
  SharedTestServers,
  type SharedPostgres,
} from '@platform/kernel/test-utils';
import { MigrationGenerator } from '../migration-generator.ts';
import type { MigrationGenerateRequest } from '../model/migration-generate-request.ts';
import type { DatabaseSetDefinition } from '../model/database-set-definition.ts';
import { MigrationSourceRenderer } from '../migration-source-renderer.ts';
import { PlatformPersistenceMigrations } from '../migrations/platform-persistence-migrations.ts';
import { ProbeDatabaseSets } from './utils/samples/probe-database-sets.ts';
import { ProbeEntity } from './utils/samples/probe.entity.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('MigrationGenerator against PostgreSQL', () => {
  let server: SharedPostgres;
  let outputDir: string;
  let generator: MigrationGenerator;

  beforeAll(async () => {
    server = new SharedTestServers(process.env).postgres();
    outputDir = await mkdtemp(join(tmpdir(), 'migration-'));
    generator = new MigrationGenerator(
      new SystemClock(),
      new MigrationSourceRenderer(),
    );
  });

  afterAll(async () => {
    await rm(outputDir, { recursive: true, force: true });
  });

  function requestFor(
    definition: DatabaseSetDefinition,
  ): MigrationGenerateRequest {
    return {
      name: 'CreateProbes',
      outputDir,
      definition,
      server: {
        host: server.host,
        port: server.port,
      },
      user: server.username,
      password: server.password,
    };
  }

  it('writes a migration that creates the table of an entity without migrations', async () => {
    const path = await generator.generate(
      requestFor({
        entities: [ProbeEntity],
        migrations: [...PlatformPersistenceMigrations.shard],
      }),
    );

    const source = await readFile(path ?? '', 'utf8');

    expect(source).toContain('CREATE TABLE "probes"');
    expect(source).toContain('implements MigrationInterface');
  });

  it('returns null when the migrations already cover the entities', async () => {
    const path = await generator.generate(requestFor(ProbeDatabaseSets.shard));

    expect(path).toBeNull();
  });
});
