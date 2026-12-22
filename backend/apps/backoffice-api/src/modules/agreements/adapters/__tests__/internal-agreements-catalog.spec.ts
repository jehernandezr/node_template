import {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  AgreementsErrorCode,
  AudienceKind,
  ListAgreementsRpc,
  PublishAgreementVersionRpc,
  type AgreementList,
  type AgreementVersionView,
  type PublishAgreementVersionInput,
} from '@contracts/agreements';
import { PlatformErrorCode } from '@contracts/platform';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalAgreementsCatalog } from '../internal-agreements-catalog.ts';

const ids = new SequentialIdGenerator();
const clock = new FixedClock();

const INPUT: PublishAgreementVersionInput = {
  agreement: {
    key: 'terms',
    type: AgreementType.TermsOfService,
    subject: AgreementSubject.User,
    requirement: AgreementRequirement.Blocking,
    revocable: false,
    title: 'Terms',
    method: AcceptanceMethod.Click,
  },
  version: {
    fileId: ids.next().toString(),
    sha256: 'n4bQgYhMfWWaL+qgxVrQFaO/TxsrC4Is0V1sFbDwCgg=',
    language: 'es-CO',
    effectiveAt: clock.now().toISOString(),
    change: AgreementChange.Major,
    graceDays: 30,
    audiences: [{ kind: AudienceKind.Everyone }],
  },
};

const VERSION: AgreementVersionView = {
  versionId: ids.next().toString(),
  agreementId: ids.next().toString(),
  version: 1,
  fileId: INPUT.version.fileId,
  sha256: INPUT.version.sha256,
  language: INPUT.version.language,
  effectiveAt: INPUT.version.effectiveAt,
  change: INPUT.version.change,
  graceDays: INPUT.version.graceDays,
  audiences: INPUT.version.audiences,
  publishedAt: clock.now().toISOString(),
};

/** Agreements' list, with one agreement. */
class OneAgreement extends RpcHandler<typeof ListAgreementsRpc> {
  override async handle(): Promise<HandlerResult<AgreementList>> {
    return {
      outcome: RpcOutcome.success({
        items: [
          {
            ...INPUT.agreement,
            agreementId: VERSION.agreementId,
            versions: [VERSION],
          },
        ],
      }),
    };
  }
}

/** Agreements' publication, which answers what the test sets. */
class Publication extends RpcHandler<typeof PublishAgreementVersionRpc> {
  outcome: RpcOutcome<AgreementVersionView> = RpcOutcome.success(VERSION);

  override async handle(): Promise<HandlerResult<AgreementVersionView>> {
    return { outcome: this.outcome };
  }
}

const setup = () => {
  const api = new InProcessInternalApi({
    clock,
    ids,
    calls: [ListAgreementsRpc, PublishAgreementVersionRpc],
  });
  const publication = new Publication();
  api.router.register(ListAgreementsRpc, new OneAgreement());
  api.router.register(PublishAgreementVersionRpc, publication);
  return {
    publication,
    catalog: new InternalAgreementsCatalog(api.client, ids),
  };
};

describe('InternalAgreementsCatalog', () => {
  it('lists the agreements and publishes a version', async () => {
    const { catalog } = setup();

    const list = await catalog.list();
    const published = await catalog.publish(INPUT);

    expect(list.items.map((item) => item.key)).toEqual(['terms']);
    expect(published).toEqual(VERSION);
  });

  it('turns a refused version into a conflict that names the agreements code', async () => {
    const { catalog, publication } = setup();
    publication.outcome = RpcOutcome.businessError(
      AgreementsErrorCode.VersionOutOfOrder,
    );

    await expect(catalog.publish(INPUT)).rejects.toMatchObject({
      code: PlatformErrorCode.ConflictVersionMismatch,
      details: { key: 'terms', cause: AgreementsErrorCode.VersionOutOfOrder },
    });
  });
});
