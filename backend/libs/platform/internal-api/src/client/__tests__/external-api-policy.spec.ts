import { FailureClassifier } from '@platform/primitives';
import { ResilienceRegistryFactory } from '@platform/resilience';
import { SystemClock, SystemRandomSource } from '@platform/kernel';
import { CallMetadata } from '../../contract/call-metadata.ts';
import { ExternalApiPolicy } from '../external-api-policy.ts';

describe('ExternalApiPolicy', () => {
  it('is named external-api', () => {
    expect(ExternalApiPolicy.NAME.value).toBe('external-api');
  });

  it('uses the default attempt timeout and retry policy of the calls', () => {
    expect(ExternalApiPolicy.CONFIG.timeoutMs).toBe(
      CallMetadata.DEFAULT_TIMEOUT_MS,
    );
    expect(ExternalApiPolicy.CONFIG.retry?.policy).toBe(
      CallMetadata.DEFAULT_RETRY_POLICY,
    );
  });

  it('registers and executes a call in a resilience registry', async () => {
    const registry = new ResilienceRegistryFactory().create(
      {},
      {
        clock: new SystemClock(),
        random: new SystemRandomSource(),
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
