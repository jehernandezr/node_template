import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { ChallengeVerifier } from './application/challenge-verifier.js';
import { LocalMfaFacade } from './application/local-mfa.facade.js';
import { ManageMfaFactorsUseCase } from './application/use-cases/manage-mfa-factors.use-case.js';
import { MfaFacade } from './application/mfa.facade.js';
import { MfaMethodCatalog } from './application/mfa-method-catalog.js';
import { MfaRecoveryUseCase } from './application/use-cases/mfa-recovery.use-case.js';
import { RequestMfaChallengeUseCase } from './application/use-cases/request-mfa-challenge.use-case.js';
import { StartPendingMfaUseCase } from './application/use-cases/start-pending-mfa.use-case.js';
import { StepUpUseCase } from './application/use-cases/step-up.use-case.js';
import { UserFailureCap } from './application/user-failure-cap.js';
import { VerifyMfaUseCase } from './application/use-cases/verify-mfa.use-case.js';
import { ChallengeStore } from './domain/ports/challenge-store.js';
import { MfaFactorRepository } from './domain/ports/mfa-factor-repository.js';
import { PendingAuthenticationStore } from './domain/ports/pending-authentication-store.js';
import { SecretBox } from './domain/ports/secret-box.js';
import { AesGcmSecretBox } from './adapters/crypto/aes-gcm-secret-box.js';
import { EphemeralChallengeStore } from './adapters/ephemeral/ephemeral-challenge-store.js';
import { EphemeralPendingAuthenticationStore } from './adapters/ephemeral/ephemeral-pending-authentication-store.js';
import { MfaRecoveryEntity } from './adapters/persistence/entities/mfa-recovery.entity.js';
import { RecoveryCodeEntity } from './adapters/persistence/entities/recovery-code.entity.js';
import { TotpFactorEntity } from './adapters/persistence/entities/totp-factor.entity.js';
import { TypeOrmMfaFactorRepository } from './adapters/persistence/typeorm-mfa-factor.repository.js';
import { MfaController } from './handlers/http/mfa.controller.js';

import { AlertsModule } from '../alerts/alerts.module.js';
import { DevicesCoreModule } from '../devices/devices-core.module.js';
import { PasskeysCoreModule } from '../passkeys/passkeys-core.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { mfaShardMigrations } from './adapters/persistence/migrations/index.js';
import { MfaTenantMoveManifest } from './adapters/persistence/mfa-tenant-move.manifest.js';

/** Challenges, TOTP, recovery codes, step-up and recovery without a device. */
@Module({
  imports: [
    AlertsModule,
    DevicesCoreModule,
    PasskeysCoreModule,
    SessionsModule,
    UsersCoreModule,
    PersistenceModule.forFeature({
      entities: [TotpFactorEntity, RecoveryCodeEntity, MfaRecoveryEntity],
      sharding: { key: ShardKey.User },
    }),
  ],
  controllers: [MfaController],
  providers: [
    {
      provide: PendingAuthenticationStore,
      useClass: EphemeralPendingAuthenticationStore,
    },
    { provide: ChallengeStore, useClass: EphemeralChallengeStore },
    { provide: MfaFactorRepository, useClass: TypeOrmMfaFactorRepository },
    { provide: SecretBox, useClass: AesGcmSecretBox },
    MfaMethodCatalog,
    StartPendingMfaUseCase,
    RequestMfaChallengeUseCase,
    UserFailureCap,
    ChallengeVerifier,
    VerifyMfaUseCase,
    StepUpUseCase,
    ManageMfaFactorsUseCase,
    MfaRecoveryUseCase,
    { provide: MfaFacade, useClass: LocalMfaFacade },
  ],
  exports: [MfaFacade],
})
export class MfaModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = mfaShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new MfaTenantMoveManifest();
}
