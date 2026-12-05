import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { LocalPasskeysFacade } from './application/local-passkeys.facade.js';
import { PasskeyCeremony } from './application/passkey-ceremony.js';
import { PasskeysFacade } from './application/passkeys.facade.js';
import { PasskeyDirectory } from './domain/ports/passkey-directory.js';
import { PasskeyRepository } from './domain/ports/passkey.repository.js';
import { WebAuthnChallengeStore } from './domain/ports/webauthn-challenge-store.js';
import { WebAuthnVerifier } from './domain/ports/webauthn-verifier.js';
import { EphemeralWebAuthnChallengeStore } from './adapters/ephemeral/ephemeral-webauthn-challenge-store.js';
import { PasskeyLookupEntity } from './adapters/persistence/entities/passkey-lookup.entity.js';
import { PasskeyEntity } from './adapters/persistence/entities/passkey.entity.js';
import { TypeOrmPasskeyDirectory } from './adapters/persistence/typeorm-passkey-directory.js';
import { TypeOrmPasskeyRepository } from './adapters/persistence/typeorm-passkey.repository.js';
import { SimpleWebAuthnVerifier } from './adapters/webauthn/simple-webauthn-verifier.js';

/**
 * The part of `Passkeys` other modules depend on: its facade and what the facade needs, with the repositories and services its entry module also uses.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [PasskeyEntity],
      sharding: { key: ShardKey.User },
    }),
    PersistenceModule.forFeature({
      entities: [PasskeyLookupEntity],
      catalog: true,
    }),
  ],
  providers: [
    { provide: PasskeyRepository, useClass: TypeOrmPasskeyRepository },
    { provide: PasskeyDirectory, useClass: TypeOrmPasskeyDirectory },
    {
      provide: WebAuthnChallengeStore,
      useClass: EphemeralWebAuthnChallengeStore,
    },
    { provide: WebAuthnVerifier, useClass: SimpleWebAuthnVerifier },
    PasskeyCeremony,
    { provide: PasskeysFacade, useClass: LocalPasskeysFacade },
  ],
  exports: [
    PasskeyRepository,
    PasskeyDirectory,
    WebAuthnChallengeStore,
    WebAuthnVerifier,
    PasskeyCeremony,
    PasskeysFacade,
  ],
})
export class PasskeysCoreModule {}
