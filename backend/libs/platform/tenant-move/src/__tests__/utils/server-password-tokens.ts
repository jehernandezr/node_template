import { Secret } from '@platform/config';
import {
  DatabaseTokenProvider,
  PasswordDatabaseTokenProvider,
} from '@platform/persistence';
import type { TestDatabaseServer } from '@platform/persistence/test-utils';

/**
 * `PasswordDatabaseTokenProvider` with the superuser password of the test server, read when a connection asks for it,
 * so a suite can build it before the server starts.
 */
export class ServerPasswordTokens extends DatabaseTokenProvider {
  constructor(private readonly databases: TestDatabaseServer) {
    super();
  }

  /**
   * Returns the superuser password of the server, as `DB_AUTH=password` returns `DB_PASSWORD`.
   * @returns The password.
   */
  override token(): Promise<string> {
    return new PasswordDatabaseTokenProvider(
      new Secret(this.databases.connection().password),
    ).token();
  }
}
