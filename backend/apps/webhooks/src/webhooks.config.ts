import { z } from 'zod';
import { secret, serviceConfigSchema } from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';

/** webhooks configuration. The libraries read their own (database, Valkey, auth) by their section. */
export const webhooksConfigSchema = serviceConfigSchema.extend({
  ...internalHttpConfigSchema.shape,
  /** Key that seals the signing secrets of the endpoints in the database. */
  WEBHOOKS_DATA_KEY: secret({ minLength: 32 }),
});

export type WebhooksConfig = z.output<typeof webhooksConfigSchema>;
