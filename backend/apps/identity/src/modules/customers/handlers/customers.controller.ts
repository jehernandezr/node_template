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
  CustomerConfirmEmailRoute,
  CustomerSignInRoute,
  CustomerSignUpRoute,
  GetCustomerProfileRoute,
  ListCustomersRoute,
  type CustomerPage,
  type CustomerProfile,
  type CustomerSignInRequest,
  type CustomerSignUpRequest,
  type EmailVerificationConfirmRequest,
  type SessionTokens,
} from '@contracts/identity';
import { IdentityResource } from '../../../shared/enums/identity-resource.enum.ts';
import { SessionDelivery } from '../../../shared/sign-in/session-delivery.ts';
import { ConfirmCustomerEmailUseCase } from '../application/confirm-customer-email.use-case.ts';
import { CustomerProfiles } from '../application/customer-profiles.ts';
import { SignInCustomerUseCase } from '../application/sign-in-customer.use-case.ts';
import { SignUpCustomerUseCase } from '../application/sign-up-customer.use-case.ts';

/** HTTP routes of a business's customers and of the staff that reads them. */
@Resource(IdentityResource.Customers)
export class CustomersController {
  constructor(
    private readonly signUpCustomer: SignUpCustomerUseCase,
    private readonly confirmEmail: ConfirmCustomerEmailUseCase,
    private readonly signInCustomer: SignInCustomerUseCase,
    private readonly profiles: CustomerProfiles,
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
}
