import { Injectable } from '@nestjs/common';
import {
  AuthMethodReference,
  CustomerSignUpMode,
  IdentityErrorCode,
  TenantLifecycle,
  TokenAudience,
  type CustomerSocialIdentityList,
  type CustomerSocialLinkRequest,
  type CustomerSocialSignInRequest,
  type SessionTokens,
  type SocialProvider,
} from '@contracts/identity';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { ClientInfo } from '../../../shared/types/client-info.type.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import { SessionsFacade } from '../../sessions/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import { CustomerAccount } from '../domain/customer-account.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import type { VerifiedSocialIdentity } from '../domain/verified-social-identity.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerSocialLinkRepository } from '../ports/customer-social-link.repository.ts';
import { SocialTokenVerifier } from '../ports/social-token-verifier.ts';
import { CustomerGuests } from './customer-guests.ts';

/** Sign-in of a customer with an ID token from a client. */
export interface SignInCustomerWithSocialInput {
  readonly request: CustomerSocialSignInRequest;
  readonly client: ClientInfo;
}

/**
 * Sign-in of a business's customers with Google or Apple. A provider account already linked opens its customer
 * account. The first time, it needs an email the provider verified: it joins the registered account with that email
 * (one still waiting for verification becomes active and loses the password nobody proved), or a new active account
 * without a password when the business takes sign-ups. Either way the account claims that email's guests.
 */
@Injectable()
export class CustomerSocialIdentities {
  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly links: CustomerSocialLinkRepository,
    private readonly verifier: SocialTokenVerifier,
    private readonly tenants: TenantsFacade,
    private readonly sessions: SessionsFacade,
    private readonly guests: CustomerGuests,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Signs the customer in with the provider and opens a customer session at the business.
   * @param input The request and the client that sends it.
   * @returns The tokens of the customer session.
   * @throws IdentityError `IDENTITY.AUTH.INVALID_CREDENTIALS` for a token that does not pass, an unknown or inactive
   *   business, a provider email that is missing or unverified, or a linked account that is not active.
   * @throws IdentityError `IDENTITY.CUSTOMER.SIGN_UP_CLOSED` when a new account is needed and the business takes no
   *   sign-ups.
   * @throws IdentityError `IDENTITY.CUSTOMER.SOCIAL_PROVIDER_UNAVAILABLE` if the provider is not configured.
   */
  async signIn(input: SignInCustomerWithSocialInput): Promise<SessionTokens> {
    const { request, client } = input;
    const tenant = await this.tenants.findBySlug(request.tenant);
    if (tenant === null || tenant.status !== TenantLifecycle.Active) {
      throw new IdentityError(IdentityErrorCode.AuthInvalidCredentials);
    }
    const identity = await this.verifier.verify(
      request.provider,
      request.idToken,
      request.nonce,
    );
    const linked = await this.links
      .forTenant(tenant.id)
      .findBySubject(identity.provider, identity.subject);
    const account =
      linked === null
        ? await this.firstSignIn(
            tenant.id,
            tenant.customerSignUp === CustomerSignUpMode.Open,
            identity,
            request,
          )
        : await this.accounts.forTenant(tenant.id).find(linked.customerId);
    if (account === null || !account.isActive()) {
      throw new IdentityError(IdentityErrorCode.AuthInvalidCredentials);
    }
    const session = await this.sessions.createSession({
      user: { userId: account.id, homeTenantId: tenant.id },
      audience: TokenAudience.Customer,
      authMethods: [AuthMethodReference.Social],
      authTime: this.clock.now(),
      client,
    });
    return {
      accessToken: session.accessToken,
      accessExpiresAt: session.accessExpiresAt.toISOString(),
      sessionToken: session.sessionToken,
    };
  }

  /**
   * Adds a provider account, proved with its ID token, as a way to sign in to the signed-in customer's account. It
   * replaces an earlier account of the same provider.
   * @param ref Customer and business.
   * @param request Provider, ID token and nonce.
   * @returns The provider accounts of the customer.
   * @throws IdentityError `IDENTITY.CUSTOMER.SOCIAL_IDENTITY_TAKEN` if the provider account signs in to another
   *   account of the business.
   * @throws IdentityError `IDENTITY.SESSION.REVOKED` if the account is gone or not active.
   */
  async link(
    ref: CustomerRef,
    request: CustomerSocialLinkRequest,
  ): Promise<CustomerSocialIdentityList> {
    const account = await this.activeAccount(ref);
    const identity = await this.verifier.verify(
      request.provider,
      request.idToken,
      request.nonce,
    );
    const links = this.links.forTenant(ref.tenantId);
    const holder = await links.findBySubject(
      identity.provider,
      identity.subject,
    );
    if (holder !== null && holder.customerId !== account.id) {
      throw new IdentityError(IdentityErrorCode.CustomerSocialIdentityTaken);
    }
    if (holder === null) {
      await this.transactions.runInTransaction(async () => {
        await links.delete(account.id, identity.provider);
        if (!(await this.insertLink(ref.tenantId, account.id, identity))) {
          throw new IdentityError(
            IdentityErrorCode.CustomerSocialIdentityTaken,
          );
        }
      });
    }
    return this.list(ref);
  }

  /**
   * Lists the provider accounts that sign in to the customer's account.
   * @param ref Customer and business.
   * @returns The provider accounts, oldest first.
   */
  async list(ref: CustomerRef): Promise<CustomerSocialIdentityList> {
    const links = await this.links
      .forTenant(ref.tenantId)
      .listOf(ref.customerId);
    return {
      items: links.map((link) => ({
        provider: link.provider,
        ...(link.email === undefined ? {} : { email: link.email }),
        linkedAt: link.linkedAt.toISOString(),
      })),
    };
  }

  /**
   * Removes a provider account from the ways to sign in, unless it is the last one: no password, no verified phone
   * and no other provider.
   * @param ref Customer and business.
   * @param provider Provider to remove.
   * @returns The provider accounts left.
   * @throws IdentityError `IDENTITY.CUSTOMER.LAST_SIGN_IN_METHOD` if nothing else signs in to the account.
   * @throws IdentityError `IDENTITY.SESSION.REVOKED` if the account is gone or not active.
   */
  async unlink(
    ref: CustomerRef,
    provider: SocialProvider,
  ): Promise<CustomerSocialIdentityList> {
    const account = await this.activeAccount(ref);
    const links = this.links.forTenant(ref.tenantId);
    const current = await links.listOf(account.id);
    if (!current.some((link) => link.provider === provider)) {
      return this.list(ref);
    }
    const others = current.filter((link) => link.provider !== provider);
    if (
      !account.hasPassword() &&
      account.snapshot().phone === undefined &&
      others.length === 0
    ) {
      throw new IdentityError(IdentityErrorCode.CustomerLastSignInMethod);
    }
    await links.delete(account.id, provider);
    return this.list(ref);
  }

  private async firstSignIn(
    tenantId: string,
    signUpOpen: boolean,
    identity: VerifiedSocialIdentity,
    request: CustomerSocialSignInRequest,
  ): Promise<CustomerAccount | null> {
    if (identity.email === undefined || !identity.emailVerified) {
      throw new IdentityError(IdentityErrorCode.AuthInvalidCredentials);
    }
    const email = normalizeEmail(identity.email);
    const accounts = this.accounts.forTenant(tenantId);
    const account = await this.transactions.runInTransaction(async () => {
      const now = this.clock.now();
      const existing = await accounts.findByEmail(email);
      let joined = existing;
      if (existing === null) {
        if (!signUpOpen) {
          throw new IdentityError(IdentityErrorCode.CustomerSignUpClosed);
        }
        joined = CustomerAccount.registerVerified(
          {
            id: this.ids.next().toString(),
            tenantId,
            email,
            displayName:
              request.displayName ??
              identity.name ??
              email.split('@')[0] ??
              email,
            locale: request.locale,
            createdAt: now,
          },
          now,
        );
        if (!(await accounts.insert(joined))) {
          throw new IdentityError(IdentityErrorCode.AuthInvalidCredentials);
        }
      } else if (existing.verifyEmailThroughProvider(now)) {
        await accounts.update(existing);
      }
      if (joined === null || !joined.isActive()) {
        return null;
      }
      if (!(await this.insertLink(tenantId, joined.id, identity))) {
        throw new IdentityError(IdentityErrorCode.AuthInvalidCredentials);
      }
      return joined;
    });
    if (account !== null) {
      await this.guests.claim({ customerId: account.id, tenantId });
    }
    return account;
  }

  private insertLink(
    tenantId: string,
    customerId: string,
    identity: VerifiedSocialIdentity,
  ): Promise<boolean> {
    return this.links.forTenant(tenantId).insert({
      id: this.ids.next().toString(),
      tenantId,
      customerId,
      provider: identity.provider,
      subject: identity.subject,
      ...(identity.email === undefined
        ? {}
        : { email: normalizeEmail(identity.email) }),
      linkedAt: this.clock.now(),
    });
  }

  private async activeAccount(ref: CustomerRef): Promise<CustomerAccount> {
    const account = await this.accounts
      .forTenant(ref.tenantId)
      .find(ref.customerId);
    if (account === null || !account.isActive()) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
    return account;
  }
}
