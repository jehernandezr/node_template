import { Injectable } from '@nestjs/common';
import {
  AuthMethodReference,
  IdentityErrorCode,
  IdentityLimits,
  RevocationReason,
  type ChangePasswordRequest,
} from '@contracts/identity';
import type { CustomerActor } from '@platform/auth';
import { Clock, UseCase } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { ClientInfo } from '../../../shared/types/client-info.type.ts';
import { LockoutKeys, LoginLockout } from '../../authentication/index.ts';
import { PasswordsFacade } from '../../passwords/index.ts';
import { SessionsFacade } from '../../sessions/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerLogins } from './customer-logins.ts';

/** A signed-in customer changes their password. */
export interface ChangeCustomerPasswordInput {
  readonly actor: CustomerActor;
  readonly request: ChangePasswordRequest;
  readonly client: ClientInfo;
}

/**
 * Changes a customer's password on every account of their login and closes the other sessions of each. A wrong
 * current password counts against the sign-in lockout of that email at the business, so a stolen session cannot
 * guess it. The session's own account is written last: if another write fails, the old password still opens it and
 * the same change can be sent again.
 */
@Injectable()
export class ChangeCustomerPasswordUseCase implements UseCase<
  ChangeCustomerPasswordInput,
  void
> {
  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly logins: CustomerLogins,
    private readonly tenants: TenantsFacade,
    private readonly passwords: PasswordsFacade,
    private readonly sessions: SessionsFacade,
    private readonly lockout: LoginLockout,
    private readonly keys: LockoutKeys,
    private readonly clock: Clock,
  ) {}

  /**
   * Gives a first password to an account opened with Google, Apple or an SMS code. Only a session from such a sign-in
   * in the last minutes may do it, so an old or stolen session cannot add a way in. The other sessions stay open.
   * @param actor The customer of the session.
   * @param newPassword The password to set.
   * @throws IdentityError `IDENTITY.CUSTOMER.PASSWORD_ALREADY_SET` if the account has a password.
   * @throws IdentityError `IDENTITY.CUSTOMER.RECENT_SIGN_IN_REQUIRED` if the session did not just sign in with a
   *   provider or an SMS code.
   * @throws IdentityError `IDENTITY.PASSWORD.POLICY_VIOLATION` or `IDENTITY.PASSWORD.BREACHED` for a weak password.
   */
  async setFirst(actor: CustomerActor, newPassword: string): Promise<void> {
    const accounts = this.accounts.forTenant(actor.tenantId);
    const account = await accounts.find(actor.customerId);
    if (account === null) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
    if (account.hasPassword()) {
      throw new IdentityError(IdentityErrorCode.CustomerPasswordAlreadySet);
    }
    const passwordless = actor.authMethods.some(
      (method) =>
        method === AuthMethodReference.Social ||
        method === AuthMethodReference.Sms,
    );
    const ageSeconds = this.clock.now().getTime() / 1000 - actor.authTime;
    if (
      !passwordless ||
      ageSeconds > IdentityLimits.firstPasswordSignInMaxAgeMinutes * 60
    ) {
      throw new IdentityError(IdentityErrorCode.CustomerRecentSignInRequired);
    }
    const { email } = account.snapshot();
    await this.passwords.assertAcceptable(newPassword, email);
    account.setPassword(await this.passwords.hash(newPassword));
    await accounts.update(account);
  }

  /**
   * Checks the current password and writes the new one on every account of the login.
   * @param input The customer of the session, the current and new password, and the client.
   * @throws IdentityError `IDENTITY.PASSWORD.CURRENT_INVALID`, with `Retry-After` while locked.
   * @throws IdentityError `IDENTITY.PASSWORD.POLICY_VIOLATION` or `IDENTITY.PASSWORD.BREACHED` for a weak password.
   */
  async execute(input: ChangeCustomerPasswordInput): Promise<void> {
    const { actor, request, client } = input;
    const account = await this.accounts
      .forTenant(actor.tenantId)
      .find(actor.customerId);
    if (account === null) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
    const { email } = account.snapshot();
    const tenant = await this.tenants.get(actor.tenantId);
    const key = this.keys.customer(tenant.slug, email);
    const locked = await this.lockout.remainingLockMs(key, client.ip);
    if (locked !== null) {
      throw IdentityError.retryAfter(
        IdentityErrorCode.PasswordCurrentInvalid,
        locked,
      );
    }
    const check = await this.passwords.check(
      request.currentPassword,
      account.snapshot().passwordHash ?? undefined,
    );
    if (!check.matches) {
      const outcome = await this.lockout.recordFailure(key, client.ip);
      throw outcome.lockedForMs === undefined
        ? new IdentityError(IdentityErrorCode.PasswordCurrentInvalid)
        : IdentityError.retryAfter(
            IdentityErrorCode.PasswordCurrentInvalid,
            outcome.lockedForMs,
          );
    }
    await this.lockout.clear(key, client.ip);
    await this.passwords.assertAcceptable(request.newPassword, email);
    const hash = await this.passwords.hash(request.newPassword);
    const others = (await this.logins.accountsSharingPassword(actor)).filter(
      (ref) => ref.customerId !== actor.customerId,
    );
    for (const ref of others) {
      await this.write(ref, hash, null);
    }
    await this.write(actor, hash, actor.sessionId);
  }

  private async write(
    ref: CustomerRef,
    hash: string,
    keepSessionId: string | null,
  ): Promise<void> {
    const accounts = this.accounts.forTenant(ref.tenantId);
    const account = await accounts.find(ref.customerId);
    if (account === null) {
      return;
    }
    account.setPassword(hash);
    await accounts.update(account);
    await this.sessions.revokeUserSessions(
      { userId: ref.customerId, homeTenantId: ref.tenantId },
      RevocationReason.PasswordChanged,
      keepSessionId === null ? {} : { except: keepSessionId },
    );
  }
}
