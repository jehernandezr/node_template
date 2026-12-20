import { ActingCustomer, ActingMember, type Actor } from '@platform/auth';
import { SessionCookieMode, type HttpExchange } from '@platform/http';
import {
  CurrentActor,
  Endpoint,
  Exchange,
  Input,
  Resource,
} from '@platform/http/nest';
import type { PageQuery } from '@contracts/platform';
import {
  ChangeCustomerPasswordRoute,
  SetCustomerFirstPasswordRoute,
  ClaimCustomerGuestsRoute,
  ConfirmCustomerPhoneRoute,
  CustomerConfirmEmailRoute,
  CustomerSignInRoute,
  CustomerSignUpRoute,
  GetCustomerProfileRoute,
  LinkCustomerAccountRoute,
  LinkCustomerSocialIdentityRoute,
  ListCustomerSocialIdentitiesRoute,
  ListCustomerLinksRoute,
  ListCustomersRoute,
  RequestCustomerSignInCodeRoute,
  SignInCustomerWithCodeRoute,
  SignInCustomerWithSocialRoute,
  StartCustomerGuestSessionRoute,
  StartCustomerPhoneVerificationRoute,
  SwitchCustomerBusinessRoute,
  UnlinkCustomerAccountRoute,
  UnlinkCustomerSocialIdentityRoute,
  type ChangePasswordRequest,
  type SetFirstPasswordRequest,
  type CustomerCodeSignInRequest,
  type CustomerGuestClaims,
  type CustomerGuestSessionRequest,
  type CustomerLinkList,
  type CustomerPage,
  type CustomerPhoneCodeRequest,
  type CustomerPhoneVerificationRequest,
  type CustomerProfile,
  type CustomerSignInCodeRequest,
  type CustomerSignInRequest,
  type CustomerSignUpRequest,
  type CustomerSocialIdentityList,
  type CustomerSocialLinkRequest,
  type CustomerSocialSignInRequest,
  type CustomerSocialUnlinkRequest,
  type EmailVerificationConfirmRequest,
  type LinkCustomerAccountRequest,
  type SessionTokens,
  type SwitchCustomerBusinessRequest,
  type UnlinkCustomerAccountRequest,
} from '@contracts/identity';
import { IdentityResource } from '../../../shared/enums/identity-resource.enum.ts';
import { SessionDelivery } from '../../../shared/sign-in/session-delivery.ts';
import { ChangeCustomerPasswordUseCase } from '../application/change-customer-password.use-case.ts';
import { ConfirmCustomerEmailUseCase } from '../application/confirm-customer-email.use-case.ts';
import { CustomerGuests } from '../application/customer-guests.ts';
import { CustomerLogins } from '../application/customer-logins.ts';
import { CustomerPhones } from '../application/customer-phones.ts';
import { CustomerProfiles } from '../application/customer-profiles.ts';
import { CustomerSocialIdentities } from '../application/customer-social-identities.ts';
import { LinkCustomerAccountUseCase } from '../application/link-customer-account.use-case.ts';
import { SignInCustomerUseCase } from '../application/sign-in-customer.use-case.ts';
import { SignUpCustomerUseCase } from '../application/sign-up-customer.use-case.ts';

/** HTTP routes of a business's customers, their phones, provider accounts, guests and joined login, and of the staff that reads them. */
@Resource(IdentityResource.Customers)
export class CustomersController {
  constructor(
    private readonly signUpCustomer: SignUpCustomerUseCase,
    private readonly confirmEmail: ConfirmCustomerEmailUseCase,
    private readonly signInCustomer: SignInCustomerUseCase,
    private readonly profiles: CustomerProfiles,
    private readonly logins: CustomerLogins,
    private readonly guests: CustomerGuests,
    private readonly phones: CustomerPhones,
    private readonly social: CustomerSocialIdentities,
    private readonly linkAccount: LinkCustomerAccountUseCase,
    private readonly changePassword: ChangeCustomerPasswordUseCase,
    private readonly delivery: SessionDelivery,
  ) {}

  /**
   * Signs a customer up at a business; the answer is the same whether the email is taken there or not.
   * @param input Business slug, email, password, name and locale.
   */
  @Endpoint(CustomerSignUpRoute)
  async signUp(@Input() input: CustomerSignUpRequest): Promise<void> {
    await this.signUpCustomer.execute(input);
  }

  /**
   * Confirms a customer's email with the emailed token.
   * @param input Emailed token.
   */
  @Endpoint(CustomerConfirmEmailRoute)
  async confirmCustomerEmail(
    @Input() input: EmailVerificationConfirmRequest,
  ): Promise<void> {
    await this.confirmEmail.execute(input.token);
  }

  /**
   * Signs a customer in at a business and sets the session on the channel the client uses.
   * @param input Business slug, email and password.
   * @param http Request and response of the exchange.
   * @returns The tokens of the customer session.
   */
  @Endpoint(CustomerSignInRoute, { sessionCookie: SessionCookieMode.Issue })
  async signIn(
    @Input() input: CustomerSignInRequest,
    @Exchange() http: HttpExchange,
  ): Promise<SessionTokens> {
    return this.delivery.deliverTokens(
      await this.signInCustomer.execute({
        request: input,
        client: http.client,
      }),
      http,
    );
  }

  /**
   * Sends a sign-in code by SMS to a verified phone; the answer is the same whether the phone has an account or not.
   * @param input Business slug and phone.
   */
  @Endpoint(RequestCustomerSignInCodeRoute)
  async requestSignInCode(
    @Input() input: CustomerSignInCodeRequest,
  ): Promise<void> {
    await this.phones.requestSignIn(input);
  }

  /**
   * Signs a customer in with the code sent to their phone and sets the session on the channel the client uses.
   * @param input Business slug, phone and code.
   * @param http Request and response of the exchange.
   * @returns The tokens of the customer session.
   */
  @Endpoint(SignInCustomerWithCodeRoute, {
    sessionCookie: SessionCookieMode.Issue,
  })
  async signInWithCode(
    @Input() input: CustomerCodeSignInRequest,
    @Exchange() http: HttpExchange,
  ): Promise<SessionTokens> {
    return this.delivery.deliverTokens(
      await this.phones.signIn({ request: input, client: http.client }),
      http,
    );
  }

  /**
   * Signs a customer in with a Google or Apple ID token and sets the session on the channel the client uses.
   * @param input Business slug, provider, ID token, nonce, and the name and locale of a new account.
   * @param http Request and response of the exchange.
   * @returns The tokens of the customer session.
   */
  @Endpoint(SignInCustomerWithSocialRoute, {
    sessionCookie: SessionCookieMode.Issue,
  })
  async signInWithSocial(
    @Input() input: CustomerSocialSignInRequest,
    @Exchange() http: HttpExchange,
  ): Promise<SessionTokens> {
    return this.delivery.deliverTokens(
      await this.social.signIn({ request: input, client: http.client }),
      http,
    );
  }

  /**
   * Lists the provider accounts that sign in to the signed-in customer's account.
   * @param actor The customer.
   * @returns The provider accounts.
   */
  @Endpoint(ListCustomerSocialIdentitiesRoute)
  listSocialIdentities(
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerSocialIdentityList> {
    const customer = ActingCustomer.of(actor);
    return this.social.list({
      customerId: customer.customerId,
      tenantId: customer.tenantId,
    });
  }

  /**
   * Adds a provider account as a way to sign in to the signed-in customer's account.
   * @param input Provider, ID token and nonce.
   * @param actor The customer.
   * @returns The provider accounts.
   */
  @Endpoint(LinkCustomerSocialIdentityRoute)
  linkSocialIdentity(
    @Input() input: CustomerSocialLinkRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerSocialIdentityList> {
    const customer = ActingCustomer.of(actor);
    return this.social.link(
      { customerId: customer.customerId, tenantId: customer.tenantId },
      input,
    );
  }

  /**
   * Removes a provider account from the ways to sign in to the signed-in customer's account.
   * @param input The provider.
   * @param actor The customer.
   * @returns The provider accounts left.
   */
  @Endpoint(UnlinkCustomerSocialIdentityRoute)
  unlinkSocialIdentity(
    @Input() input: CustomerSocialUnlinkRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerSocialIdentityList> {
    const customer = ActingCustomer.of(actor);
    return this.social.unlink(
      { customerId: customer.customerId, tenantId: customer.tenantId },
      input.provider,
    );
  }

  /**
   * Sends a code by SMS to the phone the signed-in customer wants to add.
   * @param input The phone.
   * @param actor The customer.
   */
  @Endpoint(StartCustomerPhoneVerificationRoute)
  async startPhoneVerification(
    @Input() input: CustomerPhoneVerificationRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    const customer = ActingCustomer.of(actor);
    await this.phones.startVerification(
      { customerId: customer.customerId, tenantId: customer.tenantId },
      input.phone,
    );
  }

  /**
   * Confirms the code sent by SMS and stores the phone as the customer's.
   * @param input The code.
   * @param actor The customer.
   * @returns The account with its phone.
   */
  @Endpoint(ConfirmCustomerPhoneRoute)
  confirmPhone(
    @Input() input: CustomerPhoneCodeRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerProfile> {
    const customer = ActingCustomer.of(actor);
    return this.phones.confirm(
      { customerId: customer.customerId, tenantId: customer.tenantId },
      input.code,
    );
  }

  /**
   * Opens a guest at a business and sets its session on the channel the client uses.
   * @param input Business slug, email, name and locale.
   * @param http Request and response of the exchange.
   * @returns The tokens of the guest's customer session.
   */
  @Endpoint(StartCustomerGuestSessionRoute, {
    sessionCookie: SessionCookieMode.Issue,
  })
  async startGuestSession(
    @Input() input: CustomerGuestSessionRequest,
    @Exchange() http: HttpExchange,
  ): Promise<SessionTokens> {
    return this.delivery.deliverTokens(
      await this.guests.start({ request: input, client: http.client }),
      http,
    );
  }

  /**
   * Takes into the signed-in customer's account the guests that bought with its email.
   * @param actor The customer.
   * @returns The guests it took.
   */
  @Endpoint(ClaimCustomerGuestsRoute)
  claimGuests(
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerGuestClaims> {
    const customer = ActingCustomer.of(actor);
    return this.guests.claim({
      customerId: customer.customerId,
      tenantId: customer.tenantId,
    });
  }

  /**
   * Reads the signed-in customer's account.
   * @param actor The customer.
   * @returns The account.
   */
  @Endpoint(GetCustomerProfileRoute)
  getProfile(@CurrentActor() actor: Actor | null): Promise<CustomerProfile> {
    const customer = ActingCustomer.of(actor);
    return this.profiles.of({
      customerId: customer.customerId,
      tenantId: customer.tenantId,
    });
  }

  /**
   * Lists a page of the business's customers for its staff.
   * @param input Page size and cursor.
   * @param actor Staff member.
   * @returns The page of customers.
   */
  @Endpoint(ListCustomersRoute)
  listCustomers(
    @Input() input: PageQuery,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerPage> {
    return this.profiles.page(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Lists the accounts joined under the signed-in customer's login.
   * @param actor The customer.
   * @returns The joined accounts.
   */
  @Endpoint(ListCustomerLinksRoute)
  listLinks(@CurrentActor() actor: Actor | null): Promise<CustomerLinkList> {
    const customer = ActingCustomer.of(actor);
    return this.logins.list({
      customerId: customer.customerId,
      tenantId: customer.tenantId,
    });
  }

  /**
   * Joins the customer's account at another business, proved with its password, under the login.
   * @param input Business slug and the password of the account there.
   * @param actor The customer.
   * @param http Request and response of the exchange.
   * @returns The joined accounts.
   */
  @Endpoint(LinkCustomerAccountRoute)
  link(
    @Input() input: LinkCustomerAccountRequest,
    @CurrentActor() actor: Actor | null,
    @Exchange() http: HttpExchange,
  ): Promise<CustomerLinkList> {
    const customer = ActingCustomer.of(actor);
    return this.linkAccount.execute({
      customer: {
        customerId: customer.customerId,
        tenantId: customer.tenantId,
      },
      request: input,
      client: http.client,
    });
  }

  /**
   * Takes the account at a business out of the login.
   * @param input Business whose account leaves.
   * @param actor The customer.
   * @returns The accounts left in the login.
   */
  @Endpoint(UnlinkCustomerAccountRoute)
  unlink(
    @Input() input: UnlinkCustomerAccountRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerLinkList> {
    const customer = ActingCustomer.of(actor);
    return this.logins.unlink(
      { customerId: customer.customerId, tenantId: customer.tenantId },
      input.tenantId,
    );
  }

  /**
   * Opens a session at another business of the login and sets it on the channel the client uses.
   * @param input Business to open the session at.
   * @param actor The customer.
   * @param http Request and response of the exchange.
   * @returns The tokens of the new customer session.
   */
  @Endpoint(SwitchCustomerBusinessRoute, {
    sessionCookie: SessionCookieMode.Issue,
  })
  async switchBusiness(
    @Input() input: SwitchCustomerBusinessRequest,
    @CurrentActor() actor: Actor | null,
    @Exchange() http: HttpExchange,
  ): Promise<SessionTokens> {
    return this.delivery.deliverTokens(
      await this.logins.switchTo(
        ActingCustomer.of(actor),
        input.tenantId,
        http.client,
      ),
      http,
    );
  }

  /**
   * Changes the customer's password on every account of the login.
   * @param input Current and new password.
   * @param actor The customer.
   * @param http Request and response of the exchange.
   */
  @Endpoint(ChangeCustomerPasswordRoute)
  async changeCustomerPassword(
    @Input() input: ChangePasswordRequest,
    @CurrentActor() actor: Actor | null,
    @Exchange() http: HttpExchange,
  ): Promise<void> {
    await this.changePassword.execute({
      actor: ActingCustomer.of(actor),
      request: input,
      client: http.client,
    });
  }

  /**
   * Sets the first password of an account opened with a provider or an SMS code.
   * @param input The new password.
   * @param actor The customer.
   */
  @Endpoint(SetCustomerFirstPasswordRoute)
  async setCustomerFirstPassword(
    @Input() input: SetFirstPasswordRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    await this.changePassword.setFirst(
      ActingCustomer.of(actor),
      input.newPassword,
    );
  }
}
