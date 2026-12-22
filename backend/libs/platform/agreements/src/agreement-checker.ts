import {
  AgreementType,
  type CheckPendingInput,
  type PendingAgreement,
} from '@contracts/agreements';
import { AgreementRequiredError } from './agreement-required.error.ts';

/** The person and their active tenant whose acceptances are checked. */
export type AgreementCheckSubject = Omit<CheckPendingInput, 'types'>;

/** Asks the agreements service what a person and their active tenant still have to accept. */
export abstract class AgreementChecker {
  /**
   * The versions in force the subject has not accepted.
   * @param subject Person, active tenant, roles and region.
   * @param types Only these agreement types.
   * @returns The pending versions, blocking first.
   */
  abstract pending(
    subject: AgreementCheckSubject,
    types: readonly AgreementType[],
  ): Promise<readonly PendingAgreement[]>;

  /**
   * Rejects a request while a blocking agreement of those types is pending; an optional one or one still in its grace
   * period lets it through.
   * @param subject Person, active tenant, roles and region.
   * @param types Agreement types the route needs.
   * @throws AgreementRequiredError `AGREEMENTS.ACCEPTANCE.REQUIRED`, naming the blocking agreements.
   */
  async enforce(
    subject: AgreementCheckSubject,
    types: readonly AgreementType[],
  ): Promise<void> {
    const blocking = (await this.pending(subject, types)).filter(
      (agreement) => agreement.blocking,
    );
    if (blocking.length > 0) {
      throw new AgreementRequiredError(blocking.map((a) => a.key));
    }
  }
}
