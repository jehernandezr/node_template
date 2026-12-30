import { Injectable } from '@nestjs/common';
import {
  AgreementRevokedEvent,
  AgreementsErrorCode,
  type AcceptanceView,
} from '@contracts/agreements';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { AgreementsError } from '../domain/agreements.error.ts';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { AgreementViews } from './agreement-views.ts';
import { SubjectAcceptances } from './subject-acceptances.ts';
import type { AgreementSubject } from '@contracts/agreements';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';

/** A person withdraws a consent of their own or of their active tenant. */
export interface RevokeAgreementInput {
  readonly subject: AgreementSubject;
  readonly context: AgreementSubjectContext;
  readonly agreementId: string;
}

/**
 * Withdraws a revocable consent with immediate effect: every acceptance in force of the agreement is marked withdrawn
 * and `AgreementRevoked` is published, so what it enabled stops.
 */
@Injectable()
export class RevokeAgreementUseCase {
  constructor(
    private readonly catalog: AgreementCatalog,
    private readonly acceptances: SubjectAcceptances,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Withdraws the consent.
   * @param input Subject, person and agreement.
   * @returns The withdrawn acceptance with the highest version.
   * @throws AgreementsError `AGREEMENT.NOT_FOUND`; `ACCEPTANCE.WRONG_SUBJECT` if the agreement binds the other
   *   subject; `ACCEPTANCE.NOT_REVOCABLE`; `ACCEPTANCE.NOT_ACCEPTED` if no acceptance is in force.
   */
  async execute(input: RevokeAgreementInput): Promise<AcceptanceView> {
    const agreement = await this.catalog.byId(input.agreementId);
    if (agreement === null) {
      throw new AgreementsError(AgreementsErrorCode.AgreementNotFound);
    }
    if (agreement.definition.subject !== input.subject) {
      throw new AgreementsError(AgreementsErrorCode.WrongSubject);
    }
    if (!agreement.definition.revocable) {
      throw new AgreementsError(AgreementsErrorCode.NotRevocable);
    }
    const store = this.acceptances.storeOf(input.subject, input.context);
    const inForce = (await store.list()).filter(
      (a) => a.agreementId === agreement.id && a.revokedAt === null,
    );
    const latest = SubjectAcceptances.inForce(inForce, agreement.id);
    if (latest === null) {
      throw new AgreementsError(AgreementsErrorCode.NotAccepted);
    }
    const now = this.clock.now();
    await this.transactions.runInTransaction(async () => {
      for (const acceptance of inForce) {
        await store.revoke(acceptance.id, now);
      }
      await this.bus.publish(
        AgreementRevokedEvent,
        {
          tenantId: latest.tenantId,
          userId: input.context.userId,
          subject: input.subject,
          agreementId: agreement.id,
          key: agreement.definition.key,
          type: agreement.definition.type,
          acceptanceId: latest.id,
          revokedAt: now.toISOString(),
        },
        { tenantId: latest.tenantId, groupId: latest.id },
      );
    });
    return AgreementViews.acceptance({ ...latest, revokedAt: now }, agreement);
  }
}
