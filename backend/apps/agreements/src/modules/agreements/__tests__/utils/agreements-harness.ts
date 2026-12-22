import {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  AudienceKind,
  type AgreementVersionView,
  type Audience,
  type PublishAgreementVersionInput,
} from '@contracts/agreements';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
  SequentialRandomSource,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import { createHash } from 'node:crypto';
import { AcceptanceCodes } from '../../application/acceptance-codes.ts';
import { IssueAcceptanceCodeUseCase } from '../../application/issue-acceptance-code.use-case.ts';
import { AcceptAgreementUseCase } from '../../application/accept-agreement.use-case.ts';
import { ListAcceptancesUseCase } from '../../application/list-acceptances.use-case.ts';
import { ListAgreementsUseCase } from '../../application/list-agreements.use-case.ts';
import { PendingAgreementsUseCase } from '../../application/pending-agreements.use-case.ts';
import { ArchiveEvidenceUseCase } from '../../application/archive-evidence.use-case.ts';
import { PurgeExpiredCodesUseCase } from '../../application/purge-expired-codes.use-case.ts';
import { PublishAgreementVersionUseCase } from '../../application/publish-agreement-version.use-case.ts';
import { RevokeAgreementUseCase } from '../../application/revoke-agreement.use-case.ts';
import { SubjectAcceptances } from '../../application/subject-acceptances.ts';
import type { AcceptanceEvidence } from '../../domain/acceptance.ts';
import type { AgreementSubjectContext } from '../../domain/agreement-subject-context.ts';
import { InMemoryAcceptanceCodeStore } from './doubles/in-memory-acceptance-code-store.ts';
import { KnownDeviceSignatures } from './doubles/known-device-signatures.ts';
import { InMemoryAgreementCatalog } from './doubles/in-memory-agreement-catalog.ts';
import { InMemoryTenantAcceptanceStore } from './doubles/in-memory-tenant-acceptance-store.ts';
import { InMemoryUserAcceptanceStore } from './doubles/in-memory-user-acceptance-store.ts';
import { RecordingCodeMailer } from './doubles/recording-code-mailer.ts';
import { RecordingEvidenceArchive } from './doubles/recording-evidence-archive.ts';

/** The agreements use cases over in-memory stores, with a fixed clock and sequential ids. */
export class AgreementsHarness {
  private static readonly ids = new SequentialIdGenerator();
  static readonly TENANT = AgreementsHarness.ids.next().toString();
  static readonly OTHER_TENANT = AgreementsHarness.ids.next().toString();
  /** A member of `TENANT` whose home tenant is `TENANT`. */
  static readonly ANA: AgreementSubjectContext = {
    tenantId: AgreementsHarness.TENANT,
    userId: AgreementsHarness.ids.next().toString(),
    homeTenantId: AgreementsHarness.TENANT,
    roles: ['member'],
    region: 'co',
  };
  static readonly EVIDENCE: AcceptanceEvidence = {
    ip: '203.0.113.7',
    userAgent: 'agreements-test',
    deviceId: null,
    traceId: null,
    signature: null,
  };

  readonly clock = new FixedClock();
  readonly transactions = new InMemoryTransactionManager();
  readonly bus = new RecordingMessageBus(this.transactions);
  readonly catalog = new InMemoryAgreementCatalog();
  readonly users = new InMemoryUserAcceptanceStore();
  readonly tenants = new InMemoryTenantAcceptanceStore();
  readonly codeStore = new InMemoryAcceptanceCodeStore();
  readonly mailer = new RecordingCodeMailer();
  readonly devices = new KnownDeviceSignatures();
  readonly archive = new RecordingEvidenceArchive();
  private readonly ids = new SequentialIdGenerator();
  private readonly acceptances = new SubjectAcceptances(
    this.users,
    this.tenants,
  );
  private readonly codes = new AcceptanceCodes(
    this.codeStore,
    this.mailer,
    this.ids,
    new SequentialRandomSource(),
    this.clock,
  );

  readonly publish = new PublishAgreementVersionUseCase(
    this.catalog,
    this.ids,
    this.clock,
  );
  readonly list = new ListAgreementsUseCase(this.catalog);
  readonly pending = new PendingAgreementsUseCase(
    this.catalog,
    this.acceptances,
    this.clock,
  );
  readonly accept = new AcceptAgreementUseCase(
    this.catalog,
    this.acceptances,
    this.bus,
    this.transactions,
    this.ids,
    this.clock,
    this.codes,
    this.devices,
  );
  readonly issueCode = new IssueAcceptanceCodeUseCase(
    this.catalog,
    this.codes,
    this.clock,
  );
  readonly revoke = new RevokeAgreementUseCase(
    this.catalog,
    this.acceptances,
    this.bus,
    this.transactions,
    this.clock,
  );
  readonly acceptancesOf = new ListAcceptancesUseCase(
    this.acceptances,
    this.catalog,
  );
  readonly archiveEvidence = new ArchiveEvidenceUseCase(
    this.catalog,
    this.acceptances,
    this.archive,
  );
  readonly purgeCodes = new PurgeExpiredCodesUseCase(
    this.codeStore,
    this.clock,
  );

  /**
   * The SHA-256 of a document text, as the contract writes it.
   * @param text Document text.
   * @returns Standard base64 of its digest.
   */
  static sha256(text: string): string {
    return createHash('sha256').update(text).digest('base64');
  }

  /**
   * A publish call for a blocking terms of service that binds each person, with the given changes.
   * @param overrides Parts of the agreement or the version to change.
   * @returns The input.
   */
  terms(
    overrides: {
      readonly key?: string;
      readonly subject?: AgreementSubject;
      readonly requirement?: AgreementRequirement;
      readonly revocable?: boolean;
      readonly type?: AgreementType;
      readonly text?: string;
      readonly effectiveAt?: Date;
      readonly change?: AgreementChange;
      readonly graceDays?: number;
      readonly audiences?: Audience[];
      readonly method?: AcceptanceMethod;
    } = {},
  ): PublishAgreementVersionInput {
    return {
      agreement: {
        key: overrides.key ?? 'terms-of-service',
        type: overrides.type ?? AgreementType.TermsOfService,
        subject: overrides.subject ?? AgreementSubject.User,
        requirement: overrides.requirement ?? AgreementRequirement.Blocking,
        revocable: overrides.revocable ?? false,
        title: 'Terms of service',
        method: overrides.method ?? AcceptanceMethod.Click,
      },
      version: {
        fileId: this.ids.next().toString(),
        sha256: AgreementsHarness.sha256(overrides.text ?? 'v1'),
        language: 'es-CO',
        effectiveAt: (overrides.effectiveAt ?? this.clock.now()).toISOString(),
        change: overrides.change ?? AgreementChange.Major,
        graceDays: overrides.graceDays ?? 30,
        audiences: overrides.audiences ?? [{ kind: AudienceKind.Everyone }],
      },
    };
  }

  /**
   * Accepts a version as a person, for the subject it binds.
   * @param version Published version.
   * @param subject Person or tenant.
   * @param person Who accepts.
   * @returns The acceptance.
   */
  acceptAs(
    version: AgreementVersionView,
    subject: AgreementSubject = AgreementSubject.User,
    person: AgreementSubjectContext = AgreementsHarness.ANA,
  ): ReturnType<AcceptAgreementUseCase['execute']> {
    return this.accept.execute({
      subject,
      context: person,
      versionId: version.versionId,
      sha256: version.sha256,
      evidence: AgreementsHarness.EVIDENCE,
      code: null,
      device: null,
    });
  }
}
