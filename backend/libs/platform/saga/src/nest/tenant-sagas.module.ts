import { Module, type DynamicModule } from '@nestjs/common';
import type {
  CallDefinition,
  TenantDirectoryRef,
  TenantDirectoryRefSchema,
  TenantSagas as TenantSagasView,
  TenantSagasSchema,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { SagaStore } from '../saga-store.ts';
import { TenantSagas } from '../tenant-sagas.ts';

/** The list-unsettled call of a service's sagas, from `defineTenantSagasCall`. */
export type TenantSagasCall = CallDefinition<
  typeof TenantDirectoryRefSchema,
  typeof TenantSagasSchema
>;

/**
 * Registers the read-only `<service>.sagas.list-unsettled.v1` call of a service, answered from the `SagaStore`
 * that `SagaModule.forRoot` makes global. Each service has its own call id, so the handler class is built per
 * service.
 */
@Module({})
export class TenantSagasModule {
  /**
   * Registers the list-unsettled call of a service.
   * @param call The call, from `defineTenantSagasCall`.
   * @returns The module.
   */
  static forFeature(call: TenantSagasCall): DynamicModule {
    class ServiceTenantSagas {
      constructor(private readonly sagas: TenantSagas) {}

      async unsettled(
        input: TenantDirectoryRef,
      ): Promise<HandlerResult<TenantSagasView>> {
        return {
          outcome: CallOutcome.success(await this.sagas.unsettled(input)),
        };
      }
    }
    const prototype = ServiceTenantSagas.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'unsettled');
    if (descriptor !== undefined) {
      InternalHandler(call)(prototype, 'unsettled', descriptor);
    }
    return {
      module: TenantSagasModule,
      providers: [
        {
          provide: TenantSagas,
          useFactory: (store: SagaStore) => new TenantSagas(store),
          inject: [SagaStore],
        },
        {
          provide: ServiceTenantSagas,
          useFactory: (sagas: TenantSagas) => new ServiceTenantSagas(sagas),
          inject: [TenantSagas],
        },
      ],
    };
  }
}
