import { z } from 'zod';
import { BuiltArtifactEnvironment } from '../built-artifact-environment.ts';
import { ConfigSection } from '../config-section.ts';
import { DeployEnvironment } from '../enums/deploy-environment.enum.ts';
import { NodeEnv } from '../enums/node-env.enum.ts';

/**
 * Service identity. It is cloud-agnostic: what is specific to AWS or
 * Valkey is declared by the adapter in its section.
 */
export const serviceConfigSchema = z.object({
  NODE_ENV: z.enum(NodeEnv).default(NodeEnv.Development),
  SERVICE_NAME: z.string().trim().min(1),
  /** Deployed environment. Travels as `deployment.environment.name`. */
  DEPLOY_ENVIRONMENT: z
    .enum(DeployEnvironment)
    .default(DeployEnvironment.Local),
  /** Deployed version. Travels as `service.version` in traces, metrics and logs. */
  SERVICE_VERSION: z.string().trim().min(1).optional(),
});

export type ServiceSettings = z.infer<typeof serviceConfigSchema>;

/**
 * The section every service loads. Unlike `serviceConfigSchema`, which services extend, it refuses a built artifact
 * without `DEPLOY_ENVIRONMENT` instead of defaulting it to `local`.
 */
export const ServiceConfig = new ConfigSection<ServiceSettings>(
  'service',
  serviceConfigSchema
    .extend({ DEPLOY_ENVIRONMENT: z.enum(DeployEnvironment).optional() })
    .superRefine((settings, ctx) => {
      if (
        BuiltArtifactEnvironment.missing(
          settings.NODE_ENV,
          settings.DEPLOY_ENVIRONMENT,
        )
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['DEPLOY_ENVIRONMENT'],
          message: BuiltArtifactEnvironment.MESSAGE,
        });
      }
    })
    .transform((settings) => ({
      ...settings,
      DEPLOY_ENVIRONMENT:
        settings.DEPLOY_ENVIRONMENT ?? DeployEnvironment.Local,
    })),
);
