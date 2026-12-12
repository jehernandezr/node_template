import { z } from 'zod';
import { serviceConfigSchema } from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';

/** sagas configuration. The libraries read their own (database, Valkey, auth) by their section. */
export const sagasConfigSchema = serviceConfigSchema.extend({
  ...internalHttpConfigSchema.shape,
});

export type SagasConfig = z.output<typeof sagasConfigSchema>;
