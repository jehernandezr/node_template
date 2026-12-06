import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { LocalUsersFacade } from './application/local-users.facade.js';
import { SetLastTenantUseCase } from './application/set-last-tenant.use-case.js';
import { UserReader } from './application/user-reader.js';
import { UserRegistrar } from './application/user-registrar.js';
import { UsersFacade } from './application/users.facade.js';
import { EmailFingerprinter } from './ports/email-fingerprinter.js';
import { UserDirectory } from './ports/user-directory.js';
import { UserRepository } from './ports/user.repository.js';
import { HmacEmailFingerprinter } from './adapters/hmac-email-fingerprinter.js';
import { IdentityLookupEntity } from './adapters/entities/identity-lookup.entity.js';
import { UserEntity } from './adapters/entities/user.entity.js';
import { TypeOrmUserDirectory } from './adapters/typeorm-user-directory.js';
import { TypeOrmUserRepository } from './adapters/typeorm-user.repository.js';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.js';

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
    UserReader,
    UserRegistrar,
    SetLastTenantUseCase,
    { provide: UsersFacade, useClass: LocalUsersFacade },
  ],
  exports: [
    UserRepository,
    UserDirectory,
    EmailFingerprinter,
    UserReader,
    UserRegistrar,
    SetLastTenantUseCase,
    UsersFacade,
  ],
})
export class UsersCoreModule {}
