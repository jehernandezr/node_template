import { Injectable } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import type { PasswordCheck } from '../domain/password-check.ts';
import { PasswordCredentialRepository } from '../ports/password-credential.repository.ts';
import { PasswordHasher } from '../ports/password-hasher.ts';

/**
 * Verifies passwords. Without a user it compares against a fixed hash, so a nonexistent email costs the
 * same as a real one. A hash with old parameters is redone after a successful verification.
 */
@Injectable()
export class PasswordVerifier {
  private static readonly DECOY = 'identity-decoy-password-value';
  private decoy: Promise<string> | null = null;

  constructor(
    private readonly credentials: PasswordCredentialRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  /**
   * Checks a password, against a dummy hash when there is no user.
   * @param ref User, or `null` when the email is unknown.
   * @param password Presented password.
   * @returns `true` when it matches.
   */
  async verify(ref: UserRef | undefined, password: string): Promise<boolean> {
    if (ref === undefined) {
      await this.hasher.verify(password, await this.decoyHash());
      return false;
    }
    const credential = await this.credentials.forUser(ref).find(ref.userId);
    if (credential === null) {
      await this.hasher.verify(password, await this.decoyHash());
      return false;
    }
    const ok = await this.hasher.verify(password, credential.hash);
    if (ok && this.hasher.needsRehash(credential.hash)) {
      await this.credentials.forUser(ref).save({
        ...credential,
        hash: await this.hasher.hash(password),
        changedAt: credential.changedAt,
      });
    }
    return ok;
  }

  /**
   * Checks a password against a hash kept by another module, against the dummy hash when there is none.
   * @param password Presented password.
   * @param hash Stored hash, or `undefined`.
   * @returns Whether it matches and, for a hash with old parameters, its replacement.
   */
  async check(
    password: string,
    hash: string | undefined,
  ): Promise<PasswordCheck> {
    if (hash === undefined) {
      await this.hasher.verify(password, await this.decoyHash());
      return { matches: false };
    }
    if (!(await this.hasher.verify(password, hash))) {
      return { matches: false };
    }
    return this.hasher.needsRehash(hash)
      ? { matches: true, rehashed: await this.hasher.hash(password) }
      : { matches: true };
  }

  /**
   * Hashes a password with the current parameters.
   * @param password Password to hash.
   * @returns The hash.
   */
  hash(password: string): Promise<string> {
    return this.hasher.hash(password);
  }

  /**
   * Saves the new password in the transaction and shard the caller already opened.
   * @param ref Owner of the password.
   * @param password New password.
   */
  async store(ref: UserRef, password: string): Promise<void> {
    const existing = await this.credentials.forUser(ref).find(ref.userId);
    await this.credentials.forUser(ref).save({
      userId: ref.userId,
      hash: await this.hasher.hash(password),
      changedAt: this.clock.now(),
      ...(existing?.version === undefined ? {} : { version: existing.version }),
    });
  }

  private decoyHash(): Promise<string> {
    this.decoy ??= this.hasher.hash(PasswordVerifier.DECOY);
    return this.decoy;
  }
}
