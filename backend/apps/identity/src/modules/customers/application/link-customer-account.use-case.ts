import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  IdentityLimits,
  RevocationReason,
  TenantLifecycle,
  type CustomerLinkList,
  type LinkCustomerAccountRequest,
} from '@contracts/identity';
import { Clock, IdGenerator, UseCase } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { ClientInfo } from '../../../shared/types/client-info.type.ts';
import { LockoutKeys, LoginLockout } from '../../authentication/index.ts';
import { PasswordsFacade } from '../../passwords/index.ts';
import { SessionsFacade } from '../../sessions/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import type { CustomerAccount } from '../domain/customer-account.ts';
import { CustomerLoginJoin } from '../domain/customer-login-join.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerLoginDirectory } from '../ports/customer-login-directory.ts';
import { CustomerLogins } from './customer-logins.ts';

/** A signed-in customer joins their account at another business. */
export interface LinkCustomerAccountInput {
  readonly customer: CustomerRef;
  readonly request: LinkCustomerAccountRequest;
  readonly client: ClientInfo;
}

/**
 * Joins the account with the same email at another business of the region to the customer's login. The password of
 * that account proves it, under the same lockout as a sign-in there; an unknown business, one of another region or
 * one without that email answers like a wrong password. The joined account then takes the session account's
 * password and its own sessions close. A repeated link of an account already in the login copies the password again,
 * so a retry after a partial failure completes it.
 */
@Injectable()
export class LinkCustomerAccountUseCase implements UseCase<
  LinkCustomerAccountInput,
  CustomerLinkList
> {
  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly directory: CustomerLoginDirectory,
    private readonly logins: CustomerLogins,
    private readonly tenants: TenantsFacade,
    private readonly passwords: PasswordsFacade,
    private readonly sessions: SessionsFacade,
    private readonly lockout: LoginLockout,
    private readonly keys: LockoutKeys,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Proves the other account, joins it to the login and copies the password to it.
   * @param input The customer of the session, the business slug and password of the other account, and the client.
   * @returns The accounts of the login.
   * @throws IdentityError `IDENTITY.CUSTOMER_LOGIN.SAME_BUSINESS` for the session's own business.
   * @throws IdentityError `IDENTITY.AUTH.INVALID_CREDENTIALS`, with `Retry-After` while locked.
   * @throws IdentityError `IDENTITY.AUTH.EMAIL_NOT_VERIFIED` if the password matches an unverified account.
   * @throws IdentityError `IDENTITY.CUSTOMER_LOGIN.ALREADY_JOINED` if that account is in another login.
   * @throws IdentityError `IDENTITY.CUSTOMER_LOGIN.LIMIT_REACHED` if the login is full.
   */
  async execute(input: LinkCustomerAccountInput): Promise<CustomerLinkList> {
    const { customer, request, client } = input;
    const holder = await this.accounts
      .forTenant(customer.tenantId)
      .find(customer.customerId);
    if (holder === null) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
    const tenant = await this.tenants.findBySlug(request.tenant);
    if (tenant?.id === customer.tenantId) {
      throw new IdentityError(IdentityErrorCode.CustomerLoginSameBusiness);
    }
    const key = this.keys.customer(request.tenant, holder.snapshot().email);
    const locked = await this.lockout.remainingLockMs(key, client.ip);
    if (locked !== null) {
      throw IdentityError.retryAfter(
        IdentityErrorCode.AuthInvalidCredentials,
        locked,
      );
    }
    const joiner =
      tenant === null || tenant.status !== TenantLifecycle.Active
        ? null
        : await this.accounts
            .forTenant(tenant.id)
            .findByEmail(holder.snapshot().email);
    const check = await this.passwords.check(
      request.password,
      joiner?.snapshot().passwordHash ?? undefined,
    );
    if (joiner === null || !check.matches) {
      return this.fail(key, client.ip);
    }
    if (!joiner.isActive()) {
      throw new IdentityError(IdentityErrorCode.AuthEmailNotVerified);
    }
    await this.lockout.clear(key, client.ip);
    await this.join(customer, joiner);
    await this.adoptPassword(joiner, holder);
    return this.logins.list(customer);
  }

  private async join(
    holder: CustomerRef,
    joiner: CustomerAccount,
  ): Promise<void> {
    const outcome = await this.directory.join({
      newLoginId: this.ids.next().toString(),
      holder,
      joiner: {
        customerId: joiner.id,
        tenantId: joiner.snapshot().tenantId,
      },
      at: this.clock.now(),
      maxAccounts: IdentityLimits.maxCustomerLoginAccounts,
    });
    if (outcome === CustomerLoginJoin.OtherLogin) {
      throw new IdentityError(IdentityErrorCode.CustomerLoginAlreadyJoined);
    }
    if (outcome === CustomerLoginJoin.Full) {
      throw new IdentityError(IdentityErrorCode.CustomerLoginLimitReached);
    }
  }

  private async adoptPassword(
    joiner: CustomerAccount,
    holder: CustomerAccount,
  ): Promise<void> {
    const tenantId = joiner.snapshot().tenantId;
    const passwordHash = holder.snapshot().passwordHash;
    if (passwordHash !== null && joiner.setPassword(passwordHash)) {
      await this.accounts.forTenant(tenantId).update(joiner);
    }
    await this.sessions.revokeUserSessions(
      { userId: joiner.id, homeTenantId: tenantId },
      RevocationReason.PasswordChanged,
    );
  }

  private async fail(key: string, ip: string): Promise<never> {
    const outcome = await this.lockout.recordFailure(key, ip);
    throw outcome.lockedForMs === undefined
      ? new IdentityError(IdentityErrorCode.AuthInvalidCredentials)
      : IdentityError.retryAfter(
          IdentityErrorCode.AuthInvalidCredentials,
          outcome.lockedForMs,
        );
  }
}
