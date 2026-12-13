import type { ValkeyConnectionOptions } from '../../../valkey-connection-options.ts';
import { ValkeyConnectionResolver } from '../../../valkey-connection-resolver.ts';
import type { ValkeyConnectionSettings } from '../../../valkey-connection-settings.ts';

/**
 * Resolves the configuration as the service does and then turns TLS off, so an IAM mode, which the configuration only
 * accepts with TLS, reaches a test server that serves plain text.
 */
export class PlainTextConnectionResolver extends ValkeyConnectionResolver {
  override resolve(
    ...args: Parameters<ValkeyConnectionResolver['resolve']>
  ): ValkeyConnectionSettings {
    const resolved = super.resolve(...args);
    return {
      ...resolved,
      connection: {
        ...resolved.connection,
        tls: false,
      } as ValkeyConnectionOptions,
    };
  }
}
