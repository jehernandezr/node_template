import {
  CustomerGuestMode,
  CustomerSignUpMode,
  TenantKind,
  TenantLifecycle,
  type CustomerSignUpRequest,
} from '@contracts/identity';
import { CursorCodec, IdCursor } from '@platform/criteria';
import { ClientChannel } from '@platform/http';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
  SequentialRandomSource,
} from '@platform/kernel/test-utils';
import {
  InMemoryEphemeralStore,
  RecordingMessageBus,
} from '../../../../__tests__/utils/index.ts';
import { IdentityEmailTemplate } from '../../../../shared/enums/identity-email-template.enum.ts';
import { HmacSecretHasher } from '../../../../shared/security/hmac-secret-hasher.ts';
import { SecretGenerator } from '../../../../shared/security/secret-generator.ts';
import type { ClientInfo } from '../../../../shared/types/client-info.type.ts';
import {
  MemoryIdentityMailer,
  MemoryIdentitySmsSender,
} from '../../../alerts/index.ts';
import { TestLoginLockout } from '../../../authentication/__tests__/utils/index.ts';
import { InMemoryPasswordsFacade } from '../../../passwords/__tests__/utils/index.ts';
import { InMemorySessionsFacade } from '../../../sessions/__tests__/utils/index.ts';
import { InMemoryTenantsFacade } from '../../../tenants/__tests__/utils/index.ts';
import { EphemeralEmailProofStore } from '../../../users/__tests__/utils/index.ts';
import { ChangeCustomerPasswordUseCase } from '../../application/change-customer-password.use-case.ts';
import { ConfirmCustomerEmailUseCase } from '../../application/confirm-customer-email.use-case.ts';
import { CustomerGuests } from '../../application/customer-guests.ts';
import { CustomerLogins } from '../../application/customer-logins.ts';
import { CustomerPhones } from '../../application/customer-phones.ts';
import { CustomerSocialIdentities } from '../../application/customer-social-identities.ts';
import { EphemeralCustomerPhoneCodes } from '../../adapters/ephemeral-customer-phone-codes.ts';
import { CustomerPermissions } from '../../application/customer-permissions.ts';
import { LocalCustomersFacade } from '../../application/local-customers.facade.ts';
import { CustomerProfiles } from '../../application/customer-profiles.ts';
import { ManageCustomerCatalogUseCase } from '../../application/manage-customer-catalog.use-case.ts';
import { ManageCustomerGrantsUseCase } from '../../application/manage-customer-grants.use-case.ts';
import { ManageCustomerGroupsUseCase } from '../../application/manage-customer-groups.use-case.ts';
import { LinkCustomerAccountUseCase } from '../../application/link-customer-account.use-case.ts';
import { SignInCustomerUseCase } from '../../application/sign-in-customer.use-case.ts';
import { SignUpCustomerUseCase } from '../../application/sign-up-customer.use-case.ts';
import { InMemoryCustomerAccessRepository } from './in-memory-customer-access.repository.ts';
import { InMemoryCustomerAccountRepository } from './in-memory-customer-account.repository.ts';
import { InMemoryCustomerLoginDirectory } from './in-memory-customer-login.directory.ts';
import { InMemoryCustomerSocialLinkRepository } from './in-memory-customer-social-link.repository.ts';
import { ScriptedSocialTokenVerifier } from './scripted-social-token-verifier.ts';

/**
 * The customers use cases over in-memory doubles, with two businesses open to sign-ups and guests, a closed one and
 * a suspended one.
 */
export class CustomersHarness {
  private static readonly ids = new SequentialIdGenerator();
  /** Business that takes customer sign-ups and guests. */
  static readonly OPEN = {
    id: CustomersHarness.ids.next().toString(),
    slug: 'open-shop',
  };
  /** Another business that takes customer sign-ups and guests. */
  static readonly OTHER = {
    id: CustomersHarness.ids.next().toString(),
    slug: 'other-shop',
  };
  /** Business with customer sign-up and guests closed. */
  static readonly CLOSED = {
    id: CustomersHarness.ids.next().toString(),
    slug: 'closed-shop',
  };
  /** Business that takes sign-ups and guests but is suspended. */
  static readonly SUSPENDED = {
    id: CustomersHarness.ids.next().toString(),
    slug: 'suspended-shop',
  };
  static readonly PASSWORD = ['customer', 'pass', 'phrase'].join('-');
  static readonly CLIENT: ClientInfo = {
    ip: '203.0.113.40',
    channel: ClientChannel.Native,
  };

  readonly clock = new FixedClock();
  readonly ids = new SequentialIdGenerator();
  readonly accounts = new InMemoryCustomerAccountRepository();
  readonly passwords = new InMemoryPasswordsFacade();
  readonly mailer = new MemoryIdentityMailer();
  readonly sessions = new InMemorySessionsFacade(this.ids, this.clock);
  readonly lockout = new TestLoginLockout(
    new InMemoryEphemeralStore(this.clock),
    this.clock,
  );
  readonly tenants = new InMemoryTenantsFacade()
    .add(
      CustomersHarness.tenant(CustomersHarness.OPEN, CustomerSignUpMode.Open),
    )
    .add(
      CustomersHarness.tenant(CustomersHarness.OTHER, CustomerSignUpMode.Open),
    )
    .add(
      CustomersHarness.tenant(
        CustomersHarness.CLOSED,
        CustomerSignUpMode.Closed,
      ),
    )
    .add({
      ...CustomersHarness.tenant(
        CustomersHarness.SUSPENDED,
        CustomerSignUpMode.Open,
      ),
      status: TenantLifecycle.Suspended,
    });
  private readonly proofs = new EphemeralEmailProofStore(
    new InMemoryEphemeralStore(this.clock),
    new SecretGenerator(new SequentialRandomSource()),
    new HmacSecretHasher(['test', 'proof', 'key'].join('-')),
  );
  readonly signUp = new SignUpCustomerUseCase(
    this.accounts,
    this.tenants,
    this.passwords,
    this.proofs,
    this.mailer,
    this.ids,
    this.clock,
  );
  readonly bus = new RecordingMessageBus();
  readonly guests = new CustomerGuests(
    this.accounts,
    this.tenants,
    this.sessions,
    new InMemoryTransactionManager(),
    this.bus,
    this.ids,
    this.clock,
  );
  readonly confirm = new ConfirmCustomerEmailUseCase(
    this.proofs,
    this.accounts,
    new InMemoryTransactionManager(),
    this.guests,
    this.clock,
  );
  readonly signIn = new SignInCustomerUseCase(
    this.accounts,
    this.tenants,
    this.passwords,
    this.sessions,
    this.lockout.lockout,
    this.lockout.keys,
    this.clock,
  );
  readonly profiles = new CustomerProfiles(
    this.accounts,
    new IdCursor(new CursorCodec()),
  );
  readonly socialLinks = new InMemoryCustomerSocialLinkRepository();
  readonly socialTokens = new ScriptedSocialTokenVerifier();
  readonly social = new CustomerSocialIdentities(
    this.accounts,
    this.socialLinks,
    this.socialTokens,
    this.tenants,
    this.sessions,
    this.guests,
    new InMemoryTransactionManager(),
    this.ids,
    this.clock,
  );
  readonly sms = new MemoryIdentitySmsSender();
  readonly phoneCodes = new EphemeralCustomerPhoneCodes(
    new InMemoryEphemeralStore(this.clock),
  );
  readonly phones = new CustomerPhones(
    this.accounts,
    this.phoneCodes,
    this.profiles,
    this.tenants,
    this.sessions,
    this.sms,
    this.lockout.lockout,
    this.lockout.keys,
    new SecretGenerator(new SequentialRandomSource()),
    new HmacSecretHasher(['test', 'phone', 'key'].join('-')),
    new InMemoryTransactionManager(),
    this.clock,
  );
  readonly rules = new InMemoryCustomerAccessRepository();
  readonly catalog = new ManageCustomerCatalogUseCase(this.rules, this.ids);
  readonly groups = new ManageCustomerGroupsUseCase(
    this.rules,
    this.accounts,
    new IdCursor(new CursorCodec()),
    this.clock,
    this.ids,
  );
  readonly grants = new ManageCustomerGrantsUseCase(
    this.rules,
    this.accounts,
    this.clock,
    this.ids,
  );
  readonly permissions = new CustomerPermissions(
    this.rules,
    this.accounts,
    this.clock,
  );

  readonly directory = new InMemoryCustomerLoginDirectory();
  readonly logins = new CustomerLogins(
    this.directory,
    this.accounts,
    this.tenants,
    this.sessions,
  );
  readonly link = new LinkCustomerAccountUseCase(
    this.accounts,
    this.directory,
    this.logins,
    this.tenants,
    this.passwords,
    this.sessions,
    this.lockout.lockout,
    this.lockout.keys,
    this.ids,
    this.clock,
  );
  readonly changePassword = new ChangeCustomerPasswordUseCase(
    this.accounts,
    this.logins,
    this.tenants,
    this.passwords,
    this.sessions,
    this.lockout.lockout,
    this.lockout.keys,
    this.clock,
  );

  /**
   * The facade other modules use, over the harness's accounts and permissions.
   * @returns The facade.
   */
  facade(): LocalCustomersFacade {
    return new LocalCustomersFacade(this.accounts, this.permissions);
  }

  /**
   * A sign-up request at a business.
   * @param slug Slug of the business.
   * @param email Email of the customer.
   * @param password Password of the account.
   * @returns The request.
   */
  static request(
    slug: string,
    email: string,
    password = CustomersHarness.PASSWORD,
  ): CustomerSignUpRequest {
    return {
      tenant: slug,
      email,
      password,
      displayName: 'Carla',
      locale: 'es-CO',
    };
  }

  /**
   * Signs a customer up and confirms the emailed token.
   * @param slug Slug of the business.
   * @param email Email of the customer.
   * @param password Password of the account.
   */
  async verifiedCustomer(
    slug: string,
    email: string,
    password = CustomersHarness.PASSWORD,
  ): Promise<void> {
    await this.signUp.execute(CustomersHarness.request(slug, email, password));
    await this.confirm.execute(this.tokenSentTo(email));
  }

  /**
   * Signs a customer up at a business, confirms the email and returns the account id.
   * @param slug Slug of the business.
   * @param email Email of the customer.
   * @param password Password of the account.
   * @returns The customer id.
   */
  async customerId(
    slug: string,
    email: string,
    password = CustomersHarness.PASSWORD,
  ): Promise<string> {
    await this.verifiedCustomer(slug, email, password);
    const business = [CustomersHarness.OPEN, CustomersHarness.OTHER].find(
      (candidate) => candidate.slug === slug,
    );
    const account = await this.accounts
      .forTenant(business?.id ?? '')
      .findByEmail(email);
    if (account === null) {
      throw new Error(`No customer ${email} at ${slug}`);
    }
    return account.id;
  }

  /**
   * The verification token last emailed to an address.
   * @param email Recipient.
   * @returns The token.
   */
  tokenSentTo(email: string): string {
    const token = this.mailer.lastTo(
      email,
      IdentityEmailTemplate.EmailVerification,
    )?.variables['token'];
    if (token === undefined) {
      throw new Error(`No verification email was sent to ${email}`);
    }
    return token;
  }

  /**
   * The code last sent by SMS to a phone.
   * @param phone Phone in E.164.
   * @returns The code.
   */
  codeSentTo(phone: string): string {
    const code = this.sms.lastTo(phone)?.code;
    if (code === undefined) {
      throw new Error(`No SMS was sent to ${phone}`);
    }
    return code;
  }

  private static tenant(
    business: { id: string; slug: string },
    customerSignUp: CustomerSignUpMode,
  ) {
    return {
      id: business.id,
      slug: business.slug,
      name: business.slug,
      region: 'us-east-1',
      kind: TenantKind.Organization,
      status: TenantLifecycle.Active,
      customerSignUp,
      customerGuests:
        customerSignUp === CustomerSignUpMode.Open
          ? CustomerGuestMode.Open
          : CustomerGuestMode.Closed,
      customerGuestRetentionDays: null,
    };
  }
}
