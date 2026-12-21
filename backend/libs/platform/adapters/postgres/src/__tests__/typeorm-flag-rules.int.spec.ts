import { runFlagRulesContract } from '@platform/flags/test-utils';
import { ContainerRuntime, FixedClock } from '@platform/kernel/test-utils';
import { TypeOrmFlagRules } from '../stores/typeorm-flag-rules.ts';
import { PlatformTestDatabase } from './utils/index.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TypeOrmFlagRules over PostgreSQL', () => {
  const database = new PlatformTestDatabase();

  beforeAll(async () => {
    await database.start();
  });

  afterAll(async () => {
    await database.stop();
  });

  beforeEach(async () => {
    await database.truncateAll();
  });

  runFlagRulesContract(
    'TypeOrmFlagRules',
    () => new TypeOrmFlagRules(database.catalogManagers, new FixedClock()),
  );
});
