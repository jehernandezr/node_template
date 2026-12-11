import {
  IdentityErrorCode,
  ReactivateTenantCall,
  SuspendTenantCall,
  TenantLifecycle,
  type SuspendTenantInput,
  type TenantCallResult,
} from '@contracts/identity';
import { CallHandler, type HandlerResult } from '@platform/internal-api';
import type { CallMeta } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { CallOutcome } from '@platform/primitives';
import { InternalCompanyActions } from '../internal-company-actions.ts';

const TENANT = '0193f1c2-0000-7000-8000-00000000aaaa';
const OPERATOR = '0193f1c2-0000-7000-8000-0000000000a1';

/** Identity that records what it received and answers with [status]. */
class RecordingStatusChange extends CallHandler<typeof SuspendTenantCall> {
  readonly received: { input: SuspendTenantInput; actorId?: string }[] = [];

  constructor(private readonly status: TenantLifecycle) {
    super();
  }

  override async handle(
    input: SuspendTenantInput,
    meta: CallMeta,
  ): Promise<HandlerResult<TenantCallResult>> {
    this.received.push({ input, actorId: meta.actorId });
    return {
      outcome: CallOutcome.success({
        tenantId: input.tenantId,
        status: this.status,
      }),
    };
  }
}

/** Identity without the tenant. */
class MissingTenant extends CallHandler<typeof SuspendTenantCall> {
  override async handle(): Promise<HandlerResult<never>> {
    return {
      outcome: CallOutcome.businessError(IdentityErrorCode.TenantNotFound),
    };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: [SuspendTenantCall, ReactivateTenantCall],
  });
  return { api, actions: new InternalCompanyActions(api.client, ids) };
};

const ACTION = { tenantId: TENANT, operatorId: OPERATOR, reason: 'Unpaid' };

describe('InternalCompanyActions', () => {
  it('suspends through identity with the reason and the operator as actor', async () => {
    const { api, actions } = setup();
    const identity = new RecordingStatusChange(TenantLifecycle.Suspended);
    api.router.register(SuspendTenantCall, identity);

    const status = await actions.suspend(ACTION);

    expect(status).toEqual({ tenantId: TENANT, status: 'suspended' });
    expect(identity.received).toEqual([
      { input: { tenantId: TENANT, reason: 'Unpaid' }, actorId: OPERATOR },
    ]);
  });

  it('reactivates through identity with the reason', async () => {
    const { api, actions } = setup();
    const identity = new RecordingStatusChange(TenantLifecycle.Active);
    api.router.register(ReactivateTenantCall, identity);

    const status = await actions.reactivate(ACTION);

    expect(status.status).toBe('active');
    expect(identity.received[0]?.input.reason).toBe('Unpaid');
  });

  it('answers not found for a company identity does not have', async () => {
    const { api, actions } = setup();
    api.router.register(SuspendTenantCall, new MissingTenant());

    await expect(actions.suspend(ACTION)).rejects.toMatchObject({
      code: 'PLATFORM.RESOURCE.NOT_FOUND',
    });
  });

  it('fails as unavailable when identity does not answer', async () => {
    const { actions } = setup();

    await expect(actions.reactivate(ACTION)).rejects.toMatchObject({
      code: 'PLATFORM.DEPENDENCY.UNAVAILABLE',
    });
  });
});
