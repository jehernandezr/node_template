import { InMemoryMetrics } from '@platform/observability/test-utils';
import { KernelModule } from '@platform/kernel/nest';
import 'reflect-metadata';
import { Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BackoffStrategy, RetryPolicy } from '@platform/primitives';
import { ResilienceErrorCode } from '../../errors/resilience-error-code.enum.ts';
import { ResilienceEventKind } from '../../events/resilience-event-kind.enum.ts';
import type { ResilienceEvent } from '../../events/resilience-event.ts';
import { PolicyName } from '../../policy/policy-name.ts';
import { ResilienceRegistry } from '../../resilience-registry.ts';
import { ResilienceModule } from '../resilience.module.ts';
import { FlakyOperation } from '../../__tests__/utils/index.ts';
import { RecordingMetricsModule } from './utils/recording-metrics.module.ts';

const PAYMENTS = PolicyName.of('payments');
const PAYMENTS_POLICY = {
  timeoutMs: 1000,
  retry: { policy: new RetryPolicy(3, 0, 0, BackoffStrategy.None) },
};

@Injectable()
class PaymentsService {
  constructor(private readonly resilience: ResilienceRegistry) {}

  charge(operation: () => Promise<string>): Promise<string> {
    return this.resilience.execute(PAYMENTS, operation, { idempotent: true });
  }
}

describe('ResilienceModule', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('provides a registry that runs under the built-in cache policy', async () => {
    const ref = await Test.createTestingModule({
      imports: [KernelModule, ResilienceModule.forRoot()],
    }).compile();
    const registry = ref.get(ResilienceRegistry);
    await expect(
      registry.execute(PolicyName.Cache, async () => 'cached'),
    ).resolves.toBe('cached');
  });

  it('runs a service policy registered with forFeature and retries its transient failures', async () => {
    const ref = await Test.createTestingModule({
      imports: [
        KernelModule,
        ResilienceModule.forRoot(),
        ResilienceModule.forFeature({
          name: PAYMENTS,
          policy: PAYMENTS_POLICY,
        }),
      ],
      providers: [PaymentsService],
    }).compile();
    const service = ref.get(PaymentsService);
    const flaky = new FlakyOperation(
      2,
      () => Object.assign(new Error('busy'), { status: 503 }),
      'charged',
    );
    const result = await service.charge(() => flaky.run());
    expect(result).toBe('charged');
    expect(flaky.calls).toBe(3);
  });

  it('applies a timeout override from forRootAsync to a policy that uses the default', async () => {
    jest.useFakeTimers();
    const ref = await Test.createTestingModule({
      imports: [
        KernelModule,
        ResilienceModule.forRootAsync({
          useFactory: () => ({ policies: { cache: { timeoutMs: 1234 } } }),
        }),
      ],
    }).compile();
    const registry = ref.get(ResilienceRegistry);
    const events: ResilienceEvent[] = [];
    registry.subscribe((event) => {
      events.push(event);
    });
    const outcome = registry
      .execute(PolicyName.Cache, () => new Promise<never>(() => undefined), {
        totalTimeoutMs: 5000,
      })
      .catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(1234);
    expect(await outcome).toMatchObject({ code: ResilienceErrorCode.Timeout });
    expect(
      events
        .filter((event) => event.kind === ResilienceEventKind.Timeout)
        .map((event) => event.detail?.timeoutMs),
    ).toEqual([1234]);
  });

  it('counts the retries in the metrics port when it is provided', async () => {
    const ref = await Test.createTestingModule({
      imports: [
        KernelModule,
        RecordingMetricsModule,
        ResilienceModule.forRoot({ metrics: InMemoryMetrics }),
        ResilienceModule.forFeature({
          name: PAYMENTS,
          policy: PAYMENTS_POLICY,
        }),
      ],
      providers: [PaymentsService],
    }).compile();
    const service = ref.get(PaymentsService);
    const flaky = new FlakyOperation(
      1,
      () => Object.assign(new Error('busy'), { status: 503 }),
      'ok',
    );
    await service.charge(() => flaky.run());
    expect(ref.get(InMemoryMetrics).increments).toContainEqual(
      expect.objectContaining({
        name: 'platform.resilience.events',
        attributes: expect.objectContaining({
          kind: ResilienceEventKind.Retry,
        }),
      }),
    );
  });

  it('fails to compile when a feature registers the same name with another configuration', async () => {
    await expect(
      Test.createTestingModule({
        imports: [
          KernelModule,
          ResilienceModule.forRoot(),
          ResilienceModule.forFeature({
            name: PAYMENTS,
            policy: PAYMENTS_POLICY,
          }),
          ResilienceModule.forFeature({
            name: PAYMENTS,
            policy: { timeoutMs: 2000 },
          }),
        ],
      }).compile(),
    ).rejects.toMatchObject({ code: ResilienceErrorCode.InvalidPolicy });
  });
});
