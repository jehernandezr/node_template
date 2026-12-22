import {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  AgreementsErrorCode,
  AgreementsEvent,
  AgreementsLimits,
  AudienceKind,
  type AgreementAcceptedPayload,
} from '@contracts/agreements';
import { DurationMs } from '@platform/kernel';
import { AcceptAgreementUseCase } from '../application/accept-agreement.use-case.ts';
import { ArchiveEvidenceUseCase } from '../application/archive-evidence.use-case.ts';
import { RecordingEvidenceArchive } from './utils/doubles/recording-evidence-archive.ts';
import { AgreementsHarness } from './utils/index.ts';

const { ANA, TENANT, OTHER_TENANT } = AgreementsHarness;

describe('agreements', () => {
  let h: AgreementsHarness;

  beforeEach(() => {
    h = new AgreementsHarness();
  });

  describe('publishing', () => {
    it('creates the agreement on its first version, which is always major', async () => {
      const v1 = await h.publish.execute(
        h.terms({ change: AgreementChange.Minor }),
      );

      expect(v1).toMatchObject({ version: 1, change: AgreementChange.Major });
      const { items } = await h.list.execute();
      expect(items).toHaveLength(1);
      expect(items[0]?.versions.map((v) => v.versionId)).toEqual([
        v1.versionId,
      ]);
    });

    it('returns the latest version when the same document is published again', async () => {
      const input = h.terms();
      const first = await h.publish.execute(input);

      const again = await h.publish.execute(input);

      expect(again.versionId).toBe(first.versionId);
      expect((await h.list.execute()).items[0]?.versions).toHaveLength(1);
    });

    it('refuses a key that names an agreement with another subject', async () => {
      await h.publish.execute(h.terms());

      await expect(
        h.publish.execute(
          h.terms({ subject: AgreementSubject.Tenant, text: 'v2' }),
        ),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.AgreementConflict });
    });

    it('refuses a version that takes effect before the latest one', async () => {
      await h.publish.execute(h.terms());

      await expect(
        h.publish.execute(
          h.terms({
            text: 'v2',
            effectiveAt: new Date(h.clock.now().getTime() - DurationMs.Day),
          }),
        ),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.VersionOutOfOrder });
    });
  });

  describe('pending', () => {
    it('blocks a blocking agreement never accepted', async () => {
      const v1 = await h.publish.execute(h.terms());

      const { items } = await h.pending.execute(ANA);

      expect(items).toEqual([
        expect.objectContaining({ versionId: v1.versionId, blocking: true }),
      ]);
      expect(items[0]?.dueAt).toBeUndefined();
    });

    it('lists an optional agreement without blocking', async () => {
      await h.publish.execute(
        h.terms({
          key: 'marketing',
          type: AgreementType.MarketingConsent,
          requirement: AgreementRequirement.Optional,
        }),
      );

      const { items } = await h.pending.execute(ANA);

      expect(items.map((i) => i.blocking)).toEqual([false]);
    });

    it('ignores a version that has not taken effect yet', async () => {
      await h.publish.execute(
        h.terms({
          effectiveAt: new Date(h.clock.now().getTime() + DurationMs.Day),
        }),
      );

      expect((await h.pending.execute(ANA)).items).toEqual([]);
    });

    it('filters by agreement type', async () => {
      await h.publish.execute(h.terms());

      const { items } = await h.pending.execute(ANA, [
        AgreementType.PrivacyPolicy,
      ]);

      expect(items).toEqual([]);
    });

    it('applies a version only to its audiences', async () => {
      await h.publish.execute(
        h.terms({
          audiences: [
            { kind: AudienceKind.Tenant, value: OTHER_TENANT },
            { kind: AudienceKind.Region, value: 'us' },
            { kind: AudienceKind.Role, value: 'owner' },
          ],
        }),
      );

      expect((await h.pending.execute(ANA)).items).toEqual([]);
      expect(
        (await h.pending.execute({ ...ANA, roles: ['owner'] })).items,
      ).toHaveLength(1);
    });

    it('keeps an acceptance across a minor version', async () => {
      await h.acceptAs(await h.publish.execute(h.terms()));
      await h.publish.execute(
        h.terms({ text: 'v1.1', change: AgreementChange.Minor }),
      );

      expect((await h.pending.execute(ANA)).items).toEqual([]);
    });

    it('gives a new major version its grace period before it blocks', async () => {
      await h.acceptAs(await h.publish.execute(h.terms()));
      const v2 = await h.publish.execute(
        h.terms({ text: 'v2', graceDays: 10 }),
      );

      const during = await h.pending.execute(ANA);
      const dueAt = new Date(
        h.clock.now().getTime() + 10 * DurationMs.Day,
      ).toISOString();
      h.clock.advance(10 * DurationMs.Day);
      const after = await h.pending.execute(ANA);

      expect(during.items).toEqual([
        expect.objectContaining({
          versionId: v2.versionId,
          blocking: false,
          dueAt,
        }),
      ]);
      expect(after.items.map((i) => i.blocking)).toEqual([true]);
    });

    it('reads tenant agreements from the active tenant', async () => {
      const contract = await h.publish.execute(
        h.terms({ key: 'msa', subject: AgreementSubject.Tenant }),
      );
      await h.acceptAs(contract, AgreementSubject.Tenant);

      expect((await h.pending.execute(ANA)).items).toEqual([]);
      expect(
        (await h.pending.execute({ ...ANA, tenantId: OTHER_TENANT })).items,
      ).toHaveLength(1);
    });
  });

  describe('accepting', () => {
    it('stores the evidence under the home tenant and publishes the event', async () => {
      const v1 = await h.publish.execute(h.terms());

      const acceptance = await h.acceptAs(v1);

      expect(acceptance).toMatchObject({
        versionId: v1.versionId,
        acceptedBy: ANA.userId,
        subject: AgreementSubject.User,
      });
      expect(h.users.table.rows).toEqual([
        expect.objectContaining({
          tenantId: TENANT,
          sha256: v1.sha256,
          evidence: AgreementsHarness.EVIDENCE,
        }),
      ]);
      expect(h.bus.types()).toEqual([AgreementsEvent.Accepted]);
    });

    it('returns the acceptance in force when the version was already accepted', async () => {
      const v1 = await h.publish.execute(h.terms());
      const first = await h.acceptAs(v1);

      const again = await h.acceptAs(v1);

      expect(again.acceptanceId).toBe(first.acceptanceId);
      expect(h.bus.types()).toEqual([AgreementsEvent.Accepted]);
    });

    it.each([
      [
        'an unknown version',
        AgreementsErrorCode.VersionNotFound,
        { versionId: AgreementsHarness.TENANT },
      ],
      [
        'a hash that is not the document shown',
        AgreementsErrorCode.VersionHashMismatch,
        { sha256: AgreementsHarness.sha256('other') },
      ],
      [
        'the other subject',
        AgreementsErrorCode.WrongSubject,
        { subject: AgreementSubject.Tenant },
      ],
    ])('refuses %s', async (_case, code, change) => {
      const v1 = await h.publish.execute(h.terms());

      await expect(
        h.accept.execute({
          subject: AgreementSubject.User,
          context: ANA,
          versionId: v1.versionId,
          sha256: v1.sha256,
          evidence: AgreementsHarness.EVIDENCE,
          code: null,
          device: null,
          ...change,
        }),
      ).rejects.toMatchObject({ code });
      expect(h.users.table.rows).toEqual([]);
    });

    it('refuses a version that is no longer in force', async () => {
      const v1 = await h.publish.execute(h.terms());
      await h.publish.execute(h.terms({ text: 'v2' }));

      await expect(h.acceptAs(v1)).rejects.toMatchObject({
        code: AgreementsErrorCode.VersionNotCurrent,
      });
    });

    it('refuses a person outside the audiences', async () => {
      const v1 = await h.publish.execute(
        h.terms({ audiences: [{ kind: AudienceKind.Region, value: 'us' }] }),
      );

      await expect(h.acceptAs(v1)).rejects.toMatchObject({
        code: AgreementsErrorCode.NotInAudience,
      });
    });
  });

  describe('accepting with a code', () => {
    const signed = (harness: AgreementsHarness) =>
      harness.publish.execute(
        harness.terms({ key: 'loan', method: AcceptanceMethod.Code }),
      );

    const acceptWith = (
      version: { versionId: string; sha256: string },
      code: { codeId: string; code: string } | null,
    ) =>
      h.accept.execute({
        subject: AgreementSubject.User,
        context: ANA,
        versionId: version.versionId,
        sha256: version.sha256,
        evidence: AgreementsHarness.EVIDENCE,
        code,
        device: null,
      });

    it('emails a code that accepts the version once and records the method', async () => {
      const v1 = await signed(h);

      const issued = await h.issueCode.execute(ANA, v1.versionId);
      const accepted = await acceptWith(v1, {
        codeId: issued.codeId,
        code: h.mailer.codeOf(issued.codeId),
      });

      expect(issued.expiresAt).toBe(
        new Date(
          h.clock.now().getTime() +
            AgreementsLimits.codeTtlMinutes * DurationMs.Minute,
        ).toISOString(),
      );
      expect(h.mailer.sent.get(issued.codeId)?.user).toEqual({
        userId: ANA.userId,
        homeTenantId: ANA.homeTenantId,
      });
      expect(accepted.method).toBe(AcceptanceMethod.Code);
      expect(h.codeStore.codes.get(issued.codeId)?.usedAt).toEqual(
        h.clock.now(),
      );
    });

    it('asks for the code when it is missing', async () => {
      const v1 = await signed(h);

      await expect(acceptWith(v1, null)).rejects.toMatchObject({
        code: AgreementsErrorCode.CodeRequired,
      });
    });

    it('stops a code after too many wrong tries, even with the right digits', async () => {
      const v1 = await signed(h);
      const { codeId } = await h.issueCode.execute(ANA, v1.versionId);
      const right = h.mailer.codeOf(codeId);
      const wrong = right === '000000' ? '111111' : '000000';

      for (let i = 0; i < AgreementsLimits.codeAttemptsMax; i += 1) {
        await expect(
          acceptWith(v1, { codeId, code: wrong }),
        ).rejects.toMatchObject({ code: AgreementsErrorCode.CodeInvalid });
      }

      await expect(
        acceptWith(v1, { codeId, code: right }),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.CodeInvalid });
      expect(h.users.table.rows).toEqual([]);
    });

    it('refuses an expired code', async () => {
      const v1 = await signed(h);
      const { codeId } = await h.issueCode.execute(ANA, v1.versionId);
      h.clock.advance(AgreementsLimits.codeTtlMinutes * DurationMs.Minute);

      await expect(
        acceptWith(v1, { codeId, code: h.mailer.codeOf(codeId) }),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.CodeInvalid });
    });

    it('refuses a code of another person', async () => {
      const v1 = await signed(h);
      const { codeId } = await h.issueCode.execute(
        { ...ANA, userId: AgreementsHarness.OTHER_TENANT },
        v1.versionId,
      );

      await expect(
        acceptWith(v1, { codeId, code: h.mailer.codeOf(codeId) }),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.CodeInvalid });
    });

    it('sends no code for an agreement accepted with a click', async () => {
      const v1 = await h.publish.execute(h.terms());

      await expect(
        h.issueCode.execute(ANA, v1.versionId),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.CodeNotNeeded });
      expect(h.mailer.sent.size).toBe(0);
    });

    it('purges the codes a day after they expire, used or not', async () => {
      const v1 = await signed(h);
      await h.issueCode.execute(ANA, v1.versionId);
      const used = await h.issueCode.execute(ANA, v1.versionId);
      await acceptWith(v1, {
        codeId: used.codeId,
        code: h.mailer.codeOf(used.codeId),
      });
      const ttl = AgreementsLimits.codeTtlMinutes * DurationMs.Minute;

      h.clock.advance(ttl + DurationMs.Day - DurationMs.Minute);
      const early = await h.purgeCodes.execute();
      h.clock.advance(2 * DurationMs.Minute);
      const late = await h.purgeCodes.execute();

      expect([early, late]).toEqual([0, 2]);
      expect(h.codeStore.codes.size).toBe(0);
    });
  });

  describe('signing with a device', () => {
    const DEVICE = {
      deviceId: 'dv1_device',
      timestamp: '2026-12-01T00:00:00.000Z',
      nonce: 'bm9uY2Utb2YtYS1zaWduYXR1cmU',
      signature: 'c2lnbmF0dXJlLW9mLXRoZS1kZXZpY2U',
    };

    const contract = (harness: AgreementsHarness, subject: AgreementSubject) =>
      harness.publish.execute(
        harness.terms({
          key: 'contract',
          subject,
          method: AcceptanceMethod.DeviceSignature,
        }),
      );

    const signWith = (
      version: { versionId: string; sha256: string },
      subject: AgreementSubject,
      device: typeof DEVICE | null,
    ) =>
      h.accept.execute({
        subject,
        context: ANA,
        versionId: version.versionId,
        sha256: version.sha256,
        evidence: AgreementsHarness.EVIDENCE,
        code: null,
        device,
      });

    it.each([AgreementSubject.User, AgreementSubject.Tenant])(
      'keeps the device and its signature of the %s acceptance route, version and hash as evidence',
      async (subject) => {
        const v1 = await contract(h, subject);
        h.devices.register(
          ANA.userId,
          AcceptAgreementUseCase.actionOf(subject),
          [v1.versionId, v1.sha256],
          DEVICE,
        );

        const accepted = await signWith(v1, subject, DEVICE);

        const rows = [...h.users.table.rows, ...h.tenants.table.rows];
        expect(accepted.method).toBe(AcceptanceMethod.DeviceSignature);
        expect(rows.map((r) => r.evidence)).toEqual([
          {
            ...AgreementsHarness.EVIDENCE,
            deviceId: DEVICE.deviceId,
            signature: DEVICE.signature,
          },
        ]);
      },
    );

    it('asks for the signature when it is missing', async () => {
      const v1 = await contract(h, AgreementSubject.User);

      await expect(
        signWith(v1, AgreementSubject.User, null),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.SignatureRequired });
    });

    it('refuses a signature identity does not verify', async () => {
      const v1 = await contract(h, AgreementSubject.User);

      await expect(
        signWith(v1, AgreementSubject.User, DEVICE),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.SignatureInvalid });
      expect(h.users.table.rows).toEqual([]);
    });
  });

  describe('archiving the evidence', () => {
    const acceptedOf = (harness: AgreementsHarness): AgreementAcceptedPayload =>
      harness.bus.messages.at(-1)?.data as AgreementAcceptedPayload;

    it('stores a PDF of the acceptance once and shows its file on the acceptance', async () => {
      const v1 = await h.publish.execute(h.terms());
      const accepted = await h.acceptAs(v1);

      const first = await h.archiveEvidence.execute(acceptedOf(h));
      const again = await h.archiveEvidence.execute(acceptedOf(h));
      const [listed] = (await h.acceptancesOf.execute(ANA)).items;
      const pdf = Buffer.from(
        h.archive.stored.get(accepted.acceptanceId) ?? [],
      ).toString('latin1');

      expect([first, again]).toEqual([
        RecordingEvidenceArchive.fileOf(accepted.acceptanceId),
        RecordingEvidenceArchive.fileOf(accepted.acceptanceId),
      ]);
      expect(h.archive.stored.size).toBe(1);
      expect(h.bus.messages.at(-1)?.tenantId).toBe(TENANT);
      expect(listed?.evidenceFileId).toBe(first);
      expect(pdf.startsWith('%PDF-1.4')).toBe(true);
      expect(pdf).toContain(`(Acceptance: ${accepted.acceptanceId}) Tj`);
      expect(pdf).toContain(
        `(IP address: ${AgreementsHarness.EVIDENCE.ip}) Tj`,
      );
    });

    it('archives the evidence of a tenant acceptance in the tenant', async () => {
      const v1 = await h.publish.execute(
        h.terms({ key: 'msa', subject: AgreementSubject.Tenant }),
      );
      const accepted = await h.acceptAs(v1, AgreementSubject.Tenant);

      const fileId = await h.archiveEvidence.execute(acceptedOf(h));

      expect(fileId).toBe(
        RecordingEvidenceArchive.fileOf(accepted.acceptanceId),
      );
      expect(h.tenants.table.rows[0]?.evidenceFileId).toBe(fileId);
    });

    it('lists the device and its signature in the evidence of a signed acceptance', async () => {
      const v1 = await h.publish.execute(h.terms());
      await h.acceptAs(v1);
      const [acceptance] = h.users.table.rows;
      const agreement = await h.catalog.byId(v1.agreementId);
      if (acceptance === undefined || agreement === null) {
        throw new Error('the acceptance was not stored');
      }

      const lines = ArchiveEvidenceUseCase.linesOf(
        {
          ...acceptance,
          evidence: {
            ...acceptance.evidence,
            deviceId: 'device-1',
            signature: 'sig',
          },
        },
        agreement,
      );

      expect(lines).toEqual(
        expect.arrayContaining(['Device: device-1', 'Device signature: sig']),
      );
    });
  });

  describe('revoking', () => {
    const consent = (harness: AgreementsHarness) =>
      harness.terms({
        key: 'marketing',
        type: AgreementType.MarketingConsent,
        requirement: AgreementRequirement.Optional,
        revocable: true,
      });

    it('withdraws every acceptance in force and publishes the event', async () => {
      const v1 = await h.publish.execute(consent(h));
      await h.acceptAs(v1);
      h.clock.advance(DurationMs.Hour);

      const revoked = await h.revoke.execute({
        subject: AgreementSubject.User,
        context: ANA,
        agreementId: v1.agreementId,
      });

      expect(revoked.revokedAt).toBe(h.clock.now().toISOString());
      expect(h.users.table.rows.map((r) => r.revokedAt)).toEqual([
        h.clock.now(),
      ]);
      expect(h.bus.types()).toEqual([
        AgreementsEvent.Accepted,
        AgreementsEvent.Revoked,
      ]);
      expect((await h.pending.execute(ANA)).items).toHaveLength(1);
    });

    it('refuses an agreement that cannot be revoked', async () => {
      const v1 = await h.publish.execute(h.terms());
      await h.acceptAs(v1);

      await expect(
        h.revoke.execute({
          subject: AgreementSubject.User,
          context: ANA,
          agreementId: v1.agreementId,
        }),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.NotRevocable });
    });

    it('refuses a consent that was not given', async () => {
      const v1 = await h.publish.execute(consent(h));

      await expect(
        h.revoke.execute({
          subject: AgreementSubject.User,
          context: ANA,
          agreementId: v1.agreementId,
        }),
      ).rejects.toMatchObject({ code: AgreementsErrorCode.NotAccepted });
    });
  });

  it('lists the acceptances of the person and of the active tenant, newest first', async () => {
    const terms = await h.publish.execute(h.terms());
    const contract = await h.publish.execute(
      h.terms({ key: 'msa', subject: AgreementSubject.Tenant }),
    );
    await h.acceptAs(terms);
    h.clock.advance(DurationMs.Minute);
    await h.acceptAs(contract, AgreementSubject.Tenant);

    const { items } = await h.acceptancesOf.execute(ANA);

    expect(items.map((i) => [i.versionId, i.key, i.revocable])).toEqual([
      [contract.versionId, 'msa', false],
      [terms.versionId, 'terms-of-service', false],
    ]);
    expect(items[1]?.title).toBe('Terms of service');
  });
});
