import type { FlagRule } from '../../flag-rule.ts';
import type { FlagRules } from '../../flag-rules.ts';

/** Creates the adapter under test, empty. */
export type FlagRulesFactory = () => FlagRules | Promise<FlagRules>;

const NEW_REPORTS: FlagRule = {
  flag: 'new_reports',
  enabled: true,
  rolloutPercent: 25,
  tenants: ['tenant-a'],
  groups: ['beta'],
  variant: 'debug',
};

const DARK_MODE: FlagRule = {
  flag: 'dark_mode',
  enabled: false,
  rolloutPercent: 100,
};

/** What every `FlagRules` satisfies, in memory or in the database. */
export function runFlagRulesContract(
  name: string,
  factory: FlagRulesFactory,
): void {
  describe(`${name} (FlagRules contract)`, () => {
    it('has no rules at first', async () => {
      await expect((await factory()).all()).resolves.toEqual([]);
    });

    it('returns the stored rules sorted by flag, as they were put', async () => {
      const rules = await factory();

      await rules.put(NEW_REPORTS);
      await rules.put(DARK_MODE);

      await expect(rules.all()).resolves.toEqual([DARK_MODE, NEW_REPORTS]);
    });

    it('replaces the rule of a flag that is put again', async () => {
      const rules = await factory();
      const widened: FlagRule = {
        flag: 'new_reports',
        enabled: true,
        rolloutPercent: 50,
      };

      await rules.put(NEW_REPORTS);
      await rules.put(widened);

      await expect(rules.all()).resolves.toEqual([widened]);
    });

    it('removes a rule and tells whether there was one', async () => {
      const rules = await factory();
      await rules.put(NEW_REPORTS);

      await expect(rules.remove('new_reports')).resolves.toBe(true);
      await expect(rules.remove('new_reports')).resolves.toBe(false);
      await expect(rules.all()).resolves.toEqual([]);
    });
  });
}
