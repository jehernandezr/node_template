import { DeployEnvironment, secret } from '@platform/config';
import { z } from 'zod';

/**
 * The variables of the data keys a service reads, and the rule that ties them to the environment: a deployed
 * environment uses its KMS key (`KEYS_DATA_KEY_ARN`, set by the `keys` option of `service-base`), and only `local`
 * uses a root key from config (`KEYS_LOCAL_ROOT_KEY`).
 */
export class KeysConfig {
  /** Fields to spread into the config schema of a service that encrypts fields. */
  static readonly shape = {
    /** ARN of the service's KMS data key; Terraform sets it. */
    KEYS_DATA_KEY_ARN: z.string().startsWith('arn:').optional(),
    /** Root key of `LocalKeyManagement`, only in `local`. */
    KEYS_LOCAL_ROOT_KEY: secret({ minLength: 32 }).optional(),
  };

  /**
   * Adds an issue unless the environment has exactly the key source it may use.
   * @param environment `DEPLOY_ENVIRONMENT` of the process.
   * @param config The two variables.
   * @param config.KEYS_DATA_KEY_ARN ARN of the KMS data key.
   * @param config.KEYS_LOCAL_ROOT_KEY Local root key.
   * @param ctx Refinement context of the service schema.
   */
  static check(
    environment: DeployEnvironment,
    config: {
      readonly KEYS_DATA_KEY_ARN?: string;
      readonly KEYS_LOCAL_ROOT_KEY?: unknown;
    },
    ctx: z.RefinementCtx,
  ): void {
    const local = environment === DeployEnvironment.Local;
    if (!local && config.KEYS_LOCAL_ROOT_KEY !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['KEYS_LOCAL_ROOT_KEY'],
        message: `KEYS_LOCAL_ROOT_KEY is only allowed in local, not in ${environment}`,
      });
    }
    if (!local && config.KEYS_DATA_KEY_ARN === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['KEYS_DATA_KEY_ARN'],
        message: `${environment} needs KEYS_DATA_KEY_ARN`,
      });
    }
    if (
      local &&
      config.KEYS_DATA_KEY_ARN === undefined &&
      config.KEYS_LOCAL_ROOT_KEY === undefined
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['KEYS_LOCAL_ROOT_KEY'],
        message: 'local needs KEYS_LOCAL_ROOT_KEY or KEYS_DATA_KEY_ARN',
      });
    }
  }
}
