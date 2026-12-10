import type { PasswordCredential } from '../../domain/password-credential.ts';
import { PasswordCredentialRepository } from '../../ports/password-credential.repository.ts';

/** Password credentials kept in memory by user. */
export class InMemoryPasswordCredentials extends PasswordCredentialRepository {
  override forUser(): this {
    return this;
  }

  readonly rows = new Map<string, PasswordCredential>();

  override async find(userId: string): Promise<PasswordCredential | null> {
    return this.rows.get(userId) ?? null;
  }

  override async save(credential: PasswordCredential): Promise<void> {
    this.rows.set(credential.userId, credential);
  }

  override async delete(userId: string): Promise<void> {
    this.rows.delete(userId);
  }
}
