import {
  AgreementType,
  AgreementsErrorCode,
  CheckPendingAgreementsRpc,
  type CheckPendingInput,
  type PendingAgreements,
} from '@contracts/agreements';
import { PlatformErrorCode, ProblemDetailKey } from '@contracts/platform';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { RpcAgreementChecker } from '../rpc-agreement-checker.ts';
import { InMemoryAgreementChecker } from './utils/index.ts';

const ids = new SequentialIdGenerator();
const TENANT = ids.next().toString();
const ANA = ids.next().toString();
const BROKEN = ids.next().toString();

const subjectOf = (userId: string) => ({
  tenantId: TENANT,
  userId,
  homeTenantId: TENANT,
  roles: ['member'],
  region: 'co',
});

/** Fake agreements: answers what the in-memory checker holds and keeps each input it got. */
class PendingAgreementsStub extends RpcHandler<
  typeof CheckPendingAgreementsRpc
> {
  readonly inputs: CheckPendingInput[] = [];

  constructor(private readonly held: InMemoryAgreementChecker) {
    super();
  }

  override async handle(
    input: CheckPendingInput,
  ): Promise<HandlerResult<PendingAgreements>> {
    this.inputs.push(input);
    if (input.userId === BROKEN) {
      return { outcome: RpcOutcome.transientFailure('agreements is down') };
    }
    const items = await this.held.pending(input, input.types ?? []);
    return { outcome: RpcOutcome.success({ items: [...items] }) };
  }
}

const setup = () => {
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids: new SequentialIdGenerator(),
    calls: [CheckPendingAgreementsRpc],
  });
  const held = new InMemoryAgreementChecker();
  const stub = new PendingAgreementsStub(held);
  api.router.register(CheckPendingAgreementsRpc, stub);
  return {
    held,
    stub,
    checker: new RpcAgreementChecker(api.client, new SequentialIdGenerator()),
  };
};

describe('RpcAgreementChecker', () => {
  it('asks agreements for the person, the active tenant and the types of the route', async () => {
    const { checker, stub } = setup();

    await checker.pending(subjectOf(ANA), [AgreementType.TermsOfService]);

    expect(stub.inputs).toEqual([
      { ...subjectOf(ANA), types: [AgreementType.TermsOfService] },
    ]);
  });

  it('rejects a blocking agreement with REQUIRED and names it in the public details', async () => {
    const { checker, held } = setup();
    held.leavePending(ANA, {
      key: 'terms',
      type: AgreementType.TermsOfService,
      blocking: true,
    });
    held.leavePending(ANA, {
      key: 'privacy',
      type: AgreementType.PrivacyPolicy,
      blocking: true,
    });

    await expect(
      checker.enforce(subjectOf(ANA), [
        AgreementType.TermsOfService,
        AgreementType.PrivacyPolicy,
      ]),
    ).rejects.toMatchObject({
      code: AgreementsErrorCode.AcceptanceRequired,
      details: { [ProblemDetailKey.Agreements]: 'terms,privacy' },
    });
  });

  it('lets through an agreement that does not block yet', async () => {
    const { checker, held } = setup();
    held.leavePending(ANA, {
      key: 'terms-v2',
      type: AgreementType.TermsOfService,
      blocking: false,
    });

    await expect(
      checker.enforce(subjectOf(ANA), [AgreementType.TermsOfService]),
    ).resolves.toBeUndefined();
  });

  it('answers DEPENDENCY.UNAVAILABLE when agreements does not answer', async () => {
    const { checker } = setup();

    await expect(
      checker.enforce(subjectOf(BROKEN), [AgreementType.TermsOfService]),
    ).rejects.toMatchObject({ code: PlatformErrorCode.DependencyUnavailable });
  });
});
