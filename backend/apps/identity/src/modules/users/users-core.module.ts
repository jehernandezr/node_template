import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { LocalUsersFacade } from './application/local-users.facade.ts';
import { SetLastTenantUseCase } from './application/set-last-tenant.use-case.ts';
import { UserReader } from './application/user-reader.ts';
import { UserRegistrar } from './application/user-registrar.ts';
import { UsersFacade } from './application/users.facade.ts';
import { EmailFingerprinter } from './ports/email-fingerprinter.ts';
import { EmailProofStore } from './ports/email-proof-store.ts';
import { UserDirectory } from './ports/user-directory.ts';
import { UserRepository } from './ports/user.repository.ts';
import { HmacEmailFingerprinter } from './adapters/hmac-email-fingerprinter.ts';
import { EphemeralEmailProofStore } from './adapters/ephemeral-email-proof-store.ts';
import { IdentityLookupEntity } from './adapters/entities/identity-lookup.entity.ts';
import { UserEntity } from './adapters/entities/user.entity.ts';
import { TypeOrmUserDirectory } from './adapters/typeorm-user-directory.ts';
import { TypeOrmUserRepository } from './adapters/typeorm-user.repository.ts';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.ts';

/**
 * The part of `Users` other modules depend on: its facade and what the facade needs, with the repositories and services its entry module also uses.
 */
@Module({
  imports: [
    PasswordsCoreModule,
    PersistenceModule.forFeature({
      entities: [UserEntity],
    }),
    PersistenceModule.forFeature({
      entities: [IdentityLookupEntity],
      catalog: true,
    }),
  ],
  providers: [
    { provide: UserRepository, useClass: TypeOrmUserRepository },
    { provide: UserDirectory, useClass: TypeOrmUserDirectory },
    { provide: EmailFingerprinter, useClass: HmacEmailFingerprinter },
    { provide: EmailProofStore, useClass: EphemeralEmailProofStore },
    UserReader,
    UserRegistrar,
    SetLastTenantUseCase,
    { provide: UsersFacade, useClass: LocalUsersFacade },
  ],
  exports: [
    UserRepository,
    UserDirectory,
    EmailFingerprinter,
    EmailProofStore,
    UserReader,
    UserRegistrar,
    SetLastTenantUseCase,
    UsersFacade,
  ],
})
export class UsersCoreModule {}
