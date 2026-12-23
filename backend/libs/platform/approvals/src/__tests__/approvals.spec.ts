import { DurationMs } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ApprovalPolicy } from '../approval-policy.ts';
import { ApprovalStatus } from '../approval-status.enum.ts';
import { Approvals, type ActionRequest } from '../approvals.ts';
import { ApprovalErrorCode } from '../errors/approval-error-code.enum.ts';
import { InMemoryApprovalRequests } from './utils/index.ts';

describe('Approvals', () => {
  const policy = new ApprovalPolicy([
    {
      action: 'transfers.send',
      fromAmountMinor: 0,
      approvals: 0,
      permission: 'transfers:approve',
    },
    {
      action: 'transfers.send',
      fromAmountMinor: 1_000_000,
      approvals: 1,
      permission: 'transfers:approve',
    },
    {
      action: 'transfers.send',
      fromAmountMinor: 100_000_000,
      approvals: 2,
      permission: 'transfers:approve-high',
    },
  ]);
  const officer = { userId: 'officer', permissions: ['transfers:approve'] };
  const director = {
    userId: 'director',
    permissions: ['transfers:approve', 'transfers:approve-high'],
  };
  const cfo = { userId: 'cfo', permissions: ['transfers:approve-high'] };
  let clock: FixedClock;
  let approvals: Approvals;

  const transfer = (amountMinor: number): ActionRequest => ({
    action: 'transfers.send',
    subject: 'Transfer to supplier',
    amountMinor,
    payload: { to: 'supplier', amountMinor },
    makerId: 'maker',
  });

  beforeEach(() => {
    clock = new FixedClock();
    approvals = new Approvals(
      policy,
      new InMemoryApprovalRequests(),
      new SequentialIdGenerator(),
      clock,
      DurationMs.Day,
    );
  });

  it('lets an amount below the first tier run without approvers', async () => {
    const request = await approvals.request(transfer(500_000));

    expect(request).toMatchObject({
      status: ApprovalStatus.Approved,
      requiredApprovals: 0,
    });
    expect((await approvals.executed(request.id)).status).toBe(
      ApprovalStatus.Executed,
    );
  });

  it('needs one approver with the permission of the middle tier', async () => {
    const request = await approvals.request(transfer(5_000_000));

    await expect(
      approvals.approve(request.id, { userId: 'clerk', permissions: [] }),
    ).rejects.toMatchObject({
      code: ApprovalErrorCode.MissingPermission,
    });
    await expect(approvals.executed(request.id)).rejects.toMatchObject({
      code: ApprovalErrorCode.NotApproved,
    });
    expect((await approvals.approve(request.id, officer)).status).toBe(
      ApprovalStatus.Approved,
    );
  });

  it('needs two distinct approvers with the high permission above the top tier', async () => {
    const request = await approvals.request(transfer(200_000_000));

    await expect(approvals.approve(request.id, officer)).rejects.toMatchObject({
      code: ApprovalErrorCode.MissingPermission,
    });
    const first = await approvals.approve(request.id, director);
    await expect(approvals.approve(request.id, director)).rejects.toMatchObject(
      {
        code: ApprovalErrorCode.DuplicateApproval,
      },
    );
    const second = await approvals.approve(request.id, cfo);

    expect(first.status).toBe(ApprovalStatus.Pending);
    expect(second).toMatchObject({
      status: ApprovalStatus.Approved,
      decidedAt: clock.now(),
    });
    expect(second.approvals.map((vote) => vote.approverId)).toEqual([
      'director',
      'cfo',
    ]);
  });

  it('never lets the maker decide, even holding the permission', async () => {
    const request = await approvals.request(transfer(5_000_000));

    await expect(
      approvals.approve(request.id, {
        userId: 'maker',
        permissions: officer.permissions,
      }),
    ).rejects.toMatchObject({ code: ApprovalErrorCode.SelfApproval });
  });

  it('ends a request at the first rejection, and only the maker cancels', async () => {
    const rejected = await approvals.request(transfer(5_000_000));
    const cancelled = await approvals.request(transfer(5_000_000));

    expect(
      await approvals.reject(rejected.id, officer, 'wrong supplier'),
    ).toMatchObject({
      status: ApprovalStatus.Rejected,
      reason: 'wrong supplier',
    });
    await expect(
      approvals.approve(rejected.id, director),
    ).rejects.toMatchObject({
      code: ApprovalErrorCode.AlreadyDecided,
    });
    await expect(
      approvals.cancel(cancelled.id, 'officer'),
    ).rejects.toMatchObject({
      code: ApprovalErrorCode.NotMaker,
    });
    expect((await approvals.cancel(cancelled.id, 'maker')).status).toBe(
      ApprovalStatus.Cancelled,
    );
  });

  it('expires a request that ran out of time, on a decision or on the expiry run', async () => {
    const decided = await approvals.request(transfer(5_000_000));
    const swept = await approvals.request(transfer(5_000_000));
    clock.advance(DurationMs.Day);

    await expect(approvals.approve(decided.id, officer)).rejects.toMatchObject({
      code: ApprovalErrorCode.Expired,
    });
    expect(await approvals.expireDue(10)).toBe(1);
    expect((await approvals.find(decided.id))?.status).toBe(
      ApprovalStatus.Expired,
    );
    expect((await approvals.find(swept.id))?.status).toBe(
      ApprovalStatus.Expired,
    );
  });

  it('refuses an action without rules and an unknown request', async () => {
    await expect(
      approvals.request({ ...transfer(1), action: 'payroll.pay' }),
    ).rejects.toMatchObject({
      code: ApprovalErrorCode.UnknownAction,
    });
    await expect(approvals.approve('missing', officer)).rejects.toMatchObject({
      code: ApprovalErrorCode.UnknownRequest,
    });
  });

  it('refuses a policy whose action has no tier from zero', () => {
    expect(
      () =>
        new ApprovalPolicy([
          { action: 'a', fromAmountMinor: 10, approvals: 1, permission: 'p' },
        ]),
    ).toThrow('approval rules of a need a tier from 0');
  });
});
