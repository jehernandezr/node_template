import {
  AcceptanceMethod,
  AgreementRequirement,
  AgreementSubject,
  type AgreementType,
  type PendingAgreement,
} from '@contracts/agreements';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { createHash } from 'node:crypto';
import {
  AgreementChecker,
  type AgreementCheckSubject,
} from '../../agreement-checker.ts';

/** Pending agreements set by the test per person; a person without any has nothing pending. */
export class InMemoryAgreementChecker extends AgreementChecker {
  private readonly ids = new SequentialIdGenerator();
  private readonly byUser = new Map<string, PendingAgreement[]>();
  /** The subjects asked about, in order. */
  readonly asked: AgreementCheckSubject[] = [];

  /**
   * Leaves an agreement pending for a person.
   * @param userId Person.
   * @param agreement Key, type and whether it blocks.
   */
  leavePending(
    userId: string,
    agreement: {
      readonly key: string;
      readonly type: AgreementType;
      readonly blocking: boolean;
    },
  ): void {
    const pending: PendingAgreement = {
      ...agreement,
      agreementId: this.ids.next().toString(),
      subject: AgreementSubject.User,
      requirement: agreement.blocking
        ? AgreementRequirement.Blocking
        : AgreementRequirement.Optional,
      revocable: false,
      method: AcceptanceMethod.Click,
      title: agreement.key,
      versionId: this.ids.next().toString(),
      version: 1,
      fileId: this.ids.next().toString(),
      sha256: createHash('sha256').update(agreement.key).digest('base64'),
      language: 'es-CO',
    };
    this.byUser.set(userId, [...(this.byUser.get(userId) ?? []), pending]);
  }

  override async pending(
    subject: AgreementCheckSubject,
    types: readonly AgreementType[],
  ): Promise<readonly PendingAgreement[]> {
    this.asked.push(subject);
    return (this.byUser.get(subject.userId) ?? []).filter((a) =>
      types.includes(a.type),
    );
  }
}
