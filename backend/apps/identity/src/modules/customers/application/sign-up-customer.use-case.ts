import { Injectable } from '@nestjs/common';
import {
  CustomerSignUpMode,
  IdentityErrorCode,
  TenantLifecycle,
  type CustomerSignUpRequest,
} from '@contracts/identity';
import { Clock, IdGenerator, UseCase } from '@platform/kernel';
import { IdentityEmailTemplate } from '../../../shared/enums/identity-email-template.enum.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import { IdentityMailer } from '../../alerts/index.ts';
import { PasswordsFacade } from '../../passwords/index.ts';
import { TenantsFacade, type TenantSnapshot } from '../../tenants/index.ts';
import { EmailProofPurpose, EmailProofStore } from '../../users/index.ts';
import { CustomerAccount } from '../domain/customer-account.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';

/**
 * A person signs up as a customer of a business that takes sign-ups. The response is the same whether or not the
 * email already has an account there: an existing one receives the "you already have an account" email instead of
 * the verification one. The password is hashed before looking at the email, so both paths cost the same.
 */
@Injectable()
export class SignUpCustomerUseCase implements UseCase<
  CustomerSignUpRequest,
  void
> {
  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly tenants: TenantsFacade,
    private readonly passwords: PasswordsFacade,
    private readonly proofs: EmailProofStore,
    private readonly mailer: IdentityMailer,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Registers the customer and sends the email that verifies the address.
   * @param request Business slug, email, password, name and locale.
   * @throws IdentityError `IDENTITY.CUSTOMER.SIGN_UP_CLOSED` if the business does not exist here, is not active or
   *   does not take sign-ups.
   * @throws IdentityError `IDENTITY.PASSWORD.POLICY_VIOLATION` or `IDENTITY.PASSWORD.BREACHED` for a weak password.
   */
  async execute(request: CustomerSignUpRequest): Promise<void> {
    const tenant = await this.tenants.findBySlug(request.tenant);
    if (tenant === null || !SignUpCustomerUseCase.acceptsSignUp(tenant)) {
      throw new IdentityError(IdentityErrorCode.CustomerSignUpClosed);
    }
    const email = normalizeEmail(request.email);
    await this.passwords.assertAcceptable(request.password, email);
    const account = CustomerAccount.register({
      id: this.ids.next().toString(),
      tenantId: tenant.id,
      email,
      displayName: request.displayName,
      locale: request.locale,
      passwordHash: await this.passwords.hash(request.password),
      createdAt: this.clock.now(),
    });
    const accounts = this.accounts.forTenant(tenant.id);
    const created =
      (await accounts.findByEmail(email)) === null &&
      (await accounts.insert(account));
    if (!created) {
      await this.mailer.send({
        template: IdentityEmailTemplate.EmailAlreadyRegistered,
        to: email,
        locale: request.locale,
        variables: {},
      });
      return;
    }
    const token = await this.proofs.issue(
      EmailProofPurpose.CustomerVerification,
      { userId: account.id, homeTenantId: tenant.id, email },
    );
    await this.mailer.send({
      template: IdentityEmailTemplate.EmailVerification,
      to: email,
      locale: request.locale,
      variables: { token },
    });
  }

  private static acceptsSignUp(tenant: TenantSnapshot): boolean {
    return (
      tenant.status === TenantLifecycle.Active &&
      tenant.customerSignUp === CustomerSignUpMode.Open
    );
  }
}
