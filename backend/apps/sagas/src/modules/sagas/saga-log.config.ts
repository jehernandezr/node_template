import { ConfigSection, secret } from '@platform/config';
import { databaseConfigSchema } from '@platform/persistence/config';
import { z } from 'zod';

/**
 * How a service that runs sagas reaches the saga log of the `sagas` service: its database user, password, catalog
 * and instances. Authentication, TLS, pool size and timeouts are the service's own `DB_*` settings. Terraform fills
 * it from the `sagas` service's roles and databases.
 */
export const sagaLogConfigSchema = z.object({
  /** User that writes the saga log: the `sagas` app role. */
  SAGA_LOG_DB_USER: z.string().trim().min(1),
  /** User of the read replicas of the saga log. Without it the replicas use `SAGA_LOG_DB_USER`. */
  SAGA_LOG_DB_READER_USER: z.string().trim().min(1).optional(),
  /** Required with `DB_AUTH=password`, unused with `iam`. */
  SAGA_LOG_DB_PASSWORD: secret().optional(),
  /** Catalog database of the saga log, `sagas_catalog`. */
  SAGA_LOG_DB_CATALOG_NAME: z.string().trim().min(1),
  /** Physical instance of that catalog, a key of `SAGA_LOG_DB_INSTANCES`. */
  SAGA_LOG_DB_CATALOG_INSTANCE: z.string().trim().min(1).default('catalog'),
  /** Instances of the saga log as `DB_INSTANCES` describes them. Without it, the service's own `DB_INSTANCES`. */
  SAGA_LOG_DB_INSTANCES: databaseConfigSchema.shape.DB_INSTANCES.optional(),
});

export type SagaLogSettings = z.output<typeof sagaLogConfigSchema>;

export const SagaLogConfig = new ConfigSection<SagaLogSettings>(
  'saga-log',
  sagaLogConfigSchema,
);
