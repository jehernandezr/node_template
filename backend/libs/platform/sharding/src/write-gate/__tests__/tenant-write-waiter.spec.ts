import { FixedClock } from '@platform/kernel/test-utils';
import { ShardingErrorCode } from '../../errors/sharding-error-code.enum.ts';
import { TenantWriteGate } from '../../ports/tenant-write-gate.ts';
import { TestTenants } from '../../__tests__/utils/index.ts';
import { TenantWriteWaiter } from '../tenant-write-waiter.ts';

/** In-memory gate: the state of each tenant lives in a set, and each check takes `checkMs` on the clock. */
class InMemoryWriteGate extends TenantWriteGate {
  private readonly closed = new Set<string>();

  constructor(
    private readonly clock = new FixedClock(),
    private readonly checkMs = 0,
  ) {
    super();
  }

  override async isClosed(tenantId: string): Promise<boolean> {
    this.clock.advance(this.checkMs);
    return this.closed.has(tenantId);
  }

  override async close(tenantId: string): Promise<boolean> {
    this.closed.add(tenantId);
    return true;
  }

  override async open(tenantId: string): Promise<void> {
    this.closed.delete(tenantId);
  }
}

describe('TenantWriteWaiter', () => {
  const options = { maxWaitMs: 200, pollMs: 5 };

  it('lets a write through at once when the gate is open', async () => {
    const waiter = new TenantWriteWaiter(
      new InMemoryWriteGate(),
      new FixedClock(),
      options,
    );

    await expect(waiter.awaitOpen(TestTenants.One)).resolves.toBeUndefined();
  });

  it('holds a write until the gate opens again', async () => {
    const gate = new InMemoryWriteGate();
    await gate.close(TestTenants.One);
    const waiter = new TenantWriteWaiter(gate, new FixedClock(), options);
    let released = false;

    const waiting = waiter.awaitOpen(TestTenants.One).then(() => {
      released = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(released).toBe(false);
    await gate.open(TestTenants.One);
    await waiting;

    expect(released).toBe(true);
  });

  it('answers TENANT_MIGRATING with a retry hint when the gate stays closed', async () => {
    const clock = new FixedClock();
    const gate = new InMemoryWriteGate(clock, 5);
    await gate.close(TestTenants.One);
    const waiter = new TenantWriteWaiter(gate, clock, {
      maxWaitMs: 30,
      pollMs: 5,
    });

    await expect(waiter.awaitOpen(TestTenants.One)).rejects.toMatchObject({
      code: ShardingErrorCode.TenantMigrating,
      retryable: true,
      details: { tenantId: TestTenants.One, retryAfterSeconds: 1 },
    });
  });
});
