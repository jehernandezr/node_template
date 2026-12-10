import { SagaPostgresModule } from '../saga-postgres.module.ts';
import { TypeOrmSagaDirectory } from '../../saga/typeorm-saga-directory.ts';
import { TypeOrmSagaStore } from '../../saga/typeorm-saga-store.ts';

describe('SagaPostgresModule', () => {
  it('exports the store and the saga directory', () => {
    const exported: unknown[] = Reflect.getMetadata(
      'exports',
      SagaPostgresModule,
    );

    expect(exported).toEqual(
      expect.arrayContaining([TypeOrmSagaStore, TypeOrmSagaDirectory]),
    );
    expect(exported).toHaveLength(2);
  });

  it('is global, like SagaModule', () => {
    expect(Reflect.getMetadata('__module:global__', SagaPostgresModule)).toBe(
      true,
    );
  });
});
