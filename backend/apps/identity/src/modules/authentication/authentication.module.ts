import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { LockoutKeys } from './application/lockout-keys.js';
import { LoginAttemptHistory } from './application/login-attempt-history.js';
import { RotateLoginAttemptPartitionsJob } from './handlers/rotate-login-attempt-partitions.job.js';
import { RotateLoginAttemptPartitionsUseCase } from './application/rotate-login-attempt-partitions.use-case.js';
import { LoginAttemptRetention } from './ports/login-attempt-retention.js';
import { TypeOrmLoginAttemptRetention } from './adapters/typeorm-login-attempt-retention.js';
import { SignInWithPasswordUseCase } from './application/sign-in-with-password.use-case.js';
import { LockoutStore } from './ports/lockout-store.js';
import { AttemptCounters } from './ports/attempt-counters.js';
import { CaptchaVerifier } from './ports/captcha-verifier.js';
import { LoginLockout } from './application/login-lockout.js';
import { UnlockAccountUseCase } from './application/unlock-account.use-case.js';
import { AcceptingCaptchaVerifier } from './adapters/accepting-captcha-verifier.js';
import { RateLimiterAttemptCounters } from './adapters/rate-limiter-attempt-counters.js';
import { LoginAttemptRepository } from './ports/login-attempt.repository.js';
import { EphemeralLockoutStore } from './adapters/ephemeral-lockout-store.js';
import { LoginAttemptEntity } from './adapters/entities/login-attempt.entity.js';
import { TypeOrmLoginAttemptRepository } from './adapters/typeorm-login-attempt.repository.js';
import { AuthenticationController } from './handlers/authentication.controller.js';

import { AccessCoreModule } from '../access/access-core.module.js';
import { AlertsModule } from '../alerts/alerts.module.js';
import { DevicesCoreModule } from '../devices/devices-core.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { authenticationShardMigrations } from './adapters/migrations/index.js';
import { AuthenticationTenantMoveManifest } from './adapters/authentication-tenant-move.manifest.js';

/**
 * Password sign-in, lockout by attempts and account unlock. It exports the lockout to the API keys and to the
 * "It was not me" of the devices, and the sign-in history to the account erasure.
 */
@Module({
  imports: [
    AccessCoreModule,
    AlertsModule,
    DevicesCoreModule,
    MfaModule,
    PasswordsCoreModule,
    SessionsModule,
    UsersCoreModule,
    PersistenceModule.forFeature({
      entities: [LoginAttemptEntity],
    }),
  ],
  controllers: [AuthenticationController],
  providers: [
    { provide: LockoutStore, useClass: EphemeralLockoutStore },
    { provide: AttemptCounters, useClass: RateLimiterAttemptCounters },
    { provide: CaptchaVerifier, useClass: AcceptingCaptchaVerifier },
    LoginLockout,
    UnlockAccountUseCase,
    {
      provide: LoginAttemptRepository,
      useClass: TypeOrmLoginAttemptRepository,
    },
    {
      provide: LoginAttemptRetention,
      useClass: TypeOrmLoginAttemptRetention,
    },
    RotateLoginAttemptPartitionsJob,
    RotateLoginAttemptPartitionsUseCase,
    LockoutKeys,
    SignInWithPasswordUseCase,
    LoginAttemptHistory,
  ],
  exports: [LoginLockout, LockoutKeys, LoginAttemptHistory],
})
export class AuthenticationModule {
  /** Shard migrations of the module, in timestamp order. */
  static readonly shardMigrations = authenticationShardMigrations;

  /** The shard tables that travel with a tenant when it moves to another shard. */
  static readonly tenantMoveManifest = new AuthenticationTenantMoveManifest();
}
