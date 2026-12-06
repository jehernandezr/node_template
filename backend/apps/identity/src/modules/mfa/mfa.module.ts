import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ChallengeVerifier } from './application/challenge-verifier.ts';
import { LocalMfaFacade } from './application/local-mfa.facade.ts';
import { ManageMfaFactorsUseCase } from './application/manage-mfa-factors.use-case.ts';
import { MfaFacade } from './application/mfa.facade.ts';
import { MfaMethodCatalog } from './application/mfa-method-catalog.ts';
import { MfaRecoveryUseCase } from './application/mfa-recovery.use-case.ts';
import { RequestMfaChallengeUseCase } from './application/request-mfa-challenge.use-case.ts';
import { StartPendingMfaUseCase } from './application/start-pending-mfa.use-case.ts';
import { StepUpUseCase } from './application/step-up.use-case.ts';
import { UserFailureCap } from './application/user-failure-cap.ts';
import { VerifyMfaUseCase } from './application/verify-mfa.use-case.ts';
import { ChallengeStore } from './ports/challenge-store.ts';
import { MfaFactorRepository } from './ports/mfa-factor-repository.ts';
import { PendingAuthenticationStore } from './ports/pending-authentication-store.ts';
import { SecretBox } from './ports/secret-box.ts';
import { AesGcmSecretBox } from './adapters/aes-gcm-secret-box.ts';
import { EphemeralChallengeStore } from './adapters/ephemeral-challenge-store.ts';
import { EphemeralPendingAuthenticationStore } from './adapters/ephemeral-pending-authentication-store.ts';
import { MfaRecoveryEntity } from './adapters/entities/mfa-recovery.entity.ts';
import { RecoveryCodeEntity } from './adapters/entities/recovery-code.entity.ts';
import { TotpFactorEntity } from './adapters/entities/totp-factor.entity.ts';
import { TypeOrmMfaFactorRepository } from './adapters/typeorm-mfa-factor.repository.ts';
import { MfaController } from './handlers/mfa.controller.ts';

import { AlertsModule } from '../alerts/alerts.module.ts';
import { DevicesCoreModule } from '../devices/devices-core.module.ts';
import { PasskeysCoreModule } from '../passkeys/passkeys-core.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { mfaShardMigrations } from './adapters/migrations/index.ts';
import { MfaTenantMoveManifest } from './adapters/mfa-tenant-move.manifest.ts';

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
