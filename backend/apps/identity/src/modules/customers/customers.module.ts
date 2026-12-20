import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module.ts';
import { AuthenticationModule } from '../authentication/authentication.module.ts';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { TenantsCoreModule } from '../tenants/tenants-core.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { ChangeCustomerPasswordUseCase } from './application/change-customer-password.use-case.ts';
import { ConfirmCustomerEmailUseCase } from './application/confirm-customer-email.use-case.ts';
import { CustomerGuests } from './application/customer-guests.ts';
import { CustomerLogins } from './application/customer-logins.ts';
import { CustomerPhones } from './application/customer-phones.ts';
import { CustomerSocialIdentities } from './application/customer-social-identities.ts';
import { CustomerProfiles } from './application/customer-profiles.ts';
import { ManageCustomerCatalogUseCase } from './application/manage-customer-catalog.use-case.ts';
import { ManageCustomerGrantsUseCase } from './application/manage-customer-grants.use-case.ts';
import { ManageCustomerGroupsUseCase } from './application/manage-customer-groups.use-case.ts';
import { LinkCustomerAccountUseCase } from './application/link-customer-account.use-case.ts';
import { SignInCustomerUseCase } from './application/sign-in-customer.use-case.ts';
import { SignUpCustomerUseCase } from './application/sign-up-customer.use-case.ts';
import { SocialTokenVerifierProviders } from './adapters/social-token-verifier.provider.ts';
import { EphemeralCustomerPhoneCodes } from './adapters/ephemeral-customer-phone-codes.ts';
import { CustomersTenantMoveManifest } from './adapters/customers-tenant-move.manifest.ts';
import {
  customersModuleCatalogMigrations,
  customersModuleShardMigrations,
} from './adapters/migrations/index.ts';
import { CustomersCoreModule } from './customers-core.module.ts';
import { CustomerAccessController } from './handlers/customer-access.controller.ts';
import { CustomersController } from './handlers/customers.controller.ts';
import { CustomersInternalHandler } from './handlers/customers.internal.ts';
import { CustomerPhoneCodes } from './ports/customer-phone-codes.ts';
import { TypeOrmCustomerGuestRetention } from './adapters/typeorm-customer-guest-retention.ts';
import { EraseUnclaimedGuestsUseCase } from './application/erase-unclaimed-guests.use-case.ts';
import { EraseUnclaimedGuestsJob } from './handlers/erase-unclaimed-guests.job.ts';
import { CustomerGuestRetention } from './ports/customer-guest-retention.ts';

/**
 * The customers of each tenant's business: their accounts, separate per business, sign-up when the business takes
 * it, email verification, sign-in into customer sessions with a password, an SMS code to a verified phone or a
 * Google or Apple account, guests
 * who buy without an account and their claim,
 * logins joined across businesses, the staff's list of
 * customers and the access rules the business gives its customers: a permission catalog, rule sets, groups and
 * grants.
 */
@Module({
  imports: [
    CustomersCoreModule,
    AlertsModule,
    AuthenticationModule,
    PasswordsCoreModule,
    SessionsModule,
    TenantsCoreModule,
    UsersCoreModule,
  ],
  controllers: [CustomersController, CustomerAccessController],
  providers: [
    SignUpCustomerUseCase,
    ConfirmCustomerEmailUseCase,
    SignInCustomerUseCase,
    CustomerProfiles,
    CustomerLogins,
    CustomerGuests,
    CustomerPhones,
    { provide: CustomerPhoneCodes, useClass: EphemeralCustomerPhoneCodes },
    CustomerSocialIdentities,
    ...SocialTokenVerifierProviders,
    LinkCustomerAccountUseCase,
    ChangeCustomerPasswordUseCase,
    ManageCustomerCatalogUseCase,
    ManageCustomerGroupsUseCase,
    ManageCustomerGrantsUseCase,
    CustomersInternalHandler,
    {
      provide: CustomerGuestRetention,
      useClass: TypeOrmCustomerGuestRetention,
    },
    EraseUnclaimedGuestsUseCase,
    EraseUnclaimedGuestsJob,
  ],
})
export class CustomersModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = customersModuleShardMigrations;

  /** Catalog migrations of the module, in timestamp order. */
  static readonly catalogMigrations = customersModuleCatalogMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new CustomersTenantMoveManifest();
}
