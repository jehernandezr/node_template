import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryMetrics } from '@platform/observability/test-utils';
import { KernelModule } from '@platform/kernel/nest';
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { RateLimitMetricName } from '../../observability-rate-limit-degradation-reporter.ts';
import { InMemoryRateLimiter } from '../../in-memory-rate-limiter.ts';
import { RateLimiter } from '../../rate-limiter.ts';
import { StrictRateLimiter } from '../../strict-rate-limiter.ts';
import { RateLimitModule } from '../rate-limit.module.ts';
import { FakeRateLimiter } from '../../__tests__/utils/index.ts';
import { RateLimitTestModule } from './utils/rate-limit-test.module.ts';

const RULE = { name: 'module', limit: 4, windowMs: 60_000 };
const START = new FixedClock().now();

describe('RateLimitModule', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses the in-memory limiter by default', async () => {
    const ref = await Test.createTestingModule({
      imports: [KernelModule, RateLimitModule.forRoot()],
    }).compile();
    expect(ref.get(RateLimiter)).toBeInstanceOf(InMemoryRateLimiter);
  });

  it('answers from the local limiter when the shared one fails and counts the degradation', async () => {
    const ref = await Test.createTestingModule({
      imports: [
        KernelModule,
        RateLimitTestModule,
        RateLimitModule.forRoot({
          limiter: FakeRateLimiter,
          degradeLocally: true,
          metrics: InMemoryMetrics,
        }),
      ],
    }).compile();
    const fake = ref.get(FakeRateLimiter);
    fake.failWith(new Error('valkey down'));
    const limiter = ref.get(RateLimiter);
    await expect(limiter.consume('k', RULE)).resolves.toMatchObject({
      allowed: true,
      count: 1,
    });
    expect(ref.get(InMemoryMetrics).increments).toContainEqual(
      expect.objectContaining({ name: RateLimitMetricName.Degraded }),
    );
  });

  it('binds the strict limiter to the shared one so it fails while the degrading limiter answers locally', async () => {
    const ref = await Test.createTestingModule({
      imports: [
        KernelModule,
        RateLimitTestModule,
        RateLimitModule.forRoot({
          limiter: FakeRateLimiter,
          degradeLocally: true,
        }),
      ],
    }).compile();
    const outage = new Error('valkey down');
    ref.get(FakeRateLimiter).failWith(outage);
    const strict = ref.get(StrictRateLimiter);
    await expect(strict.consume('k', RULE)).rejects.toBe(outage);
    await expect(strict.peek('k', RULE)).rejects.toBe(outage);
    await expect(
      ref.get(RateLimiter).consume('k', RULE),
    ).resolves.toMatchObject({ allowed: true, count: 1 });
  });

  it('binds the strict limiter to the in-memory one when there is no shared limiter', async () => {
    const ref = await Test.createTestingModule({
      imports: [KernelModule, RateLimitModule.forRoot()],
    }).compile();
    const strict = ref.get(StrictRateLimiter);
    await expect(strict.consume('k', RULE)).resolves.toMatchObject({
      allowed: true,
      count: 1,
    });
    await expect(
      ref.get(InMemoryRateLimiter).peek('k', RULE),
    ).resolves.toMatchObject({ count: 1 });
  });

  it('uses the shared limiter as is without degradeLocally', async () => {
    const ref = await Test.createTestingModule({
      imports: [
        KernelModule,
        RateLimitTestModule,
        RateLimitModule.forRoot({ limiter: FakeRateLimiter }),
      ],
    }).compile();
    expect(ref.get(RateLimiter)).toBe(ref.get(FakeRateLimiter));
  });

  it('applies forRootAsync options and the local divisor', async () => {
    const ref = await Test.createTestingModule({
      imports: [
        KernelModule,
        RateLimitTestModule,
        RateLimitModule.forRootAsync({
          useFactory: () => ({ degradeLocally: true, localDivisor: 2 }),
          limiter: FakeRateLimiter,
        }),
      ],
    }).compile();
    ref.get(FakeRateLimiter).failWith(new Error('valkey down'));
    const limiter = ref.get(RateLimiter);
    await expect(limiter.consume('k', RULE)).resolves.toMatchObject({
      allowed: true,
    });
    await expect(limiter.consume('k', RULE)).resolves.toMatchObject({
      allowed: true,
    });
    await expect(limiter.consume('k', RULE)).resolves.toMatchObject({
      allowed: false,
    });
  });
});
