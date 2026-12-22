import type { FactoryProvider } from '@nestjs/common';
import {
  defineFeatureFlagRpcs,
  defineServiceContract,
  FeatureFlagChange,
  FeatureFlagSource,
  type FeatureFlagChangeResult,
  type FeatureFlagList,
  type FeatureFlagRule,
} from '@contracts/platform';
import { AsideHarness } from '@platform/cache/test-utils';
import {
  ConfigFlagStore,
  DatabaseFlagStore,
  FlagRules,
  InMemoryFlagRules,
  type FlagRule,
  type FlagStore,
} from '@platform/flags';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcomeKind } from '@platform/primitives';
import { FeatureFlagRpcsModule } from '../feature-flag-rpcs.module.ts';

interface FlagRpcsHandler {
  list(): Promise<HandlerResult<FeatureFlagList>>;
  put(input: FeatureFlagRule): Promise<HandlerResult<FeatureFlagChangeResult>>;
  remove(input: {
    flag: string;
  }): Promise<HandlerResult<FeatureFlagChangeResult>>;
}

const CONFIGURED: FlagRule = {
  flag: 'new_reports',
  enabled: true,
  rolloutPercent: 0,
  tenants: ['tenant-a'],
};

const contractWith = (flags: boolean) =>
  defineServiceContract({
    service: 'probe',
    description: 'Test service.',
    rpcs: flags ? { ...defineFeatureFlagRpcs('probe') } : {},
  });

const ruleOf = (overrides: Partial<FeatureFlagRule>): FeatureFlagRule => ({
  flag: 'log-level',
  enabled: true,
  rolloutPercent: 0,
  users: [],
  tenants: [],
  plans: [],
  groups: [],
  variant: 'debug',
  ...overrides,
});

const valueOf = <T>(result: HandlerResult<T>): T => {
  if (result.outcome.kind !== RpcOutcomeKind.Success) {
    throw new Error(`unexpected outcome ${result.outcome.kind}`);
  }
  return result.outcome.value;
};

const handlerOver = (store: FlagStore): FlagRpcsHandler => {
  const [provider] = (FeatureFlagRpcsModule.forContract(contractWith(true))
    .providers ?? []) as FactoryProvider[];
  return provider.useFactory(store) as FlagRpcsHandler;
};

describe('FeatureFlagRpcsModule', () => {
  it('registers nothing for a contract without the flag calls', () => {
    expect(
      FeatureFlagRpcsModule.forContract(contractWith(false)).providers,
    ).toBeUndefined();
  });

  describe('over the database store', () => {
    let rules: InMemoryFlagRules;
    let store: DatabaseFlagStore;
    let handler: FlagRpcsHandler;

    beforeEach(() => {
      rules = new InMemoryFlagRules();
      store = new DatabaseFlagStore(rules, new AsideHarness().aside, [
        CONFIGURED,
      ]);
      handler = handlerOver(store);
    });

    it('stores a rule that the store serves at once', async () => {
      const result = valueOf(await handler.put(ruleOf({})));

      expect(result).toEqual({
        flag: 'log-level',
        change: FeatureFlagChange.Saved,
      });
      await expect(store.rules()).resolves.toContainEqual({
        flag: 'log-level',
        enabled: true,
        rolloutPercent: 0,
        variant: 'debug',
      });
    });

    it('lists the configured rules beside the stored ones, by flag', async () => {
      await handler.put(ruleOf({ groups: ['ops'] }));

      const list = valueOf(await handler.list());

      expect(list.editable).toBe(true);
      expect(list.flags.map((flag) => [flag.flag, flag.source])).toEqual([
        ['log-level', FeatureFlagSource.Stored],
        ['new_reports', FeatureFlagSource.Configured],
      ]);
      expect(list.flags[0]?.groups).toEqual(['ops']);
    });

    it('lists a stored rule in place of the configured rule of its flag', async () => {
      await handler.put(ruleOf({ flag: 'new_reports', variant: null }));

      const list = valueOf(await handler.list());

      expect(list.flags).toEqual([
        expect.objectContaining({
          flag: 'new_reports',
          source: FeatureFlagSource.Stored,
          tenants: [],
        }),
      ]);
    });

    it('removes a stored rule and tells a missing one apart', async () => {
      await handler.put(ruleOf({}));

      expect(valueOf(await handler.remove({ flag: 'log-level' })).change).toBe(
        FeatureFlagChange.Removed,
      );
      expect(valueOf(await handler.remove({ flag: 'log-level' })).change).toBe(
        FeatureFlagChange.NotFound,
      );
    });

    it('refuses a new flag once the service keeps the most rules', async () => {
      for (let index = 0; index < FlagRules.MAX_RULES; index += 1) {
        await rules.put({
          flag: `flag-${index}`,
          enabled: false,
          rolloutPercent: 0,
        });
      }

      expect(valueOf(await handler.put(ruleOf({}))).change).toBe(
        FeatureFlagChange.LimitReached,
      );
      expect(
        valueOf(await handler.put(ruleOf({ flag: 'flag-0' }))).change,
      ).toBe(FeatureFlagChange.Saved);
    });
  });

  describe('over a configured store', () => {
    it('lists its rules as read-only and refuses changes', async () => {
      const handler = handlerOver(new ConfigFlagStore([CONFIGURED]));

      const list = valueOf(await handler.list());

      expect(list).toEqual({
        editable: false,
        flags: [
          {
            ...CONFIGURED,
            users: [],
            plans: [],
            groups: [],
            variant: null,
            source: FeatureFlagSource.Configured,
          },
        ],
      });
      expect(valueOf(await handler.put(ruleOf({}))).change).toBe(
        FeatureFlagChange.ReadOnly,
      );
      expect(
        valueOf(await handler.remove({ flag: 'new_reports' })).change,
      ).toBe(FeatureFlagChange.ReadOnly);
    });
  });
});
