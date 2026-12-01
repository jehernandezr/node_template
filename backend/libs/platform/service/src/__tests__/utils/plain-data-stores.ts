import { valkeyConfigSchema } from '@platform/adapters-valkey';
import type { ConfigEnv } from '@platform/config';
import { databaseConfigSchema } from '@platform/persistence';

/**
 * Which TLS variables of the data stores the database and Valkey sections refuse to turn off for a service
 * environment, so a service config test proves that a deployed service cannot reach PostgreSQL or Valkey in plain
 * text.
 */
export class PlainDataStores {
  static readonly VARIABLES = ['DB_SSL', 'VALKEY_TLS'] as const;

  /** The database variables `service-base` adds to a service environment, so the schema reaches its TLS check. */
  private static readonly DATABASE: ConfigEnv = {
    DB_AUTH: 'iam',
    DB_USER: 'service_app',
    DB_CATALOG_NAME: 'service_catalog',
  };

  /**
   * Parses the environment, completed with the database variables `service-base` adds, with both TLS variables off,
   * and lists those the sections refuse.
   * @param env Environment of a service, with its `DEPLOY_ENVIRONMENT`.
   * @returns `DB_SSL` and `VALKEY_TLS` when they are refused, in that order; none in `local`.
   */
  static refused(env: ConfigEnv): string[] {
    const plain = {
      ...PlainDataStores.DATABASE,
      ...env,
      DB_SSL: 'false',
      VALKEY_TLS: 'false',
    };
    const paths = [
      ...(databaseConfigSchema.safeParse(plain).error?.issues ?? []),
      ...(valkeyConfigSchema.safeParse(plain).error?.issues ?? []),
    ].map((issue) => issue.path.join('.'));
    return PlainDataStores.VARIABLES.filter((name) => paths.includes(name));
  }
}
