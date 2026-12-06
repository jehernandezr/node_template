import { Compensation, defineCall } from '@contracts/platform';
import { CallHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { CallOutcome } from '@platform/primitives';
import { z } from 'zod';
import { SagaDefinition } from '../../definition/saga-definition.ts';
import type { SagaFlow } from '../../definition/saga-flow.ts';
import { InternalClientInvoker } from '../internal-client-invoker.ts';
import {
  CrashingSagaStore,
  ProcessDied,
} from '../../__tests__/utils/crashing-saga-store.ts';
import { SagaEngineKit } from '../../__tests__/utils/saga-engine-kit.ts';
import { SagaStatus } from '../../model/saga-status.enum.ts';

/** Budget of these tests: one half-second attempt. */
const FAST = {
  timeoutMs: 500,
  retry: { maxAttempts: 2, baseMs: 10, maxMs: 100 },
} as const;

const CreateAccount = defineCall({
  id: 'acct.create.v1',
  input: z.object({ name: z.string().min(1) }),
  output: z.object({ accountId: z.string() }),
  idempotent: true,
  compensatedBy: 'acct.remove.v1',
  description: 'Creates an account.',
  ...FAST,
});

const RemoveAccount = defineCall({
  id: 'acct.remove.v1',
  input: z.object({ accountId: z.string() }),
  output: z.object({ removed: z.boolean() }),
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason: 'Removing an account is not undone.',
  description: 'Removes an account.',
  ...FAST,
});

const Notify = defineCall({
  id: 'acct.notify.v1',
  input: z.object({ accountId: z.string() }),
  output: z.object({ sent: z.boolean() }),
  idempotent: true,
  mutating: false,
  description: 'Sends the welcome message.',
  ...FAST,
});

/** Handler that counts its calls and always responds with success. */
class CountingHandler extends CallHandler {
  calls = 0;

  constructor(private readonly answer: Record<string, unknown>) {
    super();
  }

  override handle(): Promise<HandlerResult<never>> {
    this.calls += 1;
    return Promise.resolve({
      outcome: CallOutcome.success(this.answer),
    } as HandlerResult<never>);
  }
}

interface OnboardingState {
  name: string;
  accountId?: string;
}

class OnboardingSaga extends SagaDefinition<OnboardingState> {
  readonly type = 'onboarding';

  protected override define(flow: SagaFlow<OnboardingState>): void {
    flow
      .step(CreateAccount)
      .input((s) => ({ name: s.name }))
      .onSuccess((s, out) => {
        s.accountId = out.accountId;
      })
      .compensationInput((s) => ({ accountId: s.accountId ?? '' }))
      .step(Notify)
      .input((s) => ({ accountId: s.accountId ?? '' }))
      .forwardOnly();
  }
}

function wire() {
  const api = new InProcessInternalApi({
    clock: new FixedClock(new Date('2026-01-01T00:00:00.000Z')),
    ids: new SequentialIdGenerator(),
    calls: [CreateAccount, RemoveAccount, Notify],
  });
  const created = new CountingHandler({
    accountId: 'acc-1',
  });
  const notified = new CountingHandler({ sent: true });
  api.router.register(CreateAccount, created);
  api.router.register(RemoveAccount, new CountingHandler({ removed: true }));
  api.router.register(Notify, notified);
  const store = new CrashingSagaStore();
  const kit = new SagaEngineKit({
    invoker: new InternalClientInvoker(api.client),
    definitions: [new OnboardingSaga()],
    store,
  });
  return { kit, store, created, notified };
}

describe('InternalClientInvoker with SagaEngine', () => {
  it('runs the saga end to end through the internal API', async () => {
    const { kit, created, notified } = wire();

    const result = await kit.sagas.start(
      OnboardingSaga,
      { name: 'Ana' },
      { sagaId: 's1' },
    );

    expect(result.status).toBe(SagaStatus.Completed);
    expect(result.state).toEqual({ name: 'Ana', accountId: 'acc-1' });
    expect(created.calls).toBe(1);
    expect(notified.calls).toBe(1);
  });

  it('resends the same key after a crash and the handler does not repeat the effect', async () => {
    const { kit, store, created } = wire();
    store.crashBeforeOutcome(0);

    await expect(
      kit.sagas.start(OnboardingSaga, { name: 'Ana' }, { sagaId: 's1' }),
    ).rejects.toBeInstanceOf(ProcessDied);
    expect(created.calls).toBe(1);

    kit.clock.advance(30_001);
    const resumed = await kit.engineFor('node-b').resume('s1');

    expect(resumed.status).toBe(SagaStatus.Completed);
    expect(created.calls).toBe(1);
  });
});
