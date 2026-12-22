import {
  ErrorCode,
  OpenFeature,
  StandardResolutionReasons,
  TypeMismatchError,
  FlagNotFoundError,
  TargetingKeyMissingError,
  ParseError,
} from '@openfeature/server-sdk';
import type { FlagRule } from '../flag-rule.ts';
import { InMemoryFlagStore } from '../in-memory-flag-store.ts';
import { OpenFeatureFlagProvider } from '../openfeature-flag-provider.ts';

const ADA = { targetingKey: 'user-ada', tenantId: 'tenant-a' };
const BOB = { targetingKey: 'user-bob', tenantId: 'tenant-b' };

function rule(overrides: Partial<FlagRule>): FlagRule {
  return {
    flag: 'checkout',
    enabled: true,
    rolloutPercent: 0,
    tenants: ['tenant-a'],
    ...overrides,
  };
}

describe('OpenFeatureFlagProvider', () => {
  let store: InMemoryFlagStore;
  let provider: OpenFeatureFlagProvider;

  beforeEach(() => {
    store = new InMemoryFlagStore();
    provider = new OpenFeatureFlagProvider(store);
  });

  describe('booleans', () => {
    it('is on for a target and says it matched', async () => {
      store.put(rule({}));

      await expect(
        provider.resolveBooleanEvaluation('checkout', false, ADA),
      ).resolves.toEqual({
        value: true,
        reason: StandardResolutionReasons.TARGETING_MATCH,
      });
    });

    it('follows the rollout outside the targets', async () => {
      store.put(rule({ rolloutPercent: 100 }));

      await expect(
        provider.resolveBooleanEvaluation('checkout', false, BOB),
      ).resolves.toEqual({
        value: true,
        reason: StandardResolutionReasons.SPLIT,
      });
    });

    it('is off for everyone while the rule is off', async () => {
      store.put(rule({ enabled: false }));

      await expect(
        provider.resolveBooleanEvaluation('checkout', true, ADA),
      ).resolves.toEqual({
        value: false,
        reason: StandardResolutionReasons.DISABLED,
      });
    });
  });

  describe('variants', () => {
    it('gives the variant while the rule applies and the default otherwise', async () => {
      store.put(rule({ variant: 'blue' }));

      await expect(
        provider.resolveStringEvaluation('checkout', 'grey', ADA),
      ).resolves.toEqual({
        value: 'blue',
        variant: 'blue',
        reason: StandardResolutionReasons.TARGETING_MATCH,
      });
      await expect(
        provider.resolveStringEvaluation('checkout', 'grey', BOB),
      ).resolves.toEqual({
        value: 'grey',
        reason: StandardResolutionReasons.DEFAULT,
      });
    });

    it('reads a number and an object from the variant', async () => {
      store.put(rule({ flag: 'limit', variant: '25' }));
      store.put(rule({ flag: 'theme', variant: '{"dark":true}' }));

      await expect(
        provider.resolveNumberEvaluation('limit', 10, ADA),
      ).resolves.toMatchObject({ value: 25 });
      await expect(
        provider.resolveObjectEvaluation('theme', {}, ADA),
      ).resolves.toMatchObject({ value: { dark: true } });
    });

    it('refuses a variant of another type', async () => {
      store.put(rule({ variant: 'blue' }));

      await expect(
        provider.resolveNumberEvaluation('checkout', 10, ADA),
      ).rejects.toThrow(TypeMismatchError);
      await expect(
        provider.resolveObjectEvaluation('checkout', {}, ADA),
      ).rejects.toThrow(ParseError);
    });

    it('gives the default for a rule without a variant', async () => {
      store.put(rule({}));

      await expect(
        provider.resolveStringEvaluation('checkout', 'grey', ADA),
      ).resolves.toEqual({
        value: 'grey',
        reason: StandardResolutionReasons.DEFAULT,
      });
    });
  });

  it('refuses a flag without a rule and a context without a user', async () => {
    store.put(rule({}));

    await expect(
      provider.resolveBooleanEvaluation('missing', false, ADA),
    ).rejects.toThrow(FlagNotFoundError);
    await expect(
      provider.resolveBooleanEvaluation('checkout', false, {
        tenantId: 'tenant-a',
      }),
    ).rejects.toThrow(TargetingKeyMissingError);
  });

  describe('through an OpenFeature client', () => {
    afterEach(async () => {
      await OpenFeature.close();
    });

    it('answers the client and falls back to its default on an error', async () => {
      store.put(rule({ variant: 'blue' }));
      await OpenFeature.setProviderAndWait(provider);
      const client = OpenFeature.getClient();

      await expect(
        client.getBooleanValue('checkout', false, ADA),
      ).resolves.toBe(true);
      const missing = await client.getStringDetails('missing', 'grey', ADA);

      expect(missing).toMatchObject({
        value: 'grey',
        errorCode: ErrorCode.FLAG_NOT_FOUND,
      });
    });
  });
});
