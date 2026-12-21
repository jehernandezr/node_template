import { z } from 'zod';
import { IdentityLimits } from '@contracts/identity';
import {
  FeatureFlagLimits,
  FeatureFlagRuleSchema,
  FeatureFlagSettingSchema,
} from '@contracts/platform';
import type {
  PutServiceFlagRequest,
  RemoveServiceFlagRequest,
  ServiceFeatureFlags,
  ServiceFlagsRequest,
} from '../types/feature-flags.type.ts';
import { ServiceNameSchema } from './company-console.schema.ts';

const ReasonSchema = z
  .string()
  .trim()
  .min(1)
  .max(IdentityLimits.reasonMaxLength);

export const ServiceFeatureFlagsSchema = z
  .strictObject({
    service: ServiceNameSchema,
    editable: z.boolean(),
    flags: z
      .array(FeatureFlagSettingSchema)
      .max(FeatureFlagLimits.maxRules * 2),
  })
  .describe(
    'The feature flag rules of one service and whether an operator can change them.',
  ) satisfies z.ZodType<ServiceFeatureFlags>;

export const ServiceFlagsRequestSchema = z
  .strictObject({ service: ServiceNameSchema })
  .describe(
    'The service whose feature flags to read.',
  ) satisfies z.ZodType<ServiceFlagsRequest>;

export const PutServiceFlagRequestSchema = FeatureFlagRuleSchema.extend({
  service: ServiceNameSchema,
  reason: ReasonSchema,
}).describe(
  'The rule to store for a feature flag of a service and why.',
) satisfies z.ZodType<PutServiceFlagRequest>;

export const RemoveServiceFlagRequestSchema = z
  .strictObject({
    service: ServiceNameSchema,
    flag: FeatureFlagRuleSchema.shape.flag,
    reason: ReasonSchema,
  })
  .describe(
    'The stored feature flag rule to remove from a service and why.',
  ) satisfies z.ZodType<RemoveServiceFlagRequest>;
