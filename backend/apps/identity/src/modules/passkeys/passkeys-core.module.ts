import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { LocalPasskeysFacade } from './application/local-passkeys.facade.ts';
import { PasskeyCeremony } from './application/passkey-ceremony.ts';
import { PasskeysFacade } from './application/passkeys.facade.ts';
import { PasskeyDirectory } from './ports/passkey-directory.ts';
import { PasskeyRepository } from './ports/passkey.repository.ts';
import { WebAuthnChallengeStore } from './ports/webauthn-challenge-store.ts';
import { WebAuthnVerifier } from './ports/webauthn-verifier.ts';
import { EphemeralWebAuthnChallengeStore } from './adapters/ephemeral-webauthn-challenge-store.ts';
import { PasskeyLookupEntity } from './adapters/entities/passkey-lookup.entity.ts';
import { PasskeyEntity } from './adapters/entities/passkey.entity.ts';
import { TypeOrmPasskeyDirectory } from './adapters/typeorm-passkey-directory.ts';
import { TypeOrmPasskeyRepository } from './adapters/typeorm-passkey.repository.ts';
import { SimpleWebAuthnVerifier } from './adapters/simple-webauthn-verifier.ts';

/**
 * The part of `Passkeys` other modules depend on: its facade and what the facade needs, with the repositories and services its entry module also uses.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [PasskeyEntity],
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
