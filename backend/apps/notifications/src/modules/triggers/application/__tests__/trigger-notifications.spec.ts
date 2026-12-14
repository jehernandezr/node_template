import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { MembershipChangeKind } from '@contracts/identity';
import { ReportRunStatus, ReportType } from '@contracts/reports';
import { NotificationType, TemplateParameter } from '@contracts/notifications';
import { TaskField, TaskStatus } from '@contracts/tasks';
import type { UserRef } from '@contracts/platform';
import { DispatchFacade, type NotifyInput } from '../../../dispatch/index.ts';
import { StaticRecipients } from '../../../dispatch/__tests__/utils/index.ts';
import { TenantMembers } from '../../ports/tenant-members.ts';
import { TriggerNotificationsUseCase } from '../trigger-notifications.use-case.ts';

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();
const MESSAGE = ids.next().toString();
const ANA: UserRef = {
  userId: ids.next().toString(),
  homeTenantId: TENANT,
};
const BEA: UserRef = {
  userId: ids.next().toString(),
  homeTenantId: TENANT,
};

class RecordingDispatch extends DispatchFacade {
  readonly inputs: NotifyInput[] = [];

  override async notify(input: NotifyInput) {
    this.inputs.push(input);
    return [];
  }

  override async eraseUser(): Promise<number> {
    return 0;
  }
}

class FixedMembers extends TenantMembers {
  constructor(private readonly members: readonly UserRef[]) {
    super();
  }

  override async withPermission(): Promise<readonly UserRef[]> {
    return this.members;
  }
}

const setup = () => {
  const dispatch = new RecordingDispatch();
  const triggers = new TriggerNotificationsUseCase(
    dispatch,
    new StaticRecipients().add({
      ref: ANA,
      email: 'ana@example.com',
      locale: 'es',
      displayName: 'Ana',
    }),
    new FixedMembers([ANA, BEA]),
  );
  return { dispatch, triggers };
};

const taskUpdated = (actor: UserRef) => ({
  tenantId: TENANT,
  taskId: ids.next().toString(),
  changedFields: [TaskField.Status],
  statusBefore: TaskStatus.Open,
  statusAfter: TaskStatus.Done,
  version: 2,
  actor,
  createdBy: ANA,
  updatedAt: '2026-11-20T10:00:00.000Z',
});

describe('TriggerNotificationsUseCase', () => {
  it('tells the author when someone else changed the task', async () => {
    const { dispatch, triggers } = setup();

    await triggers.taskUpdated(MESSAGE, taskUpdated(BEA));

    expect(dispatch.inputs).toEqual([
      expect.objectContaining({
        user: ANA,
        type: NotificationType.TaskUpdated,
      }),
    ]);
  });

  it('says nothing when the author changed the task', async () => {
    const { dispatch, triggers } = setup();

    await triggers.taskUpdated(MESSAGE, taskUpdated(ANA));

    expect(dispatch.inputs).toEqual([]);
  });

  it('tells every billing member about an issued invoice with its number', async () => {
    const { dispatch, triggers } = setup();

    await triggers.invoiceIssued(MESSAGE, {
      tenantId: TENANT,
      invoiceId: ids.next().toString(),
      number: 'F-0042',
      period: { start: '2026-11-01', end: '2026-11-30' },
      total: { amountMinor: 100_000, currency: 'COP' },
      issuedAt: '2026-11-20T10:00:00.000Z',
    });

    expect(dispatch.inputs.map((input) => input.user)).toEqual([ANA, BEA]);
    expect(
      dispatch.inputs[0]?.parameters.get(TemplateParameter.Reference),
    ).toBe('F-0042');
  });
});

describe('TriggerNotificationsUseCase account activity', () => {
  it('tells the member whose membership changed', async () => {
    const { dispatch, triggers } = setup();

    await triggers.membershipChanged(MESSAGE, {
      tenantId: TENANT,
      userId: ANA.userId,
      kind: MembershipChangeKind.Added,
      groupIds: [],
      changedAt: '2026-11-20T10:00:00.000Z',
    });

    expect(dispatch.inputs).toEqual([
      expect.objectContaining({
        user: ANA,
        type: NotificationType.AccountActivity,
      }),
    ]);
  });

  it('tells whoever asked for a report that it finished', async () => {
    const { dispatch, triggers } = setup();

    await triggers.reportCompleted(MESSAGE, {
      tenantId: TENANT,
      runId: ids.next().toString(),
      type: ReportType.TasksByStatus,
      status: ReportRunStatus.Ready,
      requestedBy: BEA,
      completedAt: '2026-11-20T10:00:00.000Z',
    });

    expect(dispatch.inputs).toEqual([
      expect.objectContaining({
        user: BEA,
        type: NotificationType.AccountActivity,
      }),
    ]);
  });

  it('says nothing about a user identity no longer knows', async () => {
    const { dispatch, triggers } = setup();

    await triggers.membershipChanged(MESSAGE, {
      tenantId: TENANT,
      userId: BEA.userId,
      kind: MembershipChangeKind.Added,
      groupIds: [],
      changedAt: '2026-11-20T10:00:00.000Z',
    });

    expect(dispatch.inputs).toEqual([]);
  });
});
