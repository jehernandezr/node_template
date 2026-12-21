import type { FlagRule } from './flag-rule.ts';

/** The durable rules of the flags of a service, which operators change while it runs. */
export abstract class FlagRules {
  /** Most rules a service keeps. */
  static readonly MAX_RULES = 200;

  /**
   * Reads every stored rule, sorted by flag.
   * @returns The rules.
   */
  abstract all(): Promise<readonly FlagRule[]>;

  /**
   * Adds the rule of a flag or replaces the stored one.
   * @param rule Rule to store.
   */
  abstract put(rule: FlagRule): Promise<void>;

  /**
   * Deletes the rule of a flag.
   * @param flag Flag name.
   * @returns `true` when a rule was deleted.
   */
  abstract remove(flag: string): Promise<boolean>;
}
