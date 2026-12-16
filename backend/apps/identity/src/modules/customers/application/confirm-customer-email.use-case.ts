import { Injectable } from '@nestjs/common';
import { IdentityErrorCode } from '@contracts/identity';
import { Clock, TransactionManager, UseCase } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { EmailProofPurpose, EmailProofStore } from '../../users/index.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';

/** Confirms a customer's email with the token from the email message and activates the account. */
@Injectable()
export class ConfirmCustomerEmailUseCase implements UseCase<string, void> {
  constructor(
    private readonly proofs: EmailProofStore,
    private readonly accounts: CustomerAccountRepository,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Consumes the token and verifies the email it proves.
   * @param token Token from the email.
   * @throws IdentityError `IDENTITY.USER.EMAIL_VERIFICATION_INVALID` for an unknown, used or expired token, or one
   *   whose account no longer has that email.
   */
  async execute(token: string): Promise<void> {
    const proof = await this.proofs.consume(
      EmailProofPurpose.CustomerVerification,
      token,
    );
    if (proof === null) {
      throw new IdentityError(IdentityErrorCode.UserEmailVerificationInvalid);
    }
    const accounts = this.accounts.forTenant(proof.homeTenantId);
    await this.transactions.runInTransaction(async () => {
      const account = await accounts.find(proof.userId);
      if (account === null || account.snapshot().email !== proof.email) {
        throw new IdentityError(IdentityErrorCode.UserEmailVerificationInvalid);
      }
      if (account.verifyEmail(this.clock.now())) {
        await accounts.update(account);
      }
    });
  }
}
