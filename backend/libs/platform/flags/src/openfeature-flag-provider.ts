import {
  FlagNotFoundError,
  ParseError,
  StandardResolutionReasons,
  TargetingKeyMissingError,
  TypeMismatchError,
  type EvaluationContext,
  type JsonValue,
  type Provider,
  type ResolutionDetails,
} from '@openfeature/server-sdk';
import type { FlagContext } from './flag-context.ts';
import { FlagEvaluator } from './flag-evaluator.ts';
import type { FlagRule } from './flag-rule.ts';
import type { FlagStore } from './flag-store.ts';

/** Turns the `variant` of a rule into the type a client asked for, or throws a typed OpenFeature error. */
type VariantReader<T> = (variant: string) => T;

/**
 * OpenFeature provider over the `FlagStore` of the service, so code and libraries that speak OpenFeature read the
 * same rules as `FlagEvaluator`. The context names the user in `targetingKey` and the tenant in `tenantId`, with
 * `plan` and `groups` when known. A boolean is whether the rule applies; a string, number or object is the rule's
 * `variant` while the rule applies, and the client's default otherwise.
 */
export class OpenFeatureFlagProvider implements Provider {
  /** Name of the provider in the OpenFeature metadata. */
  static readonly NAME = 'platform-flags';

  readonly metadata = { name: OpenFeatureFlagProvider.NAME } as const;
  readonly runsOn = 'server';

  /**
   * @param store Rules of the flags.
   */
  constructor(private readonly store: FlagStore) {}

  /**
   * Resolves whether a flag is on.
   * @param flagKey Flag name.
   * @param _defaultValue Unused: a flag with a rule is always on or off.
   * @param context User, tenant, plan and groups.
   * @returns The value and why.
   */
  async resolveBooleanEvaluation(
    flagKey: string,
    _defaultValue: boolean,
    context: EvaluationContext,
  ): Promise<ResolutionDetails<boolean>> {
    const rule = await this.ruleOf(flagKey);
    const target = OpenFeatureFlagProvider.contextOf(context);
    if (!rule.enabled) {
      return { value: false, reason: StandardResolutionReasons.DISABLED };
    }
    if (FlagEvaluator.isTargeted(rule, target)) {
      return { value: true, reason: StandardResolutionReasons.TARGETING_MATCH };
    }
    return {
      value: FlagEvaluator.appliesTo(rule, target),
      reason: StandardResolutionReasons.SPLIT,
    };
  }

  /**
   * Resolves the text value of a flag.
   * @param flagKey Flag name.
   * @param defaultValue Value while the rule does not apply.
   * @param context User, tenant, plan and groups.
   * @returns The value and why.
   */
  resolveStringEvaluation(
    flagKey: string,
    defaultValue: string,
    context: EvaluationContext,
  ): Promise<ResolutionDetails<string>> {
    return this.resolveVariant(
      flagKey,
      defaultValue,
      context,
      (variant) => variant,
    );
  }

  /**
   * Resolves the numeric value of a flag.
   * @param flagKey Flag name.
   * @param defaultValue Value while the rule does not apply.
   * @param context User, tenant, plan and groups.
   * @returns The value and why.
   * @throws TypeMismatchError when the variant is not a number.
   */
  resolveNumberEvaluation(
    flagKey: string,
    defaultValue: number,
    context: EvaluationContext,
  ): Promise<ResolutionDetails<number>> {
    return this.resolveVariant(flagKey, defaultValue, context, (variant) => {
      const value = Number(variant);
      if (variant.trim() === '' || !Number.isFinite(value)) {
        throw new TypeMismatchError(`${flagKey} is not a number`);
      }
      return value;
    });
  }

  /**
   * Resolves the JSON value of a flag.
   * @param flagKey Flag name.
   * @param defaultValue Value while the rule does not apply.
   * @param context User, tenant, plan and groups.
   * @returns The value and why.
   * @throws ParseError when the variant is not JSON.
   */
  resolveObjectEvaluation<T extends JsonValue>(
    flagKey: string,
    defaultValue: T,
    context: EvaluationContext,
  ): Promise<ResolutionDetails<T>> {
    return this.resolveVariant(flagKey, defaultValue, context, (variant) => {
      try {
        return JSON.parse(variant) as T;
      } catch {
        throw new ParseError(`${flagKey} is not JSON`);
      }
    });
  }

  private async resolveVariant<T>(
    flagKey: string,
    defaultValue: T,
    context: EvaluationContext,
    read: VariantReader<T>,
  ): Promise<ResolutionDetails<T>> {
    const rule = await this.ruleOf(flagKey);
    const target = OpenFeatureFlagProvider.contextOf(context);
    if (!FlagEvaluator.appliesTo(rule, target)) {
      return {
        value: defaultValue,
        reason: rule.enabled
          ? StandardResolutionReasons.DEFAULT
          : StandardResolutionReasons.DISABLED,
      };
    }
    if (rule.variant === undefined) {
      return { value: defaultValue, reason: StandardResolutionReasons.DEFAULT };
    }
    return {
      value: read(rule.variant),
      variant: rule.variant,
      reason: FlagEvaluator.isTargeted(rule, target)
        ? StandardResolutionReasons.TARGETING_MATCH
        : StandardResolutionReasons.SPLIT,
    };
  }

  private async ruleOf(flagKey: string): Promise<FlagRule> {
    const rule = (await this.store.rules()).find(
      (candidate) => candidate.flag === flagKey,
    );
    if (rule === undefined) {
      throw new FlagNotFoundError(`${flagKey} has no rule`);
    }
    return rule;
  }

  private static contextOf(context: EvaluationContext): FlagContext {
    const { targetingKey, tenantId, plan, groups } = context;
    if (targetingKey === undefined || targetingKey === '') {
      throw new TargetingKeyMissingError('targetingKey names no user');
    }
    return {
      userId: targetingKey,
      tenantId: typeof tenantId === 'string' ? tenantId : '',
      ...(typeof plan === 'string' ? { plan } : {}),
      ...(Array.isArray(groups)
        ? {
            groups: groups.filter(
              (group): group is string => typeof group === 'string',
            ),
          }
        : {}),
    };
  }
}
