import type { VerificationStatus } from './verification-status.enum.ts';

/** A customer to verify: who they say they are and where the provider sends them back. */
export interface VerificationRequest {
  readonly subjectRef: string;
  readonly name: string;
  readonly documentType: string;
  readonly documentNumber: string;
  readonly country: string;
  readonly returnUrl: string;
}

/**
 * An identity verification. While pending, the customer opens `redirectUrl` to show the document and their face to the
 * provider; the outcome arrives by a verified notification or a read.
 */
export interface VerificationSession {
  readonly id: string;
  readonly subjectRef: string;
  readonly status: VerificationStatus;
  readonly redirectUrl: string | null;
  readonly reason: string | null;
}
