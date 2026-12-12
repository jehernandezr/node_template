import type { Provider } from '@nestjs/common';
import { RpcOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { ContractRegistry } from '../contract/contract-registry.ts';
import type { ContractRegistryOptions } from '../contract/contract-registry-options.ts';
import { JsonSafetyChecker } from '../contract/json-safety-checker.ts';
import { RpcResolver } from '../contract/rpc-resolver.ts';
import { PayloadLimit } from '../contract/payload-limit.ts';
import type { InternalApiModuleOptions } from './internal-api-module-options.ts';
import { INTERNAL_API_OPTIONS } from './internal-api.module-definition.ts';
import { PublishedContracts } from './published-contracts.ts';

/**
 * Providers of the RPC catalogs and of the pieces shared by client and server. The `RpcOutcomeFactory`
 * uses the service's required `FailureClassifier`, with the rules of its adapters: without them a transient
 * database error would be permanent and the server would respond `protocol-violation`.
 */
export class InternalApiContractProviders {
  /**
   * Builds the providers of the contract registry and the outcome classification.
   * @returns The providers.
   */
  static build(): Provider[] {
    return [
      { provide: RpcResolver, useFactory: () => new RpcResolver() },
      { provide: JsonSafetyChecker, useFactory: () => new JsonSafetyChecker() },
      {
        provide: RpcOutcomeFactory,
        useFactory: (failures: FailureClassifier) =>
          new RpcOutcomeFactory(failures),
        inject: [FailureClassifier],
      },
      {
        provide: PayloadLimit,
        useFactory: (options: InternalApiModuleOptions) =>
          new PayloadLimit(options.maxPayloadBytes),
        inject: [INTERNAL_API_OPTIONS],
      },
      {
        provide: ContractRegistry,
        useFactory: (
          options: InternalApiModuleOptions,
          resolver: RpcResolver,
          jsonSafety: JsonSafetyChecker,
        ) =>
          InternalApiContractProviders.registryOf(
            new ContractRegistry(
              { resolver, jsonSafety },
              InternalApiContractProviders.registryOptions(options),
            ),
            [...options.rpcs, ...(options.remoteRpcs ?? [])],
          ),
        inject: [INTERNAL_API_OPTIONS, RpcResolver, JsonSafetyChecker],
      },
      {
        provide: PublishedContracts,
        useFactory: (
          options: InternalApiModuleOptions,
          resolver: RpcResolver,
          jsonSafety: JsonSafetyChecker,
        ) =>
          InternalApiContractProviders.registryOf(
            new PublishedContracts(
              { resolver, jsonSafety },
              InternalApiContractProviders.registryOptions(options),
            ),
            options.rpcs,
          ),
        inject: [INTERNAL_API_OPTIONS, RpcResolver, JsonSafetyChecker],
      },
    ];
  }

  private static registryOptions(
    options: InternalApiModuleOptions,
  ): ContractRegistryOptions {
    return options.maxCallBudgetMs === undefined
      ? {}
      : { maxCallBudgetMs: options.maxCallBudgetMs };
  }

  /** An invalid registry makes the service startup fail. */
  private static registryOf<R extends ContractRegistry>(
    registry: R,
    rpcs: InternalApiModuleOptions['rpcs'],
  ): R {
    registry.register(...rpcs);
    registry.assertValid();
    return registry;
  }
}
