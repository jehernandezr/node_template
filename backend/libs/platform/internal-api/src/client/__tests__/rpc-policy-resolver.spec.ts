import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import { FailureClassifier } from '@platform/primitives';
import { ResilienceRegistryFactory } from '@platform/resilience';
import { defineRpc } from '@contracts/platform';
import { z } from 'zod';
import { RpcResolver } from '../../contract/rpc-resolver.ts';
import { ExternalApiPolicy } from '../external-api-policy.ts';
import { RpcPolicyResolver } from '../rpc-policy-resolver.ts';

const resolver = new RpcResolver();

function call(
  id: string,
  extra: {
    timeoutMs?: number;
    retry?: { maxAttempts: number; baseMs: number; maxMs: number };
  },
) {
  return resolver.resolve(
    defineRpc({
      id,
      input: z.object({}),
      output: z.object({}),
      idempotent: true,
      mutating: false,
      description: 'Test call.',
      ...extra,
    }),
  ).metadata;
}

describe('RpcPolicyResolver', () => {
  function setup() {
    const registry = new ResilienceRegistryFactory().create(
      {},
      {
        clock: new FixedClock(),
        random: new FixedRandomSource(),
        classifier: new FailureClassifier(),
      },
    );
    registry.register(ExternalApiPolicy.NAME, ExternalApiPolicy.CONFIG);
    return { registry, resolver: new RpcPolicyResolver(registry) };
  }

  it('resolves the shared external policy for an RPC without overrides', () => {
    const { resolver: policies } = setup();

    expect(policies.resolve(call('billing.invoices.list.v1', {}))).toBe(
      ExternalApiPolicy.NAME,
    );
  });

  it('derives a policy named after the effective timeout and retry values', () => {
    const { resolver: policies } = setup();

    const name = policies.resolve(
      call('billing.invoices.create.v1', {
        timeoutMs: 1000,
        retry: { maxAttempts: 2, baseMs: 5, maxMs: 10 },
      }),
    );

    expect(name.value).toBe('external-api.t1000.a2.b5.m10');
  });

  it('returns the same name for two RPCs with the same values without registering again', () => {
    const { resolver: policies } = setup();
    const overrides = {
      timeoutMs: 1000,
      retry: { maxAttempts: 2, baseMs: 5, maxMs: 10 },
    };

    const first = policies.resolve(
      call('billing.invoices.create.v1', overrides),
    );
    const second = policies.resolve(
      call('billing.invoices.update.v1', overrides),
    );

    expect(second).toBe(first);
  });

  it('gives a derived policy that the registry can execute', async () => {
    const { registry, resolver: policies } = setup();
    const name = policies.resolve(
      call('billing.invoices.create.v1', {
        timeoutMs: 1000,
        retry: { maxAttempts: 2, baseMs: 5, maxMs: 10 },
      }),
    );

    await expect(registry.execute(name, async () => 'ok')).resolves.toBe('ok');
  });
});
