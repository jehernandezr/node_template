import { Module, type DynamicModule } from '@nestjs/common';
import {
  FeatureFlagChange,
  FeatureFlagSource,
  defineFeatureFlagRpcs,
  type FeatureFlagSetting,
  type FeatureFlagChangeResult,
  type FeatureFlagList,
  type FeatureFlagRef,
  type FeatureFlagRule,
  type RpcDefinition,
  type ServiceContract,
} from '@contracts/platform';
import {
  DatabaseFlagStore,
  FlagRules,
  FlagStore,
  type FlagRule,
} from '@platform/flags';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';

/**
 * Answers the `<service>.flags.{list,put,remove}.v1` calls of a service from its `FlagStore`, when its contract
 * declares them with `defineFeatureFlagRpcs`. Only a service with `FLAGS_STORE=database` stores and removes rules;
 * any other answers `read_only`. A contract without the calls registers nothing.
 */
@Module({})
export class FeatureFlagRpcsModule {
  /**
   * Registers the flag RPCs the contract declares.
   * @param contract Contract of the service.
   * @returns The module.
   */
  static forContract(contract: ServiceContract): DynamicModule {
    const declared = new Set(
      Object.values(contract.rpcs).map((rpc: RpcDefinition) => rpc.id),
    );
    const rpcs = defineFeatureFlagRpcs(contract.service);
    if (!Object.values(rpcs).every((rpc) => declared.has(rpc.id))) {
      return { module: FeatureFlagRpcsModule };
    }

    class ServiceFeatureFlagRpcs {
      constructor(private readonly store: FlagStore) {}

      async list(): Promise<HandlerResult<FeatureFlagList>> {
        const store = this.store;
        if (!(store instanceof DatabaseFlagStore)) {
          const rules = await store.rules();
          return {
            outcome: RpcOutcome.success({
              editable: false,
              flags: FeatureFlagRpcsModule.sorted(
                rules.map((rule) =>
                  FeatureFlagRpcsModule.view(
                    rule,
                    FeatureFlagSource.Configured,
                  ),
                ),
              ),
            }),
          };
        }
        const stored = await store.storedRules();
        const named = new Set(stored.map((rule) => rule.flag));
        return {
          outcome: RpcOutcome.success({
            editable: true,
            flags: FeatureFlagRpcsModule.sorted([
              ...store
                .defaultRules()
                .filter((rule) => !named.has(rule.flag))
                .map((rule) =>
                  FeatureFlagRpcsModule.view(
                    rule,
                    FeatureFlagSource.Configured,
                  ),
                ),
              ...stored.map((rule) =>
                FeatureFlagRpcsModule.view(rule, FeatureFlagSource.Stored),
              ),
            ]),
          }),
        };
      }

      async put(
        input: FeatureFlagRule,
      ): Promise<HandlerResult<FeatureFlagChangeResult>> {
        return {
          outcome: RpcOutcome.success({
            flag: input.flag,
            change: await this.save(input),
          }),
        };
      }

      async remove(
        input: FeatureFlagRef,
      ): Promise<HandlerResult<FeatureFlagChangeResult>> {
        const store = this.store;
        let change = FeatureFlagChange.ReadOnly;
        if (store instanceof DatabaseFlagStore) {
          change = (await store.remove(input.flag))
            ? FeatureFlagChange.Removed
            : FeatureFlagChange.NotFound;
        }
        return { outcome: RpcOutcome.success({ flag: input.flag, change }) };
      }

      private async save(input: FeatureFlagRule): Promise<FeatureFlagChange> {
        const store = this.store;
        if (!(store instanceof DatabaseFlagStore)) {
          return FeatureFlagChange.ReadOnly;
        }
        const stored = await store.storedRules();
        if (
          !stored.some((rule) => rule.flag === input.flag) &&
          stored.length >= FlagRules.MAX_RULES
        ) {
          return FeatureFlagChange.LimitReached;
        }
        await store.put(FeatureFlagRpcsModule.rule(input));
        return FeatureFlagChange.Saved;
      }
    }

    const prototype = ServiceFeatureFlagRpcs.prototype;
    for (const [method, rpc] of [
      ['list', rpcs.featureFlagsList],
      ['put', rpcs.featureFlagPut],
      ['remove', rpcs.featureFlagRemove],
    ] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      if (descriptor !== undefined) {
        InternalHandler(rpc)(prototype, method, descriptor);
      }
    }
    return {
      module: FeatureFlagRpcsModule,
      providers: [
        {
          provide: ServiceFeatureFlagRpcs,
          useFactory: (store: FlagStore) => new ServiceFeatureFlagRpcs(store),
          inject: [FlagStore],
        },
      ],
    };
  }

  private static view(
    rule: FlagRule,
    source: FeatureFlagSource,
  ): FeatureFlagSetting {
    return {
      flag: rule.flag,
      enabled: rule.enabled,
      rolloutPercent: rule.rolloutPercent,
      users: [...(rule.users ?? [])],
      tenants: [...(rule.tenants ?? [])],
      plans: [...(rule.plans ?? [])],
      groups: [...(rule.groups ?? [])],
      variant: rule.variant ?? null,
      source,
    };
  }

  private static rule(input: FeatureFlagRule): FlagRule {
    return {
      flag: input.flag,
      enabled: input.enabled,
      rolloutPercent: input.rolloutPercent,
      ...(input.users.length > 0 ? { users: input.users } : {}),
      ...(input.tenants.length > 0 ? { tenants: input.tenants } : {}),
      ...(input.plans.length > 0 ? { plans: input.plans } : {}),
      ...(input.groups.length > 0 ? { groups: input.groups } : {}),
      ...(input.variant === null ? {} : { variant: input.variant }),
    };
  }

  private static sorted(flags: FeatureFlagSetting[]): FeatureFlagSetting[] {
    return flags.sort((a, b) => a.flag.localeCompare(b.flag));
  }
}
