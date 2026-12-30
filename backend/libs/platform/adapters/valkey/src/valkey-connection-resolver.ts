import { ConfigValidationError, type ConfigIssue } from '@platform/config';
import type { ValkeyAuthTokenProvider } from './valkey-auth-token-provider.ts';
import { ValkeyAuthMode } from './valkey-auth-mode.enum.ts';
import type { ValkeyConnectionOptions } from './valkey-connection-options.ts';
import type { ValkeyRuntimeOptions } from './valkey-runtime-options.ts';
import type { ValkeyTokenAuth } from './valkey-token-auth.ts';
import type { ValkeySettings } from './valkey.config.ts';

/** Connection data resolved from the configuration. */
export interface ValkeyConnectionSettings {
  readonly connection: ValkeyConnectionOptions;
  /** Present with an IAM mode: each connection authenticates with a new token. */
  readonly auth?: ValkeyTokenAuth;
  /** Whether to open a cluster client, seeded with the host of `connection`. */
  readonly cluster: boolean;
}

/** Converts the configuration into connection data and checks what a flat schema cannot. */
export class ValkeyConnectionResolver {
  /**
   * Resolves the connection settings from the configuration: URL locally, host, TLS, IAM and the cluster mode in AWS.
   * @param settings Valkey configuration.
   * @param runtime Runtime overrides.
   * @param authToken Provider of IAM tokens.
   * @returns The connection settings.
   * @throws ConfigValidationError listing each inconsistent variable: `VALKEY_URL` and `VALKEY_HOST`
   *   both or neither, a cluster without `VALKEY_HOST`, or an IAM mode without host, user, cache name, TLS or token
   *   provider.
   */
  resolve(
    settings: ValkeySettings,
    runtime: ValkeyRuntimeOptions = {},
    authToken?: ValkeyAuthTokenProvider,
  ): ValkeyConnectionSettings {
    const issues: ConfigIssue[] = [];
    const url = settings.VALKEY_URL;
    const host = settings.VALKEY_HOST;
    const endpoint =
      url !== undefined
        ? { url }
        : host !== undefined
          ? { host, port: settings.VALKEY_PORT, tls: settings.VALKEY_TLS }
          : undefined;
    if ((url === undefined) === (host === undefined)) {
      issues.push(
        this.issue(
          'VALKEY_URL',
          'define exactly one of VALKEY_URL and VALKEY_HOST',
        ),
      );
    }
    if (settings.VALKEY_CLUSTER && host === undefined) {
      issues.push(
        this.issue(
          'VALKEY_CLUSTER',
          'a cluster client is seeded with VALKEY_HOST, not VALKEY_URL',
        ),
      );
    }
    const iam = settings.VALKEY_AUTH !== ValkeyAuthMode.None;
    const auth = iam ? this.iamAuth(settings, authToken, issues) : null;
    if (issues.length > 0 || endpoint === undefined) {
      throw new ConfigValidationError(issues);
    }
    const connection: ValkeyConnectionOptions = {
      ...endpoint,
      username: settings.VALKEY_USER,
      connectionName: runtime.connectionName,
      connectTimeoutMs: runtime.connectTimeoutMs,
      commandTimeoutMs: runtime.commandTimeoutMs,
    };
    return {
      connection,
      ...(auth !== null && { auth }),
      cluster: settings.VALKEY_CLUSTER,
    };
  }

  /** The token identity comes from the same variables as the connection. */
  private iamAuth(
    settings: ValkeySettings,
    authToken: ValkeyAuthTokenProvider | undefined,
    issues: ConfigIssue[],
  ): ValkeyTokenAuth | null {
    if (settings.VALKEY_HOST === undefined) {
      issues.push(
        this.issue('VALKEY_HOST', 'IAM authentication needs VALKEY_HOST'),
      );
    }
    if (settings.VALKEY_USER === undefined) {
      issues.push(
        this.issue('VALKEY_USER', 'IAM authentication needs the user id'),
      );
    }
    if (settings.VALKEY_CACHE_NAME === undefined) {
      issues.push(
        this.issue(
          'VALKEY_CACHE_NAME',
          'IAM authentication needs the cache name',
        ),
      );
    }
    if (!settings.VALKEY_TLS) {
      issues.push(
        this.issue('VALKEY_TLS', 'IAM authentication only works with TLS'),
      );
    }
    if (authToken === undefined) {
      issues.push(
        this.issue('VALKEY_AUTH', 'IAM authentication needs a token provider'),
      );
    }
    const userId = settings.VALKEY_USER;
    const cacheName = settings.VALKEY_CACHE_NAME;
    if (
      authToken === undefined ||
      userId === undefined ||
      cacheName === undefined
    ) {
      return null;
    }
    return {
      provider: authToken,
      request: {
        userId,
        cacheName,
        serverless: settings.VALKEY_AUTH === ValkeyAuthMode.IamServerless,
      },
    };
  }

  private issue(path: string, message: string): ConfigIssue {
    return { path, code: 'custom', message };
  }
}
