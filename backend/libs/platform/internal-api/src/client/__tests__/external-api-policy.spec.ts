import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import { FailureClassifier } from '@platform/primitives';
import { ResilienceRegistryFactory } from '@platform/resilience';
import { RpcMetadata } from '../../contract/rpc-metadata.ts';
import { ExternalApiPolicy } from '../external-api-policy.ts';

describe('ExternalApiPolicy', () => {
  it('is named external-api', () => {
    expect(ExternalApiPolicy.NAME.value).toBe('external-api');
  });

  it('uses the default attempt timeout and retry policy of the RPCs', () => {
    expect(ExternalApiPolicy.CONFIG.timeoutMs).toBe(
      RpcMetadata.DEFAULT_TIMEOUT_MS,
    );
    expect(ExternalApiPolicy.CONFIG.retry?.policy).toBe(
      RpcMetadata.DEFAULT_RETRY_POLICY,
    );
  });

  it('registers and executes an RPC in a resilience registry', async () => {
    const registry = new ResilienceRegistryFactory().create(
      {},
      {
        clock: new FixedClock(),
        random: new FixedRandomSource(),
        classifier: new FailureClassifier(),
      },
    );

    expect(() =>
      registry.register(ExternalApiPolicy.NAME, ExternalApiPolicy.CONFIG),
    ).not.toThrow();
    await expect(
      registry.execute(ExternalApiPolicy.NAME, async () => 'done'),
    ).resolves.toBe('done');
  });
});
