import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  TokenAudience,
  type CustomerLinkedAccount,
  type CustomerLinkList,
  type SessionTokens,
} from '@contracts/identity';
import type { CustomerActor } from '@platform/auth';
import { DurationMs } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { ClientInfo } from '../../../shared/types/client-info.type.ts';
import { SessionsFacade } from '../../sessions/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import type { CustomerLoginMember } from '../domain/customer-login-member.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerLoginDirectory } from '../ports/customer-login-directory.ts';

/**
 * The accounts joined under a customer's login: listing them, taking one out and opening a session at another one
 * without a password. A member whose business no longer lives in this region is left out.
 */
@Injectable()
export class CustomerLogins {
  constructor(
    private readonly directory: CustomerLoginDirectory,
    private readonly accounts: CustomerAccountRepository,
    private readonly tenants: TenantsFacade,
    private readonly sessions: SessionsFacade,
  ) {}

  /**
   * The accounts joined to the customer's login.
   * @param customer The customer of the session.
   * @returns The accounts, empty while the account stands alone.
   */
  async list(customer: CustomerRef): Promise<CustomerLinkList> {
    const loginId = await this.directory.loginOf(customer.customerId);
    if (loginId === null) {
      return { items: [] };
    }
    const items: CustomerLinkedAccount[] = [];
    for (const member of await this.directory.members(loginId)) {
      const tenant = await this.tenants.find(member.tenantId);
      if (tenant !== null) {
        items.push({
          tenantId: tenant.id,
          tenantSlug: tenant.slug,
          tenantName: tenant.name,
          customerId: member.customerId,
          linkedAt: member.linkedAt.toISOString(),
          current: member.customerId === customer.customerId,
        });
      }
    }
    return { items };
  }

  /**
   * Every account that shares the customer's password: those of the login, or only the customer's own.
   * @param customer The customer of the session.
   * @returns The accounts, the customer's own included.
   */
  async accountsSharingPassword(
    customer: CustomerRef,
  ): Promise<readonly CustomerRef[]> {
    const loginId = await this.directory.loginOf(customer.customerId);
    if (loginId === null) {
      return [customer];
    }
    const refs: CustomerRef[] = [];
    for (const member of await this.directory.members(loginId)) {
      if ((await this.tenants.find(member.tenantId)) !== null) {
        refs.push({ customerId: member.customerId, tenantId: member.tenantId });
      }
    }
    return refs.some((ref) => ref.customerId === customer.customerId)
      ? refs
      : [...refs, customer];
  }

  /**
   * Takes the account at a business out of the customer's login; it keeps the password it has now.
   * @param customer The customer of the session.
   * @param tenantId Business whose account leaves, the session's own included.
   * @returns The accounts left in the login.
   * @throws IdentityError `IDENTITY.CUSTOMER_LOGIN.NOT_LINKED` if no account at that business is in the login.
   */
  async unlink(
    customer: CustomerRef,
    tenantId: string,
  ): Promise<CustomerLinkList> {
    const member = await this.memberAt(customer, tenantId);
    if (!(await this.directory.leave(member.loginId, member.customerId))) {
      throw new IdentityError(IdentityErrorCode.CustomerLoginNotLinked);
    }
    return this.list(customer);
  }

  /**
   * Opens a customer session at another business of the login, carrying the sign-in of the current session.
   * @param actor The customer of the session.
   * @param tenantId Business to open the session at.
   * @param client Client that asks.
   * @returns The tokens of the new session.
   * @throws IdentityError `IDENTITY.CUSTOMER_LOGIN.SAME_BUSINESS` for the session's own business.
   * @throws IdentityError `IDENTITY.CUSTOMER_LOGIN.NOT_LINKED` if no account at that business is in the login.
   * @throws IdentityError `IDENTITY.AUTH.EMAIL_NOT_VERIFIED` if that account is not active.
   */
  async switchTo(
    actor: CustomerActor,
    tenantId: string,
    client: ClientInfo,
  ): Promise<SessionTokens> {
    if (tenantId === actor.tenantId) {
      throw new IdentityError(IdentityErrorCode.CustomerLoginSameBusiness);
    }
    const member = await this.memberAt(actor, tenantId);
    const account = await this.accounts
      .forTenant(tenantId)
      .find(member.customerId);
    if (account === null) {
      throw new IdentityError(IdentityErrorCode.CustomerLoginNotLinked);
    }
    if (!account.isActive()) {
      throw new IdentityError(IdentityErrorCode.AuthEmailNotVerified);
    }
    const session = await this.sessions.createSession({
      user: { userId: account.id, homeTenantId: tenantId },
      audience: TokenAudience.Customer,
      authMethods: actor.authMethods,
      authTime: new Date(actor.authTime * DurationMs.Second),
      client,
    });
    return {
      accessToken: session.accessToken,
      accessExpiresAt: session.accessExpiresAt.toISOString(),
      sessionToken: session.sessionToken,
    };
  }

  private async memberAt(
    customer: CustomerRef,
    tenantId: string,
  ): Promise<CustomerLoginMember> {
    const loginId = await this.directory.loginOf(customer.customerId);
    const member =
      loginId === null
        ? undefined
        : (await this.directory.members(loginId)).find(
            (candidate) => candidate.tenantId === tenantId,
          );
    if (member === undefined || (await this.tenants.find(tenantId)) === null) {
      throw new IdentityError(IdentityErrorCode.CustomerLoginNotLinked);
    }
    return member;
  }
}
