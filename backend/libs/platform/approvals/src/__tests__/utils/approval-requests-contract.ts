import { FixedClock } from '@platform/kernel/test-utils';
import type { ApprovalRequests } from '../../approval-requests.ts';
import { ApprovalStatus } from '../../approval-status.enum.ts';
import { ApprovalErrorCode } from '../../errors/approval-error-code.enum.ts';
import { ApprovalRequestSamples } from './approval-request-samples.ts';

/** Creates the store under test, empty, for one tenant, and gives fresh ids. */
export interface ApprovalRequestsFixture {
  readonly requests: ApprovalRequests;
  readonly nextId: () => string;
}

/**
 * Behaviour every `ApprovalRequests` adapter shares.
 * @param name Name of the adapter.
 * @param create Creates an empty store.
 */
export function runApprovalRequestsContract(
  name: string,
  create: () => ApprovalRequestsFixture | Promise<ApprovalRequestsFixture>,
): void {
  describe(`ApprovalRequests contract: ${name}`, () => {
    const approver = { userId: 'checker', permissions: ['transfers:approve'] };
    let fixture: ApprovalRequestsFixture;

    beforeEach(async () => {
      fixture = await create();
    });

    it('stores a request and reads back every field', async () => {
      const request = ApprovalRequestSamples.pending(fixture.nextId());

      await fixture.requests.insert(request);

      expect(
        (await fixture.requests.find(request.snapshot().id))?.snapshot(),
      ).toEqual(request.snapshot());
      expect(await fixture.requests.find(fixture.nextId())).toBeNull();
    });

    it('saves a decision with its approvals and moves the version forward', async () => {
      const request = ApprovalRequestSamples.pending(fixture.nextId());
      await fixture.requests.insert(request);
      const read = await fixture.requests.find(request.snapshot().id);
      read?.approve(approver, new FixedClock().now());

      if (read !== null && read !== undefined) {
        await fixture.requests.update(read);
      }

      const saved = (
        await fixture.requests.find(request.snapshot().id)
      )?.snapshot();
      expect(saved?.approvals).toEqual([
        { approverId: 'checker', at: new FixedClock().now() },
      ]);
      expect(saved?.version).toBe(2);
    });

    it('refuses the second of two decisions taken on the same version', async () => {
      const request = ApprovalRequestSamples.pending(fixture.nextId());
      await fixture.requests.insert(request);
      const first = await fixture.requests.find(request.snapshot().id);
      const second = await fixture.requests.find(request.snapshot().id);
      const at = new FixedClock().now();
      first?.approve(approver, at);
      second?.reject(
        { userId: 'other', permissions: approver.permissions },
        'no',
        at,
      );

      if (first !== null && second !== null) {
        await fixture.requests.update(first);
        await expect(fixture.requests.update(second)).rejects.toMatchObject({
          code: ApprovalErrorCode.ConcurrentChange,
        });
      }
      expect(
        (await fixture.requests.find(request.snapshot().id))?.snapshot().status,
      ).toBe(ApprovalStatus.Pending);
    });

    it('lists only the pending requests whose expiry passed, oldest first', async () => {
      const soon = ApprovalRequestSamples.pending(fixture.nextId(), 1000);
      const sooner = ApprovalRequestSamples.pending(fixture.nextId(), 500);
      const later = ApprovalRequestSamples.pending(fixture.nextId());
      for (const request of [soon, sooner, later]) {
        await fixture.requests.insert(request);
      }
      const at = new Date(new FixedClock().now().getTime() + 1000);

      const due = await fixture.requests.due(at, 10);

      expect(due.map((request) => request.snapshot().id)).toEqual([
        sooner.snapshot().id,
        soon.snapshot().id,
      ]);
      expect(await fixture.requests.due(at, 1)).toHaveLength(1);
    });
  });
}
