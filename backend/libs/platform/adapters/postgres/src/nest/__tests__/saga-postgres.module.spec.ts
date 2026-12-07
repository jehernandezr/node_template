import { SagaPostgresModule } from '../saga-postgres.module.ts';
import { ShardedSagaScopes } from '../../saga/sharded-saga-scopes.ts';
import { TypeOrmSagaDirectory } from '../../saga/typeorm-saga-directory.ts';
import { TypeOrmSagaStore } from '../../saga/typeorm-saga-store.ts';

describe('SagaPostgresModule', () => {
  it('exports the store, the saga scopes and the saga directory', () => {
    const exported: unknown[] = Reflect.getMetadata(
      'exports',
      SagaPostgresModule,
    );

    expect(exported).toEqual(
      expect.arrayContaining([
        TypeOrmSagaStore,
        ShardedSagaScopes,
        TypeOrmSagaDirectory,
      ]),
    );
    expect(exported).toHaveLength(3);
  });

  it('is global, like SagaModule', () => {
    expect(Reflect.getMetadata('__module:global__', SagaPostgresModule)).toBe(
      true,
    );
  });
});
