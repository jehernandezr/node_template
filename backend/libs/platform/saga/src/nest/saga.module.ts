import {
  type Abstract,
  ConfigurableModuleBuilder,
  type ConfigurableModuleAsyncOptions,
  type DynamicModule,
  Module,
  type OnApplicationBootstrap,
  type Type,
} from '@nestjs/common';
import type { RandomSource } from '@platform/kernel';
import type { CallInvoker } from '../call-invoker.ts';
import type { Saga } from '../saga.ts';
import { SagaDirectory } from '../saga-directory.ts';
import { SagaError, SagaErrorCode } from '../saga-error.ts';
import { SagaManager } from '../saga-manager.ts';
import { SagaRecoveryJob } from '../saga-recovery-job.ts';
import { SagaRetentionJob } from '../saga-retention-job.ts';
import type { SagaSettingsInput } from '../saga-settings.ts';
import { SagaStore } from '../saga-store.ts';
import { SagaProviders } from './saga.providers.ts';

/** Options of `SagaModule.forRootAsync`, without the adapters. */
export type SagaModuleAsyncOptions =
  ConfigurableModuleAsyncOptions<SagaModuleOptions>;

export const {
  ConfigurableModuleClass: SagaModuleClass,
  MODULE_OPTIONS_TOKEN: SAGA_MODULE_OPTIONS,
} = new ConfigurableModuleBuilder<SagaModuleOptions>()
  .setClassMethodName('forRoot')
  .build();

/**
 * Adapters of `SagaModule`. They are passed as a type, not as an instance, and are fixed
 * when composing the module: they are the same in `forRoot` and in `forRootAsync`.
 */
export interface SagaModuleExtras {
  /**
   * Required: store of the instances, for example `TypeOrmSagaStore`. It is
   * optional in the type so that `SagaModule` throws a clear error if it is missing.
   */
  readonly store?: Type<SagaStore> | Abstract<SagaStore>;
  /**
   * How calls are called. By default, `InternalClientInvoker` on
   * the `InternalClient` of `@platform/internal-api`, which `InternalApiModule` must provide.
   */
  readonly invoker?: Type<CallInvoker> | Abstract<CallInvoker>;
  /** Source of randomness for the lease tokens and the retry wait. By default, the global one of `KernelModule`. */
  readonly random?: Type<RandomSource> | Abstract<RandomSource>;
  /**
   * Catalog directory of the sagas someone queries by their id, for example `TypeOrmSagaDirectory`. With it a start with
   * `requestedBy` is recorded, so its requester can follow it with `SagaManager.view`.
   */
  readonly directory?: Type<SagaDirectory> | Abstract<SagaDirectory>;
}

/**
 * `SagaModule` options that can come from configuration. All of them are
 * optional: the default owner is a new id and the rest take the values of `SagaSettings`.
 */
export type SagaModuleOptions = Omit<SagaSettingsInput, 'owner'> & {
  /** Identity of this process. By default, a new UUIDv7 at startup. */
  readonly owner?: string;
};

/**
 * Saga wiring. Provides `SagaManager` (what a use case injects), `SagaStore` (to query the state of an instance) and
 * the recovery and retention jobs, which `SchedulingModule` discovers without this module importing it. It is global
 * so that use cases inject `SagaManager` without importing it, and it seals the manager at bootstrap, so an invalid
 * saga brings down the startup.
 *
 * The normal case is to start the saga after the use case commit. If it is
 * started inside an open transaction, the instance is created with it and
 * the steps run after the commit: if the transaction is rolled back, the saga does not
 * exist, and if the run fails after the commit, `SagaRecoveryJob` resumes it.
 *
 * ```ts
 * @Module({
 *   imports: [
 *     SagaPostgresModule,
 *     SagaModule.forRoot({ store: TypeOrmSagaStore, directory: TypeOrmSagaDirectory }),
 *     SagaModule.forFeature([CreateTenantSaga]),
 *   ],
 * })
 * export class OnboardingModule {}
 *
 * class CreateTenant {
 *   constructor(private readonly sagas: SagaManager) {}
 *
 *   async execute(state: TenantState, requestedBy: string): Promise<void> {
 *     await this.sagas.start(CreateTenantSaga, { state, requestedBy });
 *   }
 * }
 * ```
 *
 * `forRoot` and `forRootAsync` require `store`.
 */
@Module({})
export class SagaModule
  extends SagaModuleClass
  implements OnApplicationBootstrap
{
  /**
   * @param sagas The manager the feature modules register their sagas in.
   */
  constructor(private readonly sagas: SagaManager) {
    super();
  }

  /** Compiles and validates every registered saga. */
  onApplicationBootstrap(): void {
    this.sagas.seal();
  }

  static override forRoot(
    options: SagaModuleOptions & SagaModuleExtras,
  ): DynamicModule {
    return SagaModule.complete(super.forRoot(options), options);
  }

  static override forRootAsync(
    options: SagaModuleAsyncOptions & SagaModuleExtras,
  ): DynamicModule {
    return SagaModule.complete(super.forRootAsync(options), options);
  }

  /**
   * Registers the sagas of a module. Each call uses its own symbol, so two `forFeature` calls do not collide. Requires
   * `forRoot` in the application.
   * @param sagas Saga classes.
   * @returns The module.
   */
  static forFeature(sagas: readonly Type<Saga>[]): DynamicModule {
    return {
      module: SagaModule,
      providers: [
        ...sagas,
        {
          provide: Symbol('SagaFeature'),
          useFactory: (manager: SagaManager, ...instances: Saga[]): boolean => {
            manager.register(...instances);
            return true;
          },
          inject: [SagaManager, ...sagas],
        },
      ],
    };
  }

  /** @throws SagaError `InvalidConfiguration` when the store is missing. */
  private static complete(
    base: DynamicModule,
    extras: SagaModuleExtras,
  ): DynamicModule {
    if (extras.store === undefined) {
      throw new SagaError(
        SagaErrorCode.InvalidConfiguration,
        'SagaModule needs a store, for example TypeOrmSagaStore',
        { details: { option: 'store' } },
      );
    }
    return {
      ...base,
      global: true,
      imports: [...(base.imports ?? [])],
      providers: [...(base.providers ?? []), ...SagaProviders.build(extras)],
      exports: [
        SagaManager,
        SagaStore,
        SagaRecoveryJob,
        SagaRetentionJob,
        ...(extras.directory === undefined ? [] : [SagaDirectory]),
      ],
    };
  }
}
