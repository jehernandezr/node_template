import { z } from 'zod';
import { serviceConfigSchema } from '@platform/config';
import { KeysConfig } from '@platform/keys';
import { internalHttpConfigSchema } from '@platform/service';

/**
 * webhooks configuration. The libraries read their own (database, Valkey, auth) by their section. The signing secrets
 * of the endpoints are sealed with the service's KMS data key (`KEYS_DATA_KEY_ARN`), or in `local` with
 * `KEYS_LOCAL_ROOT_KEY`.
 */
export const webhooksConfigSchema = serviceConfigSchema
  .extend({
    ...internalHttpConfigSchema.shape,
    ...KeysConfig.shape,
  })
  .superRefine((config, ctx) => {
    KeysConfig.check(config.DEPLOY_ENVIRONMENT, config, ctx);
  });

export type WebhooksConfig = z.output<typeof webhooksConfigSchema>;
