import { z } from 'zod';
import { FeatureFlagLimits } from '../constants/feature-flags.constants.ts';
import {
  FeatureFlagChange,
  FeatureFlagSource,
} from '../enums/feature-flag.enum.ts';
import type {
  FeatureFlagSetting,
  FeatureFlagChangeResult,
  FeatureFlagList,
  FeatureFlagRef,
  FeatureFlagRule,
} from '../types/feature-flags.type.ts';

const FlagNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(FeatureFlagLimits.flagMaxLength);

const TargetsSchema = z
  .array(z.string().trim().min(1).max(FeatureFlagLimits.targetMaxLength))
  .max(FeatureFlagLimits.maxTargets);

const ruleShape = {
  flag: FlagNameSchema,
  enabled: z.boolean(),
  rolloutPercent: z
    .number()
    .int()
    .min(0)
    .max(FeatureFlagLimits.maxRolloutPercent),
  users: TargetsSchema,
  tenants: TargetsSchema,
  plans: TargetsSchema,
  groups: TargetsSchema,
  variant: z
    .string()
    .trim()
    .min(1)
    .max(FeatureFlagLimits.variantMaxLength)
    .nullable(),
};

export const FeatureFlagRuleSchema = z
  .strictObject(ruleShape)
  .describe(
    'The rule of a feature flag: on or off, rollout, the users, tenants, plans and groups it names, and its variant.',
  ) satisfies z.ZodType<FeatureFlagRule>;

export const FeatureFlagSettingSchema = z
  .strictObject({ ...ruleShape, source: z.enum(FeatureFlagSource) })
  .describe(
    'A feature flag rule of a service and where it comes from.',
  ) satisfies z.ZodType<FeatureFlagSetting>;

export const FeatureFlagListSchema = z
  .strictObject({
    editable: z.boolean(),
    flags: z
      .array(FeatureFlagSettingSchema)
      .max(FeatureFlagLimits.maxRules * 2),
  })
  .describe(
    'The feature flag rules of a service, by flag, and whether an operator can change them.',
  ) satisfies z.ZodType<FeatureFlagList>;

export const FeatureFlagRefSchema = z
  .strictObject({ flag: FlagNameSchema })
  .describe(
    'A feature flag of a service, by name.',
  ) satisfies z.ZodType<FeatureFlagRef>;

export const FeatureFlagChangeResultSchema = z
  .strictObject({ flag: FlagNameSchema, change: z.enum(FeatureFlagChange) })
  .describe(
    'What storing or removing a feature flag rule did.',
  ) satisfies z.ZodType<FeatureFlagChangeResult>;
