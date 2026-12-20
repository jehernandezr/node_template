import { Injectable } from '@nestjs/common';
import {
  AuthMethodReference,
  IdentityErrorCode,
  TenantLifecycle,
  TokenAudience,
  type CustomerSignInRequest,
  type SessionTokens,
} from '@contracts/identity';
import { Clock, UseCase } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { ClientInfo } from '../../../shared/types/client-info.type.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import { LockoutKeys, LoginLockout } from '../../authentication/index.ts';
import { PasswordsFacade } from '../../passwords/index.ts';
import { SessionsFacade } from '../../sessions/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import type { CustomerAccount } from '../domain/customer-account.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';

/** Sign-in of a customer at a business from a client. */
export interface SignInCustomerInput {
  readonly request: CustomerSignInRequest;
  readonly client: ClientInfo;
}

/**
 * Password sign-in of a business's customer. The lockout counts failures of that email at that business from each
 * IP, apart from any staff account with the same email. An unknown business or email is checked against a dummy
 * hash and answers like a wrong password, so neither is revealed. Only a matching password learns that the email is
 * still unverified.
 */
@Injectable()
export class SignInCustomerUseCase implements UseCase<
  SignInCustomerInput,
  SessionTokens
> {
  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly tenants: TenantsFacade,
    private readonly passwords: PasswordsFacade,
    private readonly sessions: SessionsFacade,
    private readonly lockout: LoginLockout,
    private readonly keys: LockoutKeys,
    private readonly clock: Clock,
  ) {}

  /**
   * Signs the customer in and opens a customer session at the business.
   * @param input The request and the client that sends it.
   * @returns The tokens of the customer session.
   * @throws IdentityError `IDENTITY.AUTH.INVALID_CREDENTIALS`, with `Retry-After` while locked.
   * @throws IdentityError `IDENTITY.AUTH.EMAIL_NOT_VERIFIED` if the password matches an unverified account.
   */
  async execute(input: SignInCustomerInput): Promise<SessionTokens> {
    const { request, client } = input;
    const key = this.keys.customer(request.tenant, request.email);
    const locked = await this.lockout.remainingLockMs(key, client.ip);
    if (locked !== null) {
      throw IdentityError.retryAfter(
        IdentityErrorCode.AuthInvalidCredentials,
        locked,
      );
    }
    const account = await this.accountOf(request);
    const check = await this.passwords.check(
      request.password,
      account?.snapshot().passwordHash ?? undefined,
    );
    if (account === null || !check.matches) {
      return this.fail(key, client.ip);
    }
    if (!account.isActive()) {
      throw new IdentityError(IdentityErrorCode.AuthEmailNotVerified);
    }
    if (check.rehashed !== undefined) {
      account.rehash(check.rehashed);
      await this.accounts
        .forTenant(account.snapshot().tenantId)
        .update(account);
    }
    await this.lockout.clear(key, client.ip);
    const session = await this.sessions.createSession({
      user: { userId: account.id, homeTenantId: account.snapshot().tenantId },
      audience: TokenAudience.Customer,
      authMethods: [AuthMethodReference.Password],
      authTime: this.clock.now(),
      client,
    });
    return {
      accessToken: session.accessToken,
      accessExpiresAt: session.accessExpiresAt.toISOString(),
      sessionToken: session.sessionToken,
    };
  }

  private async accountOf(
    request: CustomerSignInRequest,
  ): Promise<CustomerAccount | null> {
    const tenant = await this.tenants.findBySlug(request.tenant);
    if (tenant === null || tenant.status !== TenantLifecycle.Active) {
      return null;
    }
    return this.accounts
      .forTenant(tenant.id)
      .findByEmail(normalizeEmail(request.email));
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
