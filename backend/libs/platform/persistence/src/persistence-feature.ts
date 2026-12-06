import type { EntityClass } from './metadata/entity-metadata.js';

/** Data to build a {@link PersistenceFeature}. */
export interface PersistenceFeatureInit {
  readonly entities?: readonly EntityClass[];
}

/**
 * The entities a module registers on the shards. `PersistenceModule.forFeature` creates it and injects it into the
 * module's repositories; the repository base decides the shard key.
 */
export class PersistenceFeature {
  readonly entities: readonly EntityClass[];

  constructor(init: PersistenceFeatureInit) {
    this.entities = init.entities ?? [];
  }
}
