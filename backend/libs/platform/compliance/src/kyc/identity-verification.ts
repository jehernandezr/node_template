import type { VerificationRequest, VerificationSession } from './kyc-types.ts';

/**
 * Port to an identity verification (KYC) provider: document check, selfie and liveness against the document, and the
 * registry checks the provider runs. The service keeps the sessions and their outcome.
 */
export abstract class IdentityVerification {
  /**
   * Opens a verification at the provider for a customer who has not proven who they are yet.
   * @param request The customer and the page to come back to.
   * @returns The pending session, with the page where the customer verifies.
   * @throws ComplianceError `INVALID_SUBJECT`, `PROVIDER_UNAVAILABLE`.
   */
  abstract start(request: VerificationRequest): Promise<VerificationSession>;

  /**
   * Reads a verification from the provider.
   * @param verificationId Id the start returned.
   * @returns The session, or null when the provider does not know it.
   * @throws ComplianceError `PROVIDER_UNAVAILABLE`.
   */
  abstract find(verificationId: string): Promise<VerificationSession | null>;
}
