import type { IdGenerator } from '@platform/kernel';
import { ComplianceError } from '../errors/compliance-error.ts';
import { IdentityVerification } from './identity-verification.ts';
import type { VerificationRequest, VerificationSession } from './kyc-types.ts';
import { VerificationStatus } from './verification-status.enum.ts';

/**
 * `IdentityVerification` of local runs and tests: a session stays pending until `decide` gives its outcome, the way a
 * provider's notification would.
 */
export class ScriptedIdentityVerification extends IdentityVerification {
  private readonly sessions = new Map<string, VerificationSession>();

  /**
   * @param ids Gives the session ids.
   */
  constructor(private readonly ids: IdGenerator) {
    super();
  }

  /**
   * Opens a pending session whose page is the return page with the session id, as if the customer verified at once.
   * @param request The customer and the page to come back to.
   * @returns The pending session.
   * @throws ComplianceError `INVALID_SUBJECT` without a name or a document number.
   */
  async start(request: VerificationRequest): Promise<VerificationSession> {
    if (
      request.name.trim().length === 0 ||
      request.documentNumber.trim().length === 0
    ) {
      throw ComplianceError.invalidSubject(
        'the name and the document number are required',
      );
    }
    const id = this.ids.next().toString();
    const redirect = new URL(request.returnUrl);
    redirect.searchParams.set('verification', id);
    const session: VerificationSession = {
      id,
      subjectRef: request.subjectRef,
      status: VerificationStatus.Pending,
      redirectUrl: redirect.toString(),
      reason: null,
    };
    this.sessions.set(id, session);
    return session;
  }

  /**
   * Reads a session started here, with the outcome `decide` gave it.
   * @param verificationId Id the start returned.
   * @returns The session, or null when it was not started here.
   */
  async find(verificationId: string): Promise<VerificationSession | null> {
    return this.sessions.get(verificationId) ?? null;
  }

  /**
   * Gives a session its outcome, as the provider would after the customer verified.
   * @param verificationId Id the start returned.
   * @param status The outcome.
   * @param reason Why, for a rejection or a review; null otherwise.
   * @returns The decided session.
   * @throws ComplianceError `UNKNOWN_VERIFICATION`.
   */
  decide(
    verificationId: string,
    status: VerificationStatus,
    reason: string | null,
  ): VerificationSession {
    const session = this.sessions.get(verificationId);
    if (session === undefined) {
      throw ComplianceError.unknownVerification(verificationId);
    }
    const decided: VerificationSession = {
      ...session,
      status,
      redirectUrl:
        status === VerificationStatus.Pending ? session.redirectUrl : null,
      reason,
    };
    this.sessions.set(verificationId, decided);
    return decided;
  }
}
