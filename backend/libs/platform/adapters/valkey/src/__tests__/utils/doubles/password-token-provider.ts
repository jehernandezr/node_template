import { ValkeyAuthTokenProvider } from '../../../valkey-auth-token-provider.ts';

/** Hands out the password of a test user as its token, so a test server authenticates the IAM path of the client. */
export class PasswordTokenProvider extends ValkeyAuthTokenProvider {
  /**
   * @param password The password the user has on the server.
   */
  constructor(private readonly password: string) {
    super();
  }

  override async token(): Promise<string> {
    return this.password;
  }
}
