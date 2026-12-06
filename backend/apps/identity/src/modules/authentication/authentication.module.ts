import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { LockoutKeys } from './application/lockout-keys.ts';
import { LoginAttemptHistory } from './application/login-attempt-history.ts';
import { RotateLoginAttemptPartitionsJob } from './handlers/rotate-login-attempt-partitions.job.ts';
import { RotateLoginAttemptPartitionsUseCase } from './application/rotate-login-attempt-partitions.use-case.ts';
import { LoginAttemptRetention } from './ports/login-attempt-retention.ts';
import { TypeOrmLoginAttemptRetention } from './adapters/typeorm-login-attempt-retention.ts';
import { SignInWithPasswordUseCase } from './application/sign-in-with-password.use-case.ts';
import { LockoutStore } from './ports/lockout-store.ts';
import { AttemptCounters } from './ports/attempt-counters.ts';
import { CaptchaVerifier } from './ports/captcha-verifier.ts';
import { LoginLockout } from './application/login-lockout.ts';
import { UnlockAccountUseCase } from './application/unlock-account.use-case.ts';
import { AcceptingCaptchaVerifier } from './adapters/accepting-captcha-verifier.ts';
import { RateLimiterAttemptCounters } from './adapters/rate-limiter-attempt-counters.ts';
import { LoginAttemptRepository } from './ports/login-attempt.repository.ts';
import { EphemeralLockoutStore } from './adapters/ephemeral-lockout-store.ts';
import { LoginAttemptEntity } from './adapters/entities/login-attempt.entity.ts';
import { TypeOrmLoginAttemptRepository } from './adapters/typeorm-login-attempt.repository.ts';
import { AuthenticationController } from './handlers/authentication.controller.ts';

import { AccessCoreModule } from '../access/access-core.module.ts';
import { AlertsModule } from '../alerts/alerts.module.ts';
import { DevicesCoreModule } from '../devices/devices-core.module.ts';
import { MfaModule } from '../mfa/mfa.module.ts';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.ts';
import { SessionsModule } from '../sessions/sessions.module.ts';
import { UsersCoreModule } from '../users/users-core.module.ts';
import { authenticationShardMigrations } from './adapters/migrations/index.ts';
import { AuthenticationTenantMoveManifest } from './adapters/authentication-tenant-move.manifest.ts';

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
