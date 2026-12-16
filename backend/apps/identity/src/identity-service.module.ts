import { Module } from '@nestjs/common';
import { ValkeyUsageCounterStore } from '@platform/adapters-valkey';
import { ValkeyMeteringModule } from '@platform/adapters-valkey/nest';
import { identityContract } from '@contracts/identity';
import { FlagsModule } from '@platform/flags/nest';
import { HttpModule } from '@platform/http/nest';
import { MeteringModule } from '@platform/metering/nest';
import { QuotasModule } from '@platform/quotas/nest';
import { IdentityAuthModule } from './shared/auth/identity-auth.module.ts';
import { IdentityEphemeralModule } from './shared/ephemeral/identity-ephemeral.module.ts';
import { IdentitySecurityModule } from './shared/security/identity-security.module.ts';
import { IDENTITY_ERROR_CATALOGS } from './shared/constants/identity-error-catalogs.constants.ts';
import { IdentitySignInModule } from './shared/sign-in/identity-sign-in.module.ts';
import { AccessModule } from './modules/access/access.module.ts';
import { AlertsModule } from './modules/alerts/alerts.module.ts';
import { ApiKeysModule } from './modules/api-keys/api-keys.module.ts';
import { AuthenticationModule } from './modules/authentication/authentication.module.ts';
import { DevicesModule } from './modules/devices/devices.module.ts';
import { InvitationsModule } from './modules/invitations/invitations.module.ts';
import { MfaModule } from './modules/mfa/mfa.module.ts';
import { PasskeysModule } from './modules/passkeys/passkeys.module.ts';
import { PasswordsModule } from './modules/passwords/passwords.module.ts';
import { SessionsModule } from './modules/sessions/sessions.module.ts';
import { TenantMovesModule } from './modules/tenant-moves/tenant-moves.module.ts';
import { TenantsModule } from './modules/tenants/tenants.module.ts';
import { TokensModule } from './modules/tokens/tokens.module.ts';
import { UsersModule } from './modules/users/users.module.ts';
import { CustomersModule } from './modules/customers/customers.module.ts';
// generated:modules:imports

/** Root module of identity: users, credentials, sessions, tenants, access and their internal RPCs over the platform runtime. */
@Module({
  imports: [
    IdentityAuthModule,
    IdentitySignInModule,
    IdentitySecurityModule,
    IdentityEphemeralModule,
    FlagsModule.forRoot(),
    HttpModule.forRoot({
      contract: identityContract,
      catalogs: IDENTITY_ERROR_CATALOGS,
    }),
    ValkeyMeteringModule,
    MeteringModule.forRoot({
      service: identityContract.service,
      counters: ValkeyUsageCounterStore,
    }),
    QuotasModule,
    UsersModule,
    PasswordsModule,
    AuthenticationModule,
    DevicesModule,
    MfaModule,
    PasskeysModule,
    SessionsModule,
    TokensModule,
    TenantsModule,
    AccessModule,
    InvitationsModule,
    ApiKeysModule,
    AlertsModule,
    TenantMovesModule,
    CustomersModule,
    // generated:modules
  ],
})
export class IdentityServiceModule {}
