import { z } from 'zod';
import { IdSchema } from '@contracts/platform';
import { sagaLogConfigSchema } from '@apps/sagas/engine';
import {
  internalHttpConfigSchema,
  regionsConfigSchema,
} from '@platform/service';
import {
  DeployEnvironment,
  EnvironmentAllowance,
  envDuration,
  envList,
  envNumber,
  secret,
  serviceConfigSchema,
} from '@platform/config';
import { IdentityDefaults } from './shared/constants/identity-defaults.constants.ts';
import { IdentityMailerKind } from './shared/enums/identity-mailer-kind.enum.ts';
import { WebAuthnRelyingParty } from './shared/utils/webauthn-relying-party.ts';

/** Outside `local`, identity sends its email through notifications only. */
const MAILER = new EnvironmentAllowance<IdentityMailerKind>('IDENTITY_MAILER', {
  [DeployEnvironment.Dev]: [IdentityMailerKind.Notifications],
  [DeployEnvironment.Staging]: [IdentityMailerKind.Notifications],
  [DeployEnvironment.Prod]: [IdentityMailerKind.Notifications],
});

/**
 * Identity configuration. Its region is `SERVICE_REGION`, its issuer `AUTH_ISSUER`, and its WebAuthn origins are
 * `WEB_ORIGINS`, whose first host is the relying party id.
 */
export const identityConfigSchema = serviceConfigSchema
  .extend({
    /** The region identity serves: the `rgn` of its tokens and the home of the tenants and users it creates. */
    SERVICE_REGION: z.string().trim().min(1).max(32),
    REGIONS: regionsConfigSchema.shape.REGIONS,
    /** The `iss` of the access tokens identity signs, the issuer of its region. */
    AUTH_ISSUER: z.url(),
    AUTH_JWKS_URL: z.url(),
    IDENTITY_SIGNING_KEYS: secret({ minLength: 2 }),
    IDENTITY_EMAIL_PEPPER: secret({ minLength: 32 }),
    IDENTITY_TOKEN_PEPPER: secret({ minLength: 32 }),
    IDENTITY_API_KEY_PEPPER: secret({ minLength: 32 }),
    IDENTITY_DEVICE_ID_KEY: secret({ minLength: 32 }),
    IDENTITY_DATA_KEY: secret({ minLength: 32 }),
    ...internalHttpConfigSchema.shape,
    ...sagaLogConfigSchema.shape,
    ACCESS_TOKEN_TTL: envDuration()
      .pipe(z.number().min(600_000).max(900_000))
      .default(IdentityDefaults.defaultAccessTokenTtlMs),
    SESSION_IDLE_TTL: envDuration().default(
      IdentityDefaults.defaultSessionIdleTtlMs,
    ),
    SESSION_ABSOLUTE_TTL: envDuration().default(
      IdentityDefaults.defaultSessionAbsoluteTtlMs,
    ),
    /** Days an erased user stays restorable before the purge deletes its personal data. */
    IDENTITY_ERASURE_GRACE_DAYS: envNumber({ min: 1 }).default(
      IdentityDefaults.erasureGraceDays,
    ),
    IDENTITY_DEFAULT_TENANT_ID: IdSchema,
    IDENTITY_PLATFORM_TENANT_ID: IdSchema,
    WEBAUTHN_RP_NAME: z.string().trim().min(1),
    /** The web origins passkeys are accepted from; the host of the first one is the relying party id. */
    WEB_ORIGINS: envList().pipe(z.array(z.url()).min(1)),
    MFA_RECOVERY_BASE_HOURS: envNumber({ min: 1 }).default(
      IdentityDefaults.defaultMfaRecoveryBaseHours,
    ),
    API_KEY_ROTATION_GRACE_HOURS: envNumber({ min: 1 }).default(
      IdentityDefaults.defaultApiKeyRotationGraceHours,
    ),
    IDENTITY_MAILER: z
      .enum(IdentityMailerKind)
      .default(IdentityMailerKind.Memory),
    /** OAuth client ids of the apps that sign customers in with Google; empty turns Google sign-in off. */
    IDENTITY_SOCIAL_GOOGLE_CLIENT_IDS: envList()
      .pipe(z.array(z.string().min(1)))
      .default([]),
    /** Services ids and bundle ids that sign customers in with Apple; empty turns Apple sign-in off. */
    IDENTITY_SOCIAL_APPLE_CLIENT_IDS: envList()
      .pipe(z.array(z.string().min(1)))
      .default([]),
  })
  .superRefine((config, ctx) => {
    const refused =
      WebAuthnRelyingParty.of(config.WEB_ORIGINS)?.refusedOrigins() ?? [];
    if (refused.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEB_ORIGINS'],
        message: `Every web origin must be on the host of the first one or below it: ${refused.join(', ')}`,
      });
    }
    if (config.SESSION_ABSOLUTE_TTL < config.SESSION_IDLE_TTL) {
      ctx.addIssue({
        code: 'custom',
        path: ['SESSION_ABSOLUTE_TTL'],
        message: 'SESSION_ABSOLUTE_TTL cannot be less than SESSION_IDLE_TTL',
      });
    }
    MAILER.check(config.DEPLOY_ENVIRONMENT, config.IDENTITY_MAILER, ctx);
  });

export type IdentityConfig = z.output<typeof identityConfigSchema>;
