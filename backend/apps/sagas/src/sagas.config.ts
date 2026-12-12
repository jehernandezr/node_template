import { z } from 'zod';
import { IdSchema } from '@contracts/platform';
import { serviceConfigSchema } from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';

/** sagas configuration. The libraries read their own (database, Valkey, auth) by their section. */
export const sagasConfigSchema = serviceConfigSchema.extend({
  ...internalHttpConfigSchema.shape,
  /** Tenant whose shard holds every saga of the region: the region's platform tenant, which never moves. */
  SAGAS_HOME_TENANT_ID: IdSchema,
});

export type SagasConfig = z.output<typeof sagasConfigSchema>;
