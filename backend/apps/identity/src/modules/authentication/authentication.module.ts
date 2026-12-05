import { Module } from '@nestjs/common';
import { PersistenceModule } from '@platform/persistence/nest';
import { ShardKey } from '@platform/sharding';
import { LockoutKeys } from './application/lockout-keys.js';
import { LoginAttemptHistory } from './application/login-attempt-history.js';
import { RotateLoginAttemptPartitionsJob } from './handlers/jobs/rotate-login-attempt-partitions.job.js';
import { RotateLoginAttemptPartitionsUseCase } from './application/use-cases/rotate-login-attempt-partitions.use-case.js';
import { LoginAttemptRetention } from './domain/ports/login-attempt-retention.js';
import { TypeOrmLoginAttemptRetention } from './adapters/persistence/typeorm-login-attempt-retention.js';
import { SignInWithPasswordUseCase } from './application/use-cases/sign-in-with-password.use-case.js';
import { LockoutStore } from './domain/ports/lockout-store.js';
import { AttemptCounters } from './domain/ports/attempt-counters.js';
import { CaptchaVerifier } from './domain/ports/captcha-verifier.js';
import { LoginLockout } from './application/login-lockout.js';
import { UnlockAccountUseCase } from './application/use-cases/unlock-account.use-case.js';
import { AcceptingCaptchaVerifier } from './adapters/captcha/accepting-captcha-verifier.js';
import { RateLimiterAttemptCounters } from './adapters/rate-limiting/rate-limiter-attempt-counters.js';
import { LoginAttemptRepository } from './domain/ports/login-attempt.repository.js';
import { EphemeralLockoutStore } from './adapters/ephemeral/ephemeral-lockout-store.js';
import { LoginAttemptEntity } from './adapters/persistence/entities/login-attempt.entity.js';
import { TypeOrmLoginAttemptRepository } from './adapters/persistence/typeorm-login-attempt.repository.js';
import { AuthenticationController } from './handlers/http/authentication.controller.js';

import { AccessCoreModule } from '../access/access-core.module.js';
import { AlertsModule } from '../alerts/alerts.module.js';
import { DevicesCoreModule } from '../devices/devices-core.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { PasswordsCoreModule } from '../passwords/passwords-core.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersCoreModule } from '../users/users-core.module.js';
import { authenticationShardMigrations } from './adapters/persistence/migrations/index.js';
import { AuthenticationTenantMoveManifest } from './adapters/persistence/authentication-tenant-move.manifest.js';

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
      sharding: { key: ShardKey.User },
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
