import { Injectable } from '@nestjs/common';
import { IdentityErrorCode } from '@contracts/identity';
import { Clock, TransactionManager, UseCase } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import {
  EmailProofPurpose,
  EmailProofStore,
} from '../ports/email-proof-store.ts';
import { UserRepository } from '../ports/user.repository.ts';

/** Confirms the email with the token from the email message and activates the account. */
@Injectable()
export class ConfirmEmailVerificationUseCase implements UseCase<string, void> {
  constructor(
    private readonly proofs: EmailProofStore,
    private readonly users: UserRepository,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async execute(token: string): Promise<void> {
    const proof = await this.proofs.consume(
      EmailProofPurpose.Verification,
      token,
    );
    if (proof === undefined) {
      throw new IdentityError(IdentityErrorCode.UserEmailVerificationInvalid);
    }
    await this.transactions.runInTransaction(async () => {
      const user = await this.users.forUser(proof).find(proof.userId);
      if (user === undefined || user.snapshot().email !== proof.email) {
        throw new IdentityError(IdentityErrorCode.UserEmailVerificationInvalid);
      }
      if (user.verifyEmail(this.clock.now())) {
        await this.users.forUser(proof).update(user);
      }
    });
  }
}
