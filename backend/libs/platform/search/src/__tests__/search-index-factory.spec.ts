import {
  PersistenceErrorCode,
  type RepositoryKit,
} from '@platform/persistence';
import { EmbeddingProvider } from '../embedding-provider.ts';
import { PostgresHybridSearch } from '../postgres/postgres-hybrid-search.ts';
import { PostgresTextSearch } from '../postgres/postgres-text-search.ts';
import { SearchIndexFactory } from '../search-index-factory.ts';
import { SearchLanguage } from '../search-language.enum.ts';
import { SearchMode } from '../search-mode.enum.ts';
import { HashingEmbeddingProvider } from './utils/index.ts';

/** An embedding provider whose vectors are shorter than the stored ones. */
class ShortEmbeddingProvider extends EmbeddingProvider {
  readonly dimensions: number = 3;

  override async embed(): Promise<readonly number[]> {
    return [0, 0, 0];
  }
}

const kit = {} as RepositoryKit;

describe('SearchIndexFactory', () => {
  it('builds the text index in text mode, even with an embedding provider', () => {
    const factory = new SearchIndexFactory(
      { SEARCH_MODE: SearchMode.Text, SEARCH_LANGUAGE: SearchLanguage.Spanish },
      new HashingEmbeddingProvider(),
    );

    expect(factory.create(kit)).toBeInstanceOf(PostgresTextSearch);
  });

  it('builds the hybrid index in hybrid mode', () => {
    const factory = new SearchIndexFactory(
      {
        SEARCH_MODE: SearchMode.Hybrid,
        SEARCH_LANGUAGE: SearchLanguage.Spanish,
      },
      new HashingEmbeddingProvider(),
    );

    expect(factory.create(kit)).toBeInstanceOf(PostgresHybridSearch);
  });

  it('refuses hybrid mode without an embedding provider', () => {
    expect(
      () =>
        new SearchIndexFactory({
          SEARCH_MODE: SearchMode.Hybrid,
          SEARCH_LANGUAGE: SearchLanguage.Spanish,
        }),
    ).toThrow(/EmbeddingProvider/);
  });

  it('refuses, with a coded configuration error, a provider whose dimensions differ from the stored ones', () => {
    const factory = new SearchIndexFactory(
      {
        SEARCH_MODE: SearchMode.Hybrid,
        SEARCH_LANGUAGE: SearchLanguage.Spanish,
      },
      new ShortEmbeddingProvider(),
    );

    expect(() => factory.create(kit)).toThrow(
      expect.objectContaining({ code: PersistenceErrorCode.InvalidConfig }),
    );
  });
});
