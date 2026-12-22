import type { JobContext } from '@platform/kernel';
import {
  JobContexts,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  Redactor,
  RequestContextStore,
  TenantContext,
  Tracing,
} from '@platform/observability';
import { TenantFanOut } from '../tenant-fan-out.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const ids = new SequentialIdGenerator();

const TENANT_A = ids.next().toString();
const TENANT_B = ids.next().toString();

/** An item of a job: an id in one tenant. */
interface TenantItem {
  readonly tenantId: string;
  readonly id: string;
}

/** A fan-out over its own request context and logger, with a job run that counts the failed items it is told of. */
class FanOutHarness {
  readonly context = new RequestContextStore(new Tracing(new Redactor()));
  readonly logger = new RecordingLogger();
  readonly fanOut = new TenantFanOut(
    new TenantContext(this.context),
    this.logger,
  );
  reported = 0;

  /**
   * A live run that counts the items reported as failed.
   * @returns The run.
   */
  job(): JobContext {
    return {
      ...JobContexts.live(),
      itemFailed: () => {
        this.reported += 1;
      },
    };
  }
}

const items: readonly TenantItem[] = [
  { tenantId: TENANT_A, id: 'a-1' },
  { tenantId: TENANT_B, id: 'b-1' },
];

describe('TenantFanOut', () => {
  describe('when every item succeeds', () => {
    it('runs each item with its tenant in the request context', async () => {
      const harness = new FanOutHarness();
      const seen: (string | undefined)[] = [];

      const failed = await harness.fanOut.each(
        items,
        (item) => item.tenantId,
        async () => {
          seen.push(harness.context.current()?.tenantId);
        },
        harness.job(),
      );

      expect(seen).toEqual([TENANT_A, TENANT_B]);
      expect(failed).toBe(0);
    });
  });

  describe('when an item fails', () => {
    it('logs it, reports it to the run and goes on with the next one', async () => {
      const harness = new FanOutHarness();
      const done: string[] = [];
      const work = [
        { tenantId: TENANT_A, run: () => Promise.reject(new Error('broke')) },
        {
          tenantId: TENANT_B,
          run: async () => {
            done.push('b-1');
          },
        },
      ];

      const failed = await harness.fanOut.each(
        work,
        (item) => item.tenantId,
        (item) => item.run(),
        harness.job(),
      );

      expect(failed).toBe(1);
      expect(done).toEqual(['b-1']);
      expect(harness.reported).toBe(1);
      expect(harness.logger.errors).toEqual([
        expect.objectContaining({
          message: 'tenant item failed',
          fields: expect.objectContaining({ tenantId: TENANT_A }),
        }),
      ]);
    });
  });

  describe('when an item fails with a failure description', () => {
    it('logs the given message with the details of the item', async () => {
      const harness = new FanOutHarness();

      await harness.fanOut.each(
        items,
        (item) => item.tenantId,
        () => Promise.reject(new Error('broke')),
        harness.job(),
        { message: 'item not done', detailsOf: (item) => ({ id: item.id }) },
      );

      expect(harness.logger.errors).toEqual([
        expect.objectContaining({
          message: 'item not done',
          fields: expect.objectContaining({ tenantId: TENANT_A, id: 'a-1' }),
        }),
        expect.objectContaining({
          message: 'item not done',
          fields: expect.objectContaining({ tenantId: TENANT_B, id: 'b-1' }),
        }),
      ]);
    });
  });

  describe('with one piece of work', () => {
    it('runs it in its tenant and returns what it returns', async () => {
      const harness = new FanOutHarness();

      const seen = await harness.fanOut.inTenant(TENANT_A, async () =>
        Promise.resolve(harness.context.current()?.tenantId),
      );

      expect(seen).toBe(TENANT_A);
    });

    it('lets its failure reach the caller without logging it', async () => {
      const harness = new FanOutHarness();

      await expect(
        harness.fanOut.inTenant(TENANT_A, () =>
          Promise.reject(new Error('shard down')),
        ),
      ).rejects.toThrow('shard down');
      expect(harness.logger.entries).toEqual([]);
    });
  });

  describe('when the run is aborted', () => {
    it('stops before the next item with the abort reason', async () => {
      const harness = new FanOutHarness();
      const done: string[] = [];

      await expect(
        harness.fanOut.each(
          items,
          (item) => item.tenantId,
          async (item) => {
            done.push(item.id);
          },
          JobContexts.aborted(),
        ),
      ).rejects.toBeDefined();
      expect(done).toEqual([]);
    });
  });
});
