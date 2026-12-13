import {
  TenantIsolatedRepository,
  type RepositoryKit,
} from '@platform/persistence';
import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import { SearchIndex } from '../search-index.ts';
import type { SearchDocument } from '../search-document.ts';
import type { SearchHit } from '../search-hit.ts';
import type { SearchLanguage } from '../search-language.enum.ts';
import type { SearchQuery } from '../search-query.ts';
import { SearchSchema } from '../search-schema.ts';

/**
 * Ranks the documents of a search: `documents` starts a query over `search_documents` under the alias `d`, already
 * limited to the tenant and the collection.
 */
export type Ranking = (
  documents: () => SelectQueryBuilder<object>,
) => Promise<SearchHit[]>;

/** What both modes share over `search_documents`: insert, replace and delete in the tenant's shard. */
export abstract class PostgresSearchIndex extends SearchIndex {
  /** The text query of a search, over the `:language` and `:text` parameters. */
  protected static readonly TEXT_QUERY =
    'websearch_to_tsquery(CAST(:language AS regconfig), :text)';

  private readonly repository: SearchRowRepository;

  protected constructor(
    kit: RepositoryKit,
    protected readonly language: SearchLanguage,
  ) {
    super();
    this.repository = new SearchRowRepository(kit);
  }

  override async index(document: SearchDocument): Promise<void> {
    const embedding = await this.embeddingOf(document.text);
    await this.repository.upsert(document, embedding);
  }

  override remove(collection: string, id: string): Promise<void> {
    return this.repository.delete(collection, id);
  }

  override async search(query: SearchQuery): Promise<readonly SearchHit[]> {
    return this.repository.rank(query.collection, await this.ranking(query));
  }

  /** Vector of the text in pgvector format, or `null` if the mode does not use it. */
  protected abstract embeddingOf(text: string): Promise<string | null>;

  /** How the mode ranks the requested page, prepared before the read opens. */
  protected abstract ranking(query: SearchQuery): Promise<Ranking>;
}

/** Access to the `search_documents` rows with the scope's tenant set in the session. */
class SearchRowRepository extends TenantIsolatedRepository {
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async upsert(
    document: SearchDocument,
    embedding: string | null,
  ): Promise<void> {
    await this.write((manager) =>
      manager
        .createQueryBuilder()
        .insert()
        .into(SearchSchema.TABLE, [
          'tenant_id',
          'collection',
          'document_id',
          'content',
          'embedding',
          'updated_at',
        ])
        .values({
          tenant_id: this.tenantId(),
          collection: document.collection,
          document_id: document.id,
          content: document.text,
          embedding,
          updated_at: () => 'now()',
        })
        .orUpdate(
          ['content', 'embedding', 'updated_at'],
          ['tenant_id', 'collection', 'document_id'],
        )
        .execute(),
    );
  }

  async delete(collection: string, id: string): Promise<void> {
    await this.write((manager) =>
      manager
        .createQueryBuilder()
        .delete()
        .from(SearchSchema.TABLE)
        .where(
          'tenant_id = :tenantId AND collection = :collection AND document_id = :id',
          { tenantId: this.tenantId(), collection, id },
        )
        .execute(),
    );
  }

  rank(collection: string, ranking: Ranking): Promise<SearchHit[]> {
    return this.read((manager) =>
      ranking(() => this.documents(manager, collection)),
    );
  }

  private documents(
    manager: EntityManager,
    collection: string,
  ): SelectQueryBuilder<object> {
    return manager
      .createQueryBuilder()
      .from(SearchSchema.TABLE, 'd')
      .where('d.tenant_id = :tenantId', { tenantId: this.tenantId() })
      .andWhere('d.collection = :collection', { collection });
  }
}
