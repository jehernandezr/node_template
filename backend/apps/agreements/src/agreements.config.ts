import { z } from 'zod';
import { serviceConfigSchema } from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';

/** agreements configuration. The libraries read their own (database, Valkey, auth) by their section. */
export const agreementsConfigSchema = serviceConfigSchema.extend({
  ...internalHttpConfigSchema.shape,
});

export type AgreementsConfig = z.output<typeof agreementsConfigSchema>;
