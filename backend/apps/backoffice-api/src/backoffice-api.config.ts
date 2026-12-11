import { z } from 'zod';
import { serviceConfigSchema } from '@platform/config';
import { internalHttpConfigSchema } from '@platform/service';

/** backoffice-api configuration. The libraries read their own (database, Valkey, auth) by their section. */
export const backofficeApiConfigSchema = serviceConfigSchema.extend({
  ...internalHttpConfigSchema.shape,
});

export type BackofficeApiConfig = z.output<typeof backofficeApiConfigSchema>;
