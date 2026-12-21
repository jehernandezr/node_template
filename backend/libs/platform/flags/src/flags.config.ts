import { ConfigSection, envJson } from '@platform/config';
import { z } from 'zod';
import type { FlagRule } from './flag-rule.ts';
import { FlagStoreKind } from './flag-store-kind.enum.ts';

const MAX_PERCENT = 100;

const VARIANT_MAX_LENGTH = 100;

const IdentifierListSchema = z.array(z.string().trim().min(1)).optional();

export const FlagRuleSchema = z.strictObject({
  flag: z.string().trim().min(1),
  enabled: z.boolean(),
  rolloutPercent: z.int().min(0).max(MAX_PERCENT).default(0),
  users: IdentifierListSchema,
  tenants: IdentifierListSchema,
  plans: IdentifierListSchema,
  groups: IdentifierListSchema,
  variant: z.string().trim().min(1).max(VARIANT_MAX_LENGTH).optional(),
}) satisfies z.ZodType<FlagRule, unknown>;

const FlagRulesSchema = envJson(z.array(FlagRuleSchema)).refine(
  (rules) => new Set(rules.map((rule) => rule.flag)).size === rules.length,
  { message: 'FEATURE_FLAGS repeats a flag' },
);

/** `FEATURE_FLAGS` is a JSON list of rules; without it no flag is on. */
export const flagsConfigSchema = z.object({
  FLAGS_STORE: z.enum(FlagStoreKind).default(FlagStoreKind.Config),
  FEATURE_FLAGS: FlagRulesSchema.default([]),
});

export type FlagsSettings = z.output<typeof flagsConfigSchema>;

export const FlagsConfig = new ConfigSection<FlagsSettings>(
  'flags',
  flagsConfigSchema,
);
