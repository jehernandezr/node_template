import { Injectable } from '@nestjs/common';
import { SagaHomeTenant } from '../../saga/saga-home-tenant.ts';
import { SagaPostgresModule } from '../saga-postgres.module.ts';
import { TypeOrmSagaDirectory } from '../../saga/typeorm-saga-directory.ts';
import { TypeOrmSagaStore } from '../../saga/typeorm-saga-store.ts';

/** Home tenant read from a fixed id. */
@Injectable()
class FixedHomeTenant extends SagaHomeTenant {
  readonly tenantId = '0193f1c2-0000-7000-8000-0000000000a2';
}

/** A dependency of the home tenant. */
class HomeTenantSource {}

describe('SagaPostgresModule', () => {
  it('provides the home tenant class and its dependencies with withHomeTenant', () => {
    const module = SagaPostgresModule.withHomeTenant(FixedHomeTenant, [
      HomeTenantSource,
    ]);

    expect(module.module).toBe(SagaPostgresModule);
    expect(module.providers).toEqual([
      HomeTenantSource,
      { provide: SagaHomeTenant, useClass: FixedHomeTenant },
    ]);
  });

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
