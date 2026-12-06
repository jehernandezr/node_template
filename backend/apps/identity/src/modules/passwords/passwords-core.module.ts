import { Module } from '@nestjs/common';
import { BloomModule } from '@platform/bloom/nest';
import { PersistenceModule } from '@platform/persistence/nest';
import { LocalPasswordsFacade } from './application/local-passwords.facade.ts';
import { PasswordAcceptance } from './application/password-acceptance.ts';
import { PasswordVerifier } from './application/password-verifier.ts';
import { PasswordsFacade } from './application/passwords.facade.ts';
import { BreachedPasswordList } from './ports/breached-password-list.ts';
import { PasswordCredentialRepository } from './ports/password-credential.repository.ts';
import { PasswordHasher } from './ports/password-hasher.ts';
import { PasswordResetRepository } from './ports/password-reset.repository.ts';
import { PasswordResetRetention } from './ports/password-reset-retention.ts';
import { PasswordResetEntity } from './adapters/entities/password-reset.entity.ts';
import { TypeOrmPasswordResetRepository } from './adapters/typeorm-password-reset.repository.ts';
import { TypeOrmPasswordResetRetention } from './adapters/typeorm-password-reset-retention.ts';
import { NodeArgon2idHasher } from './adapters/node-argon2id-hasher.ts';
import { PasswordCredentialEntity } from './adapters/entities/password-credential.entity.ts';
import { TypeOrmPasswordCredentialRepository } from './adapters/typeorm-password-credential.repository.ts';
import { BloomBreachedPasswordList } from './adapters/bloom-breached-password-list.ts';
import { KnownBreachedPasswordsSource } from './adapters/known-breached-passwords-source.ts';
import { BloomFilterName } from '../../shared/enums/bloom-filter-name.enum.ts';

/**
 * The part of `Passwords` other modules depend on: its facade and what the facade needs, with the repositories and services its entry module also uses.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [PasswordCredentialEntity, PasswordResetEntity],
    }),
    BloomModule.forFeature({
      definition: {
        name: BloomFilterName.BreachedPasswords,
        expectedItems: PasswordsCoreModule.BREACHED_PASSWORDS_CAPACITY,
        falsePositiveRate: 0.001,
        rebuildCron: '0 4 * * 0',
      },
      source: KnownBreachedPasswordsSource,
    }),
  ],
  providers: [
    {
      provide: PasswordCredentialRepository,
      useClass: TypeOrmPasswordCredentialRepository,
    },
    { provide: PasswordHasher, useClass: NodeArgon2idHasher },
    KnownBreachedPasswordsSource,
    { provide: BreachedPasswordList, useClass: BloomBreachedPasswordList },
    {
      provide: PasswordResetRepository,
      useClass: TypeOrmPasswordResetRepository,
    },
    {
      provide: PasswordResetRetention,
      useClass: TypeOrmPasswordResetRetention,
    },
    PasswordAcceptance,
    PasswordVerifier,
    { provide: PasswordsFacade, useClass: LocalPasswordsFacade },
  ],
  exports: [
    PasswordCredentialRepository,
    PasswordHasher,
    KnownBreachedPasswordsSource,
    BreachedPasswordList,
    PasswordResetRepository,
    PasswordResetRetention,
    PasswordAcceptance,
    PasswordVerifier,
    PasswordsFacade,
  ],
})
export class PasswordsCoreModule {
  /** Room above the starting list: the Have I Been Pwned list arrives through the same filter. */
  static readonly BREACHED_PASSWORDS_CAPACITY = 10_000;
}
