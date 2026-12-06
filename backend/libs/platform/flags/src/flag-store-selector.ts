import { ConfigFlagStore } from './config-flag-store.ts';
import type { FlagStore } from './flag-store.ts';
import { FlagStoreKind } from './flag-store-kind.enum.ts';
import type { FlagsSettings } from './flags.config.ts';
import { InMemoryFlagStore } from './in-memory-flag-store.ts';

/** Builds the `FlagStore` requested by `FLAGS_STORE`, seeded with the rules from `FEATURE_FLAGS`. */
export class FlagStoreSelector {
  /**
   * Picks the flag store of the configured kind.
   * @param settings Flags configuration.
   * @returns The store to inject.
   */
  select(settings: FlagsSettings): FlagStore {
    switch (settings.FLAGS_STORE) {
      case FlagStoreKind.Config:
        return new ConfigFlagStore(settings.FEATURE_FLAGS);
      case FlagStoreKind.Memory:
        return new InMemoryFlagStore(settings.FEATURE_FLAGS);
    }
  }
}
