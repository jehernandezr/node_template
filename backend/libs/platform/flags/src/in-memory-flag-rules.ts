import type { FlagRule } from './flag-rule.ts';
import { FlagRules } from './flag-rules.ts';

/** `FlagRules` inside the process, for `local` and tests. */
export class InMemoryFlagRules extends FlagRules {
  private readonly byFlag = new Map<string, FlagRule>();

  constructor(initial: readonly FlagRule[] = []) {
    super();
    initial.forEach((rule) => this.byFlag.set(rule.flag, rule));
  }

  override async all(): Promise<readonly FlagRule[]> {
    return [...this.byFlag.values()].sort((a, b) =>
      a.flag.localeCompare(b.flag),
    );
  }

  override async put(rule: FlagRule): Promise<void> {
    this.byFlag.set(rule.flag, rule);
  }

  override async remove(flag: string): Promise<boolean> {
    return this.byFlag.delete(flag);
  }
}
