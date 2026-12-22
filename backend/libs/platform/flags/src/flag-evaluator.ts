import type { FlagContext } from './flag-context.ts';
import type { FlagRule } from './flag-rule.ts';
import { FlagStore } from './flag-store.ts';
import { RolloutBucket } from './rollout-bucket.ts';

/** Decides which flags are on for a context. */
export class FlagEvaluator {
  constructor(private readonly store: FlagStore) {}

  /**
   * Lists the flags enabled for a user and tenant.
   * @param context User, tenant, groups and plan.
   * @returns The enabled flag names.
   */
  async enabledFlags(context: FlagContext): Promise<readonly string[]> {
    const rules = await this.store.rules();
    return rules
      .filter((rule) => FlagEvaluator.appliesTo(rule, context))
      .map((rule) => rule.flag);
  }

  /**
   * Tells whether one flag is enabled for a user and tenant.
   * @param flag Flag name.
   * @param context User, tenant, groups and plan.
   * @returns `true` when enabled.
   */
  async isEnabled(flag: string, context: FlagContext): Promise<boolean> {
    return (await this.enabledFlags(context)).includes(flag);
  }

  /**
   * Tells whether a rule turns its flag on for a context.
   * @param rule Rule of the flag.
   * @param context User, tenant, groups and plan.
   * @returns `true` when on.
   */
  static appliesTo(rule: FlagRule, context: FlagContext): boolean {
    if (!rule.enabled) {
      return false;
    }
    return (
      FlagEvaluator.isTargeted(rule, context) ||
      FlagEvaluator.inRollout(rule, context)
    );
  }

  /**
   * Tells whether a context is one of the explicit targets of a rule.
   * @param rule Rule of the flag.
   * @param context User, tenant, groups and plan.
   * @returns `true` when the user, tenant, plan or a group is named.
   */
  static isTargeted(rule: FlagRule, context: FlagContext): boolean {
    const groups = context.groups ?? [];
    return (
      (rule.users?.includes(context.userId) ?? false) ||
      (rule.tenants?.includes(context.tenantId) ?? false) ||
      (context.plan !== undefined &&
        (rule.plans?.includes(context.plan) ?? false)) ||
      groups.some((group) => rule.groups?.includes(group) ?? false)
    );
  }

  private static inRollout(rule: FlagRule, context: FlagContext): boolean {
    return RolloutBucket.of(rule.flag, context.userId) < rule.rolloutPercent;
  }
}
