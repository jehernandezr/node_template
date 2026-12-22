import type { AgreementSubject } from '@contracts/agreements';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';

/** A person withdraws a consent of their own or of their active tenant. */
export interface RevokeAgreementInput {
  readonly subject: AgreementSubject;
  readonly context: AgreementSubjectContext;
  readonly agreementId: string;
}
