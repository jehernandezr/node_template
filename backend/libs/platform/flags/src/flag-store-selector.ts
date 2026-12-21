import { ConfigValidationError } from '@platform/config';
import { ConfigFlagStore } from './config-flag-store.ts';
import type { FlagStore } from './flag-store.ts';
import { FlagStoreKind } from './flag-store-kind.enum.ts';
import type { FlagsSettings } from './flags.config.ts';
import { InMemoryFlagStore } from './in-memory-flag-store.ts';

/** Builds the database store of a service, when the service has one. */
export type DatabaseFlagStoreFactory = () => FlagStore;

/** Builds the `FlagStore` requested by `FLAGS_STORE`, seeded with the rules from `FEATURE_FLAGS`. */
export class FlagStoreSelector {
  /**
   * Picks the flag store of the configured kind.
   * @param settings Flags configuration.
   * @param database Builds the database store; without it `FLAGS_STORE=database` is refused.
   * @returns The store to inject.
   * @throws ConfigValidationError when `FLAGS_STORE=database` and the service has no database store.
   */
  select(
    settings: FlagsSettings,
    database?: DatabaseFlagStoreFactory,
  ): FlagStore {
    switch (settings.FLAGS_STORE) {
      case FlagStoreKind.Config:
        return new ConfigFlagStore(settings.FEATURE_FLAGS);
      case FlagStoreKind.Memory:
        return new InMemoryFlagStore(settings.FEATURE_FLAGS);
      case FlagStoreKind.Database:
        if (database === undefined) {
          throw new ConfigValidationError([
            {
              path: 'FLAGS_STORE',
              code: 'custom',
              message: 'database needs the FlagRules of the service',
            },
          ]);
        }
        return database();
    }
  }
}
