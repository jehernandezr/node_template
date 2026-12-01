import { DatabaseAuth } from '../model/database-auth.enum.js';
import { databaseConfigSchema } from './database.config.js';

/**
 * The `DB_*` variables of `databaseConfigSchema` a deployment sets for each `DB_AUTH`; `DEPLOY_ENVIRONMENT` belongs to
 * every service, not to the database. The contract export writes them to
 * `backend/infra/terraform/database-config.json`, and the `service-base` stack test requires its `DB_*` keys to be
 * exactly the IAM ones, so Terraform and the schema cannot drift apart.
 */
export class DatabaseConfigKeys {
  private static readonly PREFIX = 'DB_';
  private static readonly UNUSED: Readonly<
    Record<DatabaseAuth, readonly string[]>
  > = {
    [DatabaseAuth.Password]: [],
    [DatabaseAuth.Iam]: ['DB_PASSWORD'],
  };

  /**
   * The schema keys a deployment with that authentication sets, sorted.
   * @param auth Value of `DB_AUTH`.
   * @returns The variable names.
   */
  static of(auth: DatabaseAuth): string[] {
    return Object.keys(databaseConfigSchema.shape)
      .filter((key) => key.startsWith(DatabaseConfigKeys.PREFIX))
      .filter((key) => !DatabaseConfigKeys.UNUSED[auth].includes(key))
      .sort();
  }
}
