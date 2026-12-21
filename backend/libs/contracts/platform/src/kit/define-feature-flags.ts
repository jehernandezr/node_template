import { FeatureFlagLimits } from '../constants/feature-flags.constants.ts';
import { Compensation } from '../enums/compensation.enum.ts';
import { EmptySchema } from '../schemas/empty.schema.ts';
import {
  FeatureFlagChangeResultSchema,
  FeatureFlagListSchema,
  FeatureFlagRefSchema,
  FeatureFlagRuleSchema,
} from '../schemas/feature-flags.schema.ts';
import { defineRpc, type RpcDefinition } from './define-rpc.ts';

/** The feature flag RPCs of a service, with the keys its contract uses. */
export interface FeatureFlagRpcs {
  readonly featureFlagsList: RpcDefinition<
    typeof EmptySchema,
    typeof FeatureFlagListSchema
  >;
  readonly featureFlagPut: RpcDefinition<
    typeof FeatureFlagRuleSchema,
    typeof FeatureFlagChangeResultSchema
  >;
  readonly featureFlagRemove: RpcDefinition<
    typeof FeatureFlagRefSchema,
    typeof FeatureFlagChangeResultSchema
  >;
}

/**
 * Declares the `<service>.flags.{list,put,remove}.v1` calls that the `@platform/service` runtime answers in every
 * service from its `FlagStore`. The ids are built from the service name and the `<S>Rpc` enum of each contract must
 * repeat them.
 * @param service Service name.
 * @returns The RPCs.
 */
export function defineFeatureFlagRpcs(service: string): FeatureFlagRpcs {
  const id = (call: string) => `${service}.flags.${call}.v1`;
  const compensationReason =
    'An operator sets the rule again or removes it; the previous rule is in the operator log.';
  return {
    featureFlagsList: defineRpc({
      id: id('list'),
      input: EmptySchema,
      output: FeatureFlagListSchema,
      idempotent: true,
      mutating: false,
      timeoutMs: FeatureFlagLimits.readTimeoutMs,
      description: `Lists the feature flag rules of ${service}, configured and stored.`,
    }),
    featureFlagPut: defineRpc({
      id: id('put'),
      input: FeatureFlagRuleSchema,
      output: FeatureFlagChangeResultSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason,
      timeoutMs: FeatureFlagLimits.writeTimeoutMs,
      description: `Stores the rule of a feature flag of ${service}, replacing the stored or configured one.`,
    }),
    featureFlagRemove: defineRpc({
      id: id('remove'),
      input: FeatureFlagRefSchema,
      output: FeatureFlagChangeResultSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason,
      timeoutMs: FeatureFlagLimits.writeTimeoutMs,
      description: `Removes the stored rule of a feature flag of ${service}; its configured rule, if any, applies again.`,
    }),
  };
}
