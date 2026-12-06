import type { Provider } from '@nestjs/common';
import { CallOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { ContractRegistry } from '../contract/contract-registry.js';
import type { ContractRegistryOptions } from '../contract/contract-registry-options.js';
import { JsonSafetyChecker } from '../contract/json-safety-checker.js';
import { CallResolver } from '../contract/call-resolver.js';
import { PayloadLimit } from '../contract/payload-limit.js';
import type { InternalApiModuleOptions } from './internal-api-module-options.js';
import { INTERNAL_API_OPTIONS } from './internal-api.module-definition.js';
import { PublishedContracts } from './published-contracts.js';

/**
 * Providers of the call catalogs and of the pieces shared by client and server. The `CallOutcomeFactory`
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
      { provide: CallResolver, useFactory: () => new CallResolver() },
      { provide: JsonSafetyChecker, useFactory: () => new JsonSafetyChecker() },
      {
        provide: CallOutcomeFactory,
        useFactory: (failures: FailureClassifier) =>
          new CallOutcomeFactory(failures),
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
          resolver: CallResolver,
          jsonSafety: JsonSafetyChecker,
        ) =>
          InternalApiContractProviders.registryOf(
            new ContractRegistry(
              { resolver, jsonSafety },
              InternalApiContractProviders.registryOptions(options),
            ),
            [...options.calls, ...(options.remoteCalls ?? [])],
          ),
        inject: [INTERNAL_API_OPTIONS, CallResolver, JsonSafetyChecker],
      },
      {
        provide: PublishedContracts,
        useFactory: (
          options: InternalApiModuleOptions,
          resolver: CallResolver,
          jsonSafety: JsonSafetyChecker,
        ) =>
          InternalApiContractProviders.registryOf(
            new PublishedContracts(
              { resolver, jsonSafety },
              InternalApiContractProviders.registryOptions(options),
            ),
            options.calls,
          ),
        inject: [INTERNAL_API_OPTIONS, CallResolver, JsonSafetyChecker],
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
    calls: InternalApiModuleOptions['calls'],
  ): R {
    registry.register(...calls);
    registry.assertValid();
    return registry;
  }
}
