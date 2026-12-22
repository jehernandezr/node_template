import { agreementsContract } from '../contract.ts';
import {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  AudienceKind,
} from '../enums/agreements.enum.ts';
import {
  AgreementsErrorCode,
  AgreementsRoute,
  AgreementsRpc,
} from '../enums/identifiers.enum.ts';
import {
  AudienceSchema,
  PublishAgreementVersionInputSchema,
} from '../schemas/agreement.schema.ts';

const FILE_ID = '0190f2a4-7b3c-7d4e-8f00-000000000001';
const SHA256 = Buffer.alloc(32, 7).toString('base64');

const publish = (audiences: unknown[]) => ({
  agreement: {
    key: 'terms-of-service',
    type: AgreementType.TermsOfService,
    subject: AgreementSubject.User,
    requirement: AgreementRequirement.Blocking,
    revocable: false,
    title: 'Terms of service',
    method: AcceptanceMethod.Click,
  },
  version: {
    fileId: FILE_ID,
    sha256: SHA256,
    language: 'es-CO',
    effectiveAt: '2026-12-01T00:00:00.000Z',
    change: AgreementChange.Major,
    graceDays: 30,
    audiences,
  },
});

describe('agreementsContract', () => {
  it('declares every AgreementsRpc value exactly once', () => {
    expect(
      Object.values(agreementsContract.rpcs)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(AgreementsRpc).sort());
  });

  it('declares every AgreementsRoute value exactly once', () => {
    expect(
      Object.values(agreementsContract.routes)
        .map((route) => route.id)
        .sort(),
    ).toEqual(Object.values(AgreementsRoute).sort());
  });

  it('catalogs every error code', () => {
    expect(
      agreementsContract.errors.AgreementsErrorCode.map(
        (entry) => entry.code,
      ).sort(),
    ).toEqual(Object.values(AgreementsErrorCode).sort());
  });

  it('takes a value for every audience but everyone', () => {
    expect(
      AudienceSchema.safeParse({ kind: AudienceKind.Everyone }).success,
    ).toBe(true);
    expect(
      AudienceSchema.safeParse({ kind: AudienceKind.Role, value: 'admin' })
        .success,
    ).toBe(true);
    expect(
      AudienceSchema.safeParse({ kind: AudienceKind.Everyone, value: 'x' })
        .success,
    ).toBe(false);
    expect(
      AudienceSchema.safeParse({ kind: AudienceKind.Region }).success,
    ).toBe(false);
  });

  it('needs at least one audience and a base64 SHA-256 on a version', () => {
    expect(
      PublishAgreementVersionInputSchema.safeParse(
        publish([{ kind: AudienceKind.Everyone }]),
      ).success,
    ).toBe(true);
    expect(
      PublishAgreementVersionInputSchema.safeParse(publish([])).success,
    ).toBe(false);
    const wrongHash = publish([{ kind: AudienceKind.Everyone }]);
    wrongHash.version.sha256 = 'not-a-hash';
    expect(
      PublishAgreementVersionInputSchema.safeParse(wrongHash).success,
    ).toBe(false);
  });
});
