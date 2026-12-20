import { Injectable } from '@nestjs/common';
import {
  AuthMethodReference,
  IdentityErrorCode,
  IdentityLimits,
  TenantLifecycle,
  TokenAudience,
  type CustomerCodeSignInRequest,
  type CustomerProfile,
  type CustomerSignInCodeRequest,
  type SessionTokens,
} from '@contracts/identity';
import { SmsTemplate } from '@contracts/notifications';
import { Clock, TransactionManager } from '@platform/kernel';
import { CustomerPhoneCodePurpose } from '../../../shared/enums/customer-phone-code-purpose.enum.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { SecretGenerator } from '../../../shared/security/secret-generator.ts';
import { SecretHasher } from '../../../shared/security/secret-hasher.ts';
import type { ClientInfo } from '../../../shared/types/client-info.type.ts';
import { IdentitySmsSender } from '../../alerts/index.ts';
import { LockoutKeys, LoginLockout } from '../../authentication/index.ts';
import { SessionsFacade } from '../../sessions/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import type { CustomerAccount } from '../domain/customer-account.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import type { PendingPhoneCode } from '../domain/pending-phone-code.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';
import { CustomerPhoneCodes } from '../ports/customer-phone-codes.ts';
import { CustomerProfiles } from './customer-profiles.ts';

/** Sign-in of a customer with an SMS code from a client. */
export interface SignInCustomerWithCodeInput {
  readonly request: CustomerCodeSignInRequest;
  readonly client: ClientInfo;
}

/**
 * Phones of a business's customers: a signed-in customer verifies one with a code by SMS, and then signs in with a
 * code sent to it. A code lives ten minutes, takes five attempts and is used once; a phone or customer gets at most
 * five codes an hour, and further requests send nothing. A code request never reveals whether the phone has an
 * account, and a wrong sign-in code counts in the same lockout as a wrong password.
 */
@Injectable()
export class CustomerPhones {
  static readonly CODE_TTL_MS = 10 * 60_000;
  static readonly MAX_ATTEMPTS = 5;
  static readonly MAX_REQUESTS = 5;
  static readonly REQUEST_WINDOW_MS = 60 * 60_000;

  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly codes: CustomerPhoneCodes,
    private readonly profiles: CustomerProfiles,
    private readonly tenants: TenantsFacade,
    private readonly sessions: SessionsFacade,
    private readonly sms: IdentitySmsSender,
    private readonly lockout: LoginLockout,
    private readonly keys: LockoutKeys,
    private readonly generator: SecretGenerator,
    private readonly hasher: SecretHasher,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Sends a code by SMS to the phone the signed-in customer wants to add, replacing any earlier code.
   * @param ref Customer and business.
   * @param phone Phone in E.164.
   * @throws IdentityError `IDENTITY.SESSION.REVOKED` if the account is gone or not active.
   */
  async startVerification(ref: CustomerRef, phone: string): Promise<void> {
    const account = await this.accounts
      .forTenant(ref.tenantId)
      .find(ref.customerId);
    if (account === null || !account.isActive()) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
    await this.send(
      CustomerPhoneCodePurpose.Verification,
      ref.customerId,
      account,
      phone,
      SmsTemplate.PhoneVerification,
    );
  }

  /**
   * Confirms the code and stores the phone as the customer's verified phone.
   * @param ref Customer and business.
   * @param code Code from the SMS.
   * @returns The account with its phone.
   * @throws IdentityError `IDENTITY.CUSTOMER.PHONE_CODE_INVALID` for a wrong, expired or used-up code.
   * @throws IdentityError `IDENTITY.CUSTOMER.PHONE_TAKEN` if another account of the business verified the phone.
   */
  async confirm(ref: CustomerRef, code: string): Promise<CustomerProfile> {
    const pending = await this.take(
      CustomerPhoneCodePurpose.Verification,
      ref.customerId,
      code,
    );
    if (pending === null || pending.customerId !== ref.customerId) {
      throw new IdentityError(IdentityErrorCode.CustomerPhoneCodeInvalid);
    }
    const accounts = this.accounts.forTenant(ref.tenantId);
    await this.transactions.runInTransaction(async () => {
      const holder = await accounts.findByPhone(pending.phone);
      if (holder !== null && holder.id !== ref.customerId) {
        throw new IdentityError(IdentityErrorCode.CustomerPhoneTaken);
      }
      const account = await accounts.find(ref.customerId);
      if (
        account === null ||
        !account.verifyPhone(pending.phone, this.clock.now())
      ) {
        throw new IdentityError(IdentityErrorCode.SessionRevoked);
      }
      await accounts.update(account);
    });
    return this.profiles.of(ref);
  }

  /**
   * Sends a sign-in code by SMS when the phone belongs to an active customer of an active business; otherwise it
   * does nothing, and the caller answers the same either way.
   * @param request Business and phone.
   */
  async requestSignIn(request: CustomerSignInCodeRequest): Promise<void> {
    const tenant = await this.tenants.findBySlug(request.tenant);
    if (tenant === null || tenant.status !== TenantLifecycle.Active) {
      return;
    }
    const account = await this.accounts
      .forTenant(tenant.id)
      .findByPhone(request.phone);
    if (account === null) {
      return;
    }
    await this.send(
      CustomerPhoneCodePurpose.SignIn,
      CustomerPhones.signInKey(tenant.id, request.phone),
      account,
      request.phone,
      SmsTemplate.SignInCode,
    );
  }

  /**
   * Signs the customer in with the code sent to their phone and opens a customer session.
   * @param input The request and the client that sends it.
   * @returns The tokens of the customer session.
   * @throws IdentityError `IDENTITY.AUTH.INVALID_CREDENTIALS` for any wrong part, with `Retry-After` while locked.
   */
  async signIn(input: SignInCustomerWithCodeInput): Promise<SessionTokens> {
    const { request, client } = input;
    const key = this.keys.customer(request.tenant, request.phone);
    const locked = await this.lockout.remainingLockMs(key, client.ip);
    if (locked !== null) {
      throw IdentityError.retryAfter(
        IdentityErrorCode.AuthInvalidCredentials,
        locked,
      );
    }
    const account = await this.signInAccount(request);
    if (account === null) {
      return this.fail(key, client.ip);
    }
    await this.lockout.clear(key, client.ip);
    const session = await this.sessions.createSession({
      user: { userId: account.id, homeTenantId: account.snapshot().tenantId },
      audience: TokenAudience.Customer,
      authMethods: [AuthMethodReference.Sms],
      authTime: this.clock.now(),
      client,
    });
    return {
      accessToken: session.accessToken,
      accessExpiresAt: session.accessExpiresAt.toISOString(),
      sessionToken: session.sessionToken,
    };
  }

  private async signInAccount(
    request: CustomerCodeSignInRequest,
  ): Promise<CustomerAccount | null> {
    const tenant = await this.tenants.findBySlug(request.tenant);
    if (tenant === null || tenant.status !== TenantLifecycle.Active) {
      return null;
    }
    const pending = await this.take(
      CustomerPhoneCodePurpose.SignIn,
      CustomerPhones.signInKey(tenant.id, request.phone),
      request.code,
    );
    if (pending === null) {
      return null;
    }
    const account = await this.accounts
      .forTenant(tenant.id)
      .find(pending.customerId);
    return account?.isActive() === true &&
      account.snapshot().phone === request.phone
      ? account
      : null;
  }

  private async send(
    purpose: CustomerPhoneCodePurpose,
    key: string,
    account: CustomerAccount,
    phone: string,
    template: SmsTemplate,
  ): Promise<void> {
    const requests = await this.codes.countRequest(
      purpose,
      key,
      CustomerPhones.REQUEST_WINDOW_MS,
    );
    if (requests > CustomerPhones.MAX_REQUESTS) {
      return;
    }
    const code = this.generator.digits(IdentityLimits.phoneCodeLength);
    await this.codes.issue(
      purpose,
      key,
      { customerId: account.id, phone, codeHash: this.hasher.digest(code) },
      CustomerPhones.CODE_TTL_MS,
    );
    await this.sms.send({
      template,
      to: phone,
      locale: account.snapshot().locale,
      code,
    });
  }

  private async take(
    purpose: CustomerPhoneCodePurpose,
    key: string,
    code: string,
  ): Promise<PendingPhoneCode | null> {
    const pending = await this.codes.find(purpose, key);
    if (pending === null) {
      return null;
    }
    if (
      (await this.codes.attempt(purpose, key)) > CustomerPhones.MAX_ATTEMPTS
    ) {
      await this.codes.consume(purpose, key);
      return null;
    }
    if (!this.hasher.matches(code, pending.codeHash)) {
      return null;
    }
    return (await this.codes.consume(purpose, key)) ? pending : null;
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

  private static signInKey(tenantId: string, phone: string): string {
    return [tenantId, phone].join(':');
  }
}
