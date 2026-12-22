import type { AgreementSubject } from '@contracts/agreements';
import type { AcceptanceEvidence } from '../domain/acceptance.ts';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';

/** A person accepts a version for themselves or for their active tenant. */
export interface AcceptAgreementInput {
  readonly subject: AgreementSubject;
  readonly context: AgreementSubjectContext;
  readonly versionId: string;
  readonly sha256: string;
  readonly evidence: AcceptanceEvidence;
}
