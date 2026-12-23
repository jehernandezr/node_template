import {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  AgreementsErrorCode,
  AgreementsEvent,
  AudienceKind,
  CheckPendingAgreementsRpc,
  PublishAgreementVersionRpc,
  type AcceptanceCodeView,
  type AcceptanceList,
  type AcceptanceView,
  type AgreementVersionView,
  type PendingAgreements,
  type PublishAgreementVersionInput,
} from '@contracts/agreements';
import { RecordClass } from '@contracts/files';
import { Permission } from '@contracts/identity';
import { EmailTemplate } from '@contracts/notifications';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { DispatchOutcome } from '@platform/messaging';
import { RpcOutcomeKind } from '@platform/primitives';
import { TenantIsolationCoverage } from '@platform/service/test-utils';
import { createHash } from 'node:crypto';
import { AcceptanceCodeStore } from '../modules/agreements/ports/acceptance-code-store.ts';
import { AgreementsTestApp } from './utils/index.ts';

const ids = new SequentialIdGenerator();
const ANA = ids.next().toString();
const BEA = ids.next().toString();
const CARLA = ids.next().toString();
const { TENANT_A, TENANT_B } = AgreementsTestApp;
const PUBLISHED_AT = new FixedClock();

const sha256 = (text: string): string =>
  createHash('sha256').update(text).digest('base64');

const version = (
  key: string,
  subject: AgreementSubject,
  overrides: Partial<PublishAgreementVersionInput['agreement']> = {},
): PublishAgreementVersionInput => ({
  agreement: {
    key,
    type: AgreementType.TermsOfService,
    subject,
    requirement: AgreementRequirement.Blocking,
    revocable: false,
    title: key,
    method: AcceptanceMethod.Click,
    ...overrides,
  },
  version: {
    fileId: ids.next().toString(),
    sha256: sha256(key),
    language: 'es-CO',
    effectiveAt: PUBLISHED_AT.now().toISOString(),
    change: AgreementChange.Major,
    graceDays: 30,
    audiences: [{ kind: AudienceKind.Everyone }],
  },
});

new ContainerRuntime(process.env).describeIfAvailable(
  'agreements on two shards',
  () => {
    jest.setTimeout(300_000);
    const app = new AgreementsTestApp();
    let terms: AgreementVersionView;
    let contract: AgreementVersionView;
    let marketing: AgreementVersionView;

    const publish = async (
      input: PublishAgreementVersionInput,
    ): Promise<AgreementVersionView> => {
      const outcome = await app
        .internal()
        .invoke(PublishAgreementVersionRpc, input);
      if (outcome.kind !== RpcOutcomeKind.Success) {
        throw new Error(`publish failed: ${JSON.stringify(outcome)}`);
      }
      return outcome.value as AgreementVersionView;
    };

    const shardRows = (shard: 0 | 1, sql: string) =>
      app.servers.shards()[shard].rows<Record<string, unknown>>(sql);

    beforeAll(async () => {
      await app.start();
      terms = await publish(version('terms', AgreementSubject.User));
      contract = await publish(version('msa', AgreementSubject.Tenant));
      marketing = await publish(
        version('marketing', AgreementSubject.User, {
          type: AgreementType.MarketingConsent,
          requirement: AgreementRequirement.Optional,
          revocable: true,
        }),
      );
    });

    afterAll(async () => {
      await app.stop();
    });

    it('gives every table with tenant rows on its shards row security or an exemption', async () => {
      const coverage = new TenantIsolationCoverage();

      for (const shard of app.servers.shards()) {
        await expect(coverage.gaps(shard)).resolves.toEqual([]);
      }
    });

    it('lists what a new person has to accept, blocking first', async () => {
      const client = await app.clientOf({ userId: BEA, tenantId: TENANT_B });

      const response = await client.get('/v1/agreements/pending');

      expect(response.status).toBe(200);
      const { items } = response.body as PendingAgreements;
      expect(items.map((i) => [i.versionId, i.blocking])).toEqual([
        [contract.versionId, true],
        [terms.versionId, true],
        [marketing.versionId, false],
      ]);
    });

    it('records an acceptance with its evidence in the home shard and announces it', async () => {
      const client = await app.clientOf({ userId: ANA, tenantId: TENANT_B });

      const accepted = await client.post(
        `/v1/agreements/versions/${terms.versionId}/acceptances`,
        { body: { sha256: terms.sha256 } },
      );
      const pending = await client.get('/v1/agreements/pending');

      expect(accepted.status).toBe(201);
      expect(accepted.body).toMatchObject({
        versionId: terms.versionId,
        acceptedBy: ANA,
        subject: AgreementSubject.User,
      });
      expect(
        (pending.body as PendingAgreements).items.map((i) => i.versionId),
      ).not.toContain(terms.versionId);
      const id = (accepted.body as AcceptanceView).acceptanceId;
      await expect(
        shardRows(
          1,
          `SELECT home_tenant_id, user_agent IS NOT NULL AS evidence FROM user_acceptances WHERE id = '${id}'`,
        ),
      ).resolves.toEqual([{ home_tenant_id: TENANT_B, evidence: true }]);
      await expect(
        shardRows(
          1,
          `SELECT envelope->>'type' AS type FROM outbox WHERE envelope->'data'->>'acceptanceId' = '${id}'`,
        ),
      ).resolves.toEqual([{ type: AgreementsEvent.Accepted }]);
    });

    it('refuses a hash that is not the document shown', async () => {
      const client = await app.clientOf({ userId: BEA, tenantId: TENANT_A });

      const response = await client.post(
        `/v1/agreements/versions/${terms.versionId}/acceptances`,
        { body: { sha256: sha256('another document') } },
      );

      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({
        code: AgreementsErrorCode.VersionHashMismatch,
      });
    });

    it('lets only a signer accept for the tenant, and only that tenant sees it', async () => {
      const path = `/v1/agreements/versions/${contract.versionId}/tenant-acceptances`;
      const member = await app.clientOf({ userId: BEA, tenantId: TENANT_A });
      const refused = await member.post(path, {
        body: { sha256: contract.sha256 },
      });
      const signer = await app.clientOf({
        userId: CARLA,
        tenantId: TENANT_A,
        permissions: [Permission.AgreementsSign],
      });
      const signed = await signer.post(path, {
        body: { sha256: contract.sha256 },
      });
      const elsewhere = await (
        await app.clientOf({ userId: BEA, tenantId: TENANT_B })
      ).get('/v1/agreements/pending');

      expect(refused.status).toBe(403);
      expect(signed.status).toBe(201);
      await expect(
        shardRows(0, `SELECT tenant_id FROM tenant_acceptances`),
      ).resolves.toEqual([{ tenant_id: TENANT_A }]);
      expect(
        (elsewhere.body as PendingAgreements).items.map((i) => i.versionId),
      ).toContain(contract.versionId);
    });

    it('withdraws a consent and lists it as withdrawn', async () => {
      const client = await app.clientOf({ userId: ANA, tenantId: TENANT_A });
      await client.post(
        `/v1/agreements/versions/${marketing.versionId}/acceptances`,
        { body: { sha256: marketing.sha256 } },
      );

      const revoked = await client.post(
        `/v1/agreements/${marketing.agreementId}/revocation`,
        { body: {} },
      );
      const listed = await client.get('/v1/agreements/acceptances');

      expect(revoked.status).toBe(200);
      expect(
        (listed.body as AcceptanceList).items.find(
          (a) => a.versionId === marketing.versionId,
        )?.revokedAt,
      ).toBe((revoked.body as AcceptanceView).revokedAt);
    });

    it('stores the evidence PDF of each acceptance in files, locked, and shows it on the acceptance', async () => {
      const client = await app.clientOf({ userId: ANA, tenantId: TENANT_B });

      const outcomes = await app.deliverOutbox(
        TENANT_B,
        AgreementsEvent.Accepted,
      );
      const listed = (await client.get('/v1/agreements/acceptances'))
        .body as AcceptanceList;
      const accepted = listed.items.find(
        (item) => item.versionId === terms.versionId,
      );
      const document = app.peers.documents.get(accepted?.acceptanceId ?? '');

      expect(outcomes.length).toBeGreaterThan(0);
      expect(new Set(outcomes)).toEqual(new Set([DispatchOutcome.Processed]));
      expect(accepted?.evidenceFileId).toBe(accepted?.acceptanceId);
      expect(document).toMatchObject({
        tenantId: TENANT_B,
        createdBy: { userId: ANA, homeTenantId: TENANT_B },
        contentType: 'application/pdf',
        recordClass: RecordClass.AgreementEvidence,
      });
      expect(
        Buffer.from(document?.contentBase64 ?? '', 'base64').toString('latin1'),
      ).toContain(`(Acceptance: ${accepted?.acceptanceId}) Tj`);
    });

    it('emails a code through notifications and accepts with it', async () => {
      const loan = await publish(
        version('loan', AgreementSubject.User, {
          method: AcceptanceMethod.Code,
        }),
      );
      const client = await app.clientOf({ userId: CARLA, tenantId: TENANT_B });

      const issued = await client.post(
        `/v1/agreements/versions/${loan.versionId}/codes`,
        { body: {} },
      );
      const { codeId } = issued.body as AcceptanceCodeView;
      const without = await client.post(
        `/v1/agreements/versions/${loan.versionId}/acceptances`,
        { body: { sha256: loan.sha256 } },
      );
      const accepted = await client.post(
        `/v1/agreements/versions/${loan.versionId}/acceptances`,
        {
          body: {
            sha256: loan.sha256,
            code: { codeId, code: app.peers.codeOf(codeId) },
          },
        },
      );

      expect(issued.status).toBe(201);
      expect(app.peers.emails.at(-1)).toMatchObject({
        messageId: codeId,
        template: EmailTemplate.AgreementCode,
      });
      expect(without.body).toMatchObject({
        code: AgreementsErrorCode.CodeRequired,
      });
      expect(accepted.status).toBe(201);
      expect(accepted.body).toMatchObject({ method: AcceptanceMethod.Code });
    });

    it('purges the codes of every shard that expired before the cutoff', async () => {
      const loan = await publish(
        version('advance', AgreementSubject.User, {
          method: AcceptanceMethod.Code,
        }),
      );
      for (const member of [
        { userId: CARLA, tenantId: TENANT_B },
        { userId: ANA, tenantId: TENANT_A },
      ]) {
        const client = await app.clientOf(member);
        await client.post(`/v1/agreements/versions/${loan.versionId}/codes`, {
          body: {},
        });
      }
      const codesOn = async (shard: 0 | 1) =>
        (await shardRows(shard, 'SELECT expires_at FROM acceptance_codes'))
          .length;
      const before = [await codesOn(0), await codesOn(1)];
      const [latest] = await shardRows(
        0,
        'SELECT max(expires_at) AS at FROM acceptance_codes',
      );

      const purged = await app
        .get(AcceptanceCodeStore)
        .purgeExpired(latest.at as Date);
      const after = [await codesOn(0), await codesOn(1)];

      expect(purged).toBe(before[0] + before[1] - 1);
      expect(after).toEqual([1, 0]);
    });

    it('answers the pending check of another service', async () => {
      const outcome = await app.internal().invoke(CheckPendingAgreementsRpc, {
        tenantId: TENANT_A,
        userId: BEA,
        homeTenantId: TENANT_A,
        roles: [],
        region: 'co',
        types: [AgreementType.MarketingConsent],
      });

      expect(outcome).toMatchObject({
        kind: RpcOutcomeKind.Success,
        value: { items: [{ versionId: marketing.versionId, blocking: false }] },
      });
    });
  },
);
