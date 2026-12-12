import { ContainerRuntime } from '@platform/kernel/test-utils';
import { SagaTestDatabase } from './utils/saga-test-database.ts';
import { TypeOrmSagaDirectory } from '../typeorm-saga-directory.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

const ENTRY = {
  sagaId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f01',
  type: 'identity.tenant-onboarding',
  tenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01',
  requestedBy: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01',
};

runtime.describeIfAvailable('TypeOrmSagaDirectory over PostgreSQL', () => {
  const database = new SagaTestDatabase();
  let directory: TypeOrmSagaDirectory;

  beforeAll(async () => {
    await database.db.start();
    await database.db.migrate();
    directory = new TypeOrmSagaDirectory(database.db.catalog);
  });

  afterAll(async () => {
    await database.db.stop();
  });

  it('finds a recorded saga by its id', async () => {
    await directory.record(ENTRY);

    await expect(directory.find(ENTRY.sagaId)).resolves.toEqual(ENTRY);
  });

  it('keeps the first entry when the same saga is recorded again', async () => {
    await directory.record(ENTRY);
    await directory.record({
      ...ENTRY,
      requestedBy: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b02',
    });

    await expect(directory.find(ENTRY.sagaId)).resolves.toEqual(ENTRY);
  });

  it('answers undefined for a saga it never recorded', async () => {
    await expect(
      directory.find('0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f99'),
    ).resolves.toBeNull();
  });
});
