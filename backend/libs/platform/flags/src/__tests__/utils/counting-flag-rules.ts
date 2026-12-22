import { InMemoryFlagRules } from '../../in-memory-flag-rules.ts';
import type { FlagRule } from '../../flag-rule.ts';

/** `InMemoryFlagRules` that counts the reads, to tell a cached read from a database one. */
export class CountingFlagRules extends InMemoryFlagRules {
  reads = 0;

  override async all(): Promise<readonly FlagRule[]> {
    this.reads += 1;
    return super.all();
  }
}
