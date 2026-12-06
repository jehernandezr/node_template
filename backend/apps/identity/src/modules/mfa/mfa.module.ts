import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ChallengeVerifier } from './application/challenge-verifier.js';
import { LocalMfaFacade } from './application/local-mfa.facade.js';
import { ManageMfaFactorsUseCase } from './application/manage-mfa-factors.use-case.js';
import { MfaFacade } from './application/mfa.facade.js';
import { MfaMethodCatalog } from './application/mfa-method-catalog.js';
import { MfaRecoveryUseCase } from './application/mfa-recovery.use-case.js';
import { RequestMfaChallengeUseCase } from './application/request-mfa-challenge.use-case.js';
import { StartPendingMfaUseCase } from './application/start-pending-mfa.use-case.js';
import { StepUpUseCase } from './application/step-up.use-case.js';
import { UserFailureCap } from './application/user-failure-cap.js';
import { VerifyMfaUseCase } from './application/verify-mfa.use-case.js';
import { ChallengeStore } from './ports/challenge-store.js';
import { MfaFactorRepository } from './ports/mfa-factor-repository.js';
import { PendingAuthenticationStore } from './ports/pending-authentication-store.js';
import { SecretBox } from './ports/secret-box.js';
import { AesGcmSecretBox } from './adapters/aes-gcm-secret-box.js';
import { EphemeralChallengeStore } from './adapters/ephemeral-challenge-store.js';
import { EphemeralPendingAuthenticationStore } from './adapters/ephemeral-pending-authentication-store.js';
import { MfaRecoveryEntity } from './adapters/entities/mfa-recovery.entity.js';
import { RecoveryCodeEntity } from './adapters/entities/recovery-code.entity.js';
import { TotpFactorEntity } from './adapters/entities/totp-factor.entity.js';
import { TypeOrmMfaFactorRepository } from './adapters/typeorm-mfa-factor.repository.js';
import { MfaController } from './handlers/mfa.controller.js';

import { AlertsModule } from '../alerts/alerts.module.js';
import { DevicesCoreModule } from '../devices/devices-core.module.js';
import { PasskeysCoreModule } from '../passkeys/passkeys-core.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { mfaShardMigrations } from './adapters/migrations/index.js';
import { MfaTenantMoveManifest } from './adapters/mfa-tenant-move.manifest.js';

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
