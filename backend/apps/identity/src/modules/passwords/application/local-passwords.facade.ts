import { Injectable } from '@nestjs/common';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { TransactionManager } from '@platform/kernel';
import type { PasswordCheck } from '../domain/password-check.ts';
import { PasswordCredentialRepository } from '../ports/password-credential.repository.ts';
import { PasswordAcceptance } from './password-acceptance.ts';
import { PasswordVerifier } from './password-verifier.ts';
import { PasswordsFacade } from './passwords.facade.ts';

/** `PasswordsFacade` inside the process. */
@Injectable()
export class LocalPasswordsFacade extends PasswordsFacade {
  constructor(
    private readonly verifier: PasswordVerifier,
    private readonly acceptance: PasswordAcceptance,
    private readonly transactions: TransactionManager,
    private readonly credentials: PasswordCredentialRepository,
  ) {
    super();
  }

  /** {@inheritDoc PasswordsFacade.verify} */
  override verify(
    ref: UserRef | undefined,
    password: string,
  ): Promise<boolean> {
    return this.verifier.verify(ref, password);
  }

  /**
   * Joins the transaction of the user shard if the caller already opened it, as the registration does.
   * {@inheritDoc PasswordsFacade.setInitial}
   */
  override async setInitial(ref: UserRef, password: string): Promise<void> {
    await this.transactions.runInTransaction(() =>
      this.verifier.store(ref, password),
    );
  }

  /** {@inheritDoc PasswordsFacade.assertAcceptable} */
  override assertAcceptable(password: string, email: string): Promise<void> {
    return this.acceptance.assert(password, email);
  }

  /** {@inheritDoc PasswordsFacade.forget} */
  override async forget(ref: UserRef): Promise<void> {
    await this.transactions.runInTransaction(() =>
      this.credentials.forUser(ref).delete(ref.userId),
    );
  }

  /** {@inheritDoc PasswordsFacade.hash} */
  override hash(password: string): Promise<string> {
    return this.verifier.hash(password);
  }

  /** {@inheritDoc PasswordsFacade.check} */
  override check(
    password: string,
    hash: string | undefined,
  ): Promise<PasswordCheck> {
    return this.verifier.check(password, hash);
  }
}
