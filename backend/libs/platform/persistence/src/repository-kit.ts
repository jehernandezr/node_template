import type { EntityManagerProvider } from './entity-manager-provider.ts';
import type { OptimisticWriter } from './optimistic-writer.ts';
import type { PersistenceContextProvider } from './context/persistence-context-provider.ts';
import type { PersistenceFeature } from './persistence-feature.ts';

/**
 * What a module repository needs besides its mapper. `PersistenceModule.forFeature`
 * builds it with the module's sharding declaration; the repository only injects this class.
 */
export class RepositoryKit {
  constructor(
    readonly feature: PersistenceFeature,
    readonly provider: EntityManagerProvider,
    readonly writer: OptimisticWriter,
    readonly context: PersistenceContextProvider,
  ) {}
}
