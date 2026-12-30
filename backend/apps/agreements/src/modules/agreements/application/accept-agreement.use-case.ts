import { Injectable } from '@nestjs/common';
import {
  AcceptanceMethod,
  AgreementAcceptedEvent,
  AgreementSubject,
  AgreementsErrorCode,
  AgreementsRoute,
  type AcceptanceView,
} from '@contracts/agreements';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import type { Acceptance, AcceptanceEvidence } from '../domain/acceptance.ts';
import type { AgreementVersion } from '../domain/agreement-version.ts';
import { AgreementsError } from '../domain/agreements.error.ts';
import { AudienceRule } from '../domain/audience-rule.ts';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { DeviceSignatures } from '../ports/device-signatures.ts';
import { AgreementViews } from './agreement-views.ts';
import { AcceptanceCodes } from './acceptance-codes.ts';
import { SubjectAcceptances } from './subject-acceptances.ts';
import type { DeviceSignatureFields } from '@contracts/identity';
import type { AcceptanceCodeProof } from '@contracts/agreements';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';

/** A person accepts a version for themselves or for their active tenant. */
export interface AcceptAgreementInput {
  readonly subject: AgreementSubject;
  readonly context: AgreementSubjectContext;
  readonly versionId: string;
  readonly sha256: string;
  readonly evidence: AcceptanceEvidence;
  /** The emailed code, for an agreement accepted with a code. */
  readonly code: AcceptanceCodeProof | null;
  /** The device's signature, for an agreement signed with a device. */
  readonly device: DeviceSignatureFields | null;
}

/**
 * Records that a person accepted the version in force of an agreement, for themselves or for their tenant, with the
 * request as evidence, and publishes `AgreementAccepted`. An acceptance that already reaches the version is returned
 * as it is.
 */
@Injectable()
export class AcceptAgreementUseCase {
  constructor(
    private readonly catalog: AgreementCatalog,
    private readonly acceptances: SubjectAcceptances,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly codes: AcceptanceCodes,
    private readonly devices: DeviceSignatures,
  ) {}

  /**
   * Accepts the version.
   * @param input Subject, person, version, hash shown and evidence.
   * @returns The acceptance.
   * @throws AgreementsError `VERSION.NOT_FOUND`; `ACCEPTANCE.WRONG_SUBJECT` if the agreement binds the other subject;
   *   `VERSION.NOT_CURRENT` if it is not the version in force; `VERSION.HASH_MISMATCH` if the hash is not its
   *   document's; `ACCEPTANCE.NOT_IN_AUDIENCE` if it does not apply to the person; `CODE.REQUIRED` without the code
   *   an agreement accepted with a code needs; `CODE.INVALID` if that code does not hold; `SIGNATURE.REQUIRED` without
   *   the device signature an agreement signed with a device needs; `SIGNATURE.INVALID` if it does not hold.
   */
  async execute(input: AcceptAgreementInput): Promise<AcceptanceView> {
    const agreement = await this.catalog.byVersion(input.versionId);
    if (agreement === null) {
      throw new AgreementsError(AgreementsErrorCode.VersionNotFound);
    }
    if (agreement.definition.subject !== input.subject) {
      throw new AgreementsError(AgreementsErrorCode.WrongSubject);
    }
    const now = this.clock.now();
    const current = agreement.current(now);
    if (current?.id !== input.versionId) {
      throw new AgreementsError(AgreementsErrorCode.VersionNotCurrent);
    }
    if (current.sha256 !== input.sha256) {
      throw new AgreementsError(AgreementsErrorCode.VersionHashMismatch);
    }
    if (!AudienceRule.applies(current.audiences, input.context)) {
      throw new AgreementsError(AgreementsErrorCode.NotInAudience);
    }
    const store = this.acceptances.storeOf(input.subject, input.context);
    const held = SubjectAcceptances.inForce(await store.list(), agreement.id);
    if (held !== null && held.version >= current.version) {
      return AgreementViews.acceptance(held, agreement);
    }
    const method = agreement.definition.method;
    if (method === AcceptanceMethod.Code) {
      if (input.code === null) {
        throw new AgreementsError(AgreementsErrorCode.CodeRequired);
      }
      await this.codes.spend(
        {
          userId: input.context.userId,
          homeTenantId: input.context.homeTenantId,
        },
        current.id,
        input.code,
      );
    }
    const evidence = await this.evidenceOf(input, method, current);
    const acceptance: Acceptance = {
      id: this.ids.next().toString(),
      tenantId: SubjectAcceptances.tenantOf(input.subject, input.context),
      userId: input.context.userId,
      subject: input.subject,
      agreementId: agreement.id,
      versionId: current.id,
      version: current.version,
      sha256: current.sha256,
      method,
      acceptedAt: now,
      revokedAt: null,
      evidenceFileId: null,
      evidence,
    };
    await this.transactions.runInTransaction(async () => {
      await store.add(acceptance);
      await this.bus.publish(
        AgreementAcceptedEvent,
        {
          tenantId: acceptance.tenantId,
          userId: acceptance.userId,
          subject: acceptance.subject,
          agreementId: agreement.id,
          key: agreement.definition.key,
          type: agreement.definition.type,
          versionId: acceptance.versionId,
          version: acceptance.version,
          acceptanceId: acceptance.id,
          acceptedAt: now.toISOString(),
        },
        { tenantId: acceptance.tenantId, groupId: acceptance.id },
      );
    });
    return AgreementViews.acceptance(acceptance, agreement);
  }

  private async evidenceOf(
    input: AcceptAgreementInput,
    method: AcceptanceMethod,
    version: AgreementVersion,
  ): Promise<AcceptanceEvidence> {
    if (method !== AcceptanceMethod.DeviceSignature) {
      return input.evidence;
    }
    if (input.device === null) {
      throw new AgreementsError(AgreementsErrorCode.SignatureRequired);
    }
    const deviceId = await this.devices.verify(
      input.context.userId,
      AcceptAgreementUseCase.actionOf(input.subject),
      [version.id, version.sha256],
      input.device,
    );
    return { ...input.evidence, deviceId, signature: input.device.signature };
  }

  /**
   * The action a device signs to accept: the id of the acceptance route of the subject.
   * @param subject Person or tenant.
   * @returns The route id.
   */
  static actionOf(subject: AgreementSubject): string {
    return subject === AgreementSubject.User
      ? AgreementsRoute.AcceptForUser
      : AgreementsRoute.AcceptForTenant;
  }
}
