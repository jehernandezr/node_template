import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module.ts';
import { AuthenticationModule } from '../authentication/authentication.module.ts';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { TenantsCoreModule } from '../tenants/tenants-core.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { ConfirmCustomerEmailUseCase } from './application/confirm-customer-email.use-case.ts';
import { CustomerProfiles } from './application/customer-profiles.ts';
import { SignInCustomerUseCase } from './application/sign-in-customer.use-case.ts';
import { SignUpCustomerUseCase } from './application/sign-up-customer.use-case.ts';
import { CustomersTenantMoveManifest } from './adapters/customers-tenant-move.manifest.ts';
import { customersModuleShardMigrations } from './adapters/migrations/index.ts';
import { CustomersCoreModule } from './customers-core.module.ts';
import { CustomersController } from './handlers/customers.controller.ts';

/**
 * The customers of each tenant's business: their accounts, separate per business, sign-up when the business takes
 * it, email verification, sign-in into customer sessions and the staff's list of customers.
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
  controllers: [CustomersController],
  providers: [
    SignUpCustomerUseCase,
    ConfirmCustomerEmailUseCase,
    SignInCustomerUseCase,
    CustomerProfiles,
  ],
})
export class CustomersModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = customersModuleShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new CustomersTenantMoveManifest();
}
