import { PersistenceError, type RepositoryKit } from '@platform/persistence';
import type { EmbeddingProvider } from '../embedding-provider.ts';
import type { SearchLanguage } from '../search-language.enum.ts';
import type { SearchQuery } from '../search-query.ts';
import { SearchSchema } from '../search-schema.ts';
import type { SearchHit } from '../search-hit.ts';
import { PostgresSearchIndex, type Ranking } from './postgres-search-index.ts';

/**
 * Full text and semantic neighbors (pgvector cosine distance) combined by reciprocal rank
 * fusion: each list contributes `1 / (k + rank)`. That way a document that appears in both rises, and one
 * without the exact words but close in meaning also appears.
 */
export class PostgresHybridSearch extends PostgresSearchIndex {
  /** Fusion constant: high values flatten the difference between the top ranks. */
  private static readonly FUSION_K = 60;
  /** Candidates that each list contributes before fusing, beyond the requested page. */
  private static readonly CANDIDATES_PER_LIST = 200;

  constructor(
    kit: RepositoryKit,
    language: SearchLanguage,
    private readonly embeddings: EmbeddingProvider,
  ) {
    super(kit, language);
    if (embeddings.dimensions !== SearchSchema.EMBEDDING_DIMENSIONS) {
      throw PersistenceError.invalidConfiguration(
        'EmbeddingProvider.dimensions',
        `${SearchSchema.EMBEDDING_DIMENSIONS}, the dimensions search_documents stores`,
      );
    }
  }

  protected override async embeddingOf(text: string): Promise<string> {
    return PostgresHybridSearch.vectorLiteral(
      await this.embeddings.embed(text),
    );
  }

  protected override async ranking(query: SearchQuery): Promise<Ranking> {
    const candidates = Math.max(
      PostgresHybridSearch.CANDIDATES_PER_LIST,
      query.offset + query.limit,
    );
    const embedding = await this.embeddingOf(query.text);
    return async (documents) => {
      const lexical = await documents()
        .select('d.document_id', 'id')
        .andWhere(`d.search_vector @@ ${PostgresSearchIndex.TEXT_QUERY}`, {
          language: this.language,
          text: query.text,
        })
        .orderBy(
          `ts_rank_cd(d.search_vector, ${PostgresSearchIndex.TEXT_QUERY})`,
          'DESC',
        )
        .addOrderBy('d.document_id')
        .limit(candidates)
        .getRawMany<{ id: string }>();
      const semantic = await documents()
        .select('d.document_id', 'id')
        .andWhere('d.embedding IS NOT NULL')
        .orderBy('d.embedding <=> CAST(:embedding AS vector)')
        .addOrderBy('d.document_id')
        .setParameter('embedding', embedding)
        .limit(candidates)
        .getRawMany<{ id: string }>();
      return PostgresHybridSearch.fuse([lexical, semantic]).slice(
        query.offset,
        query.offset + query.limit,
      );
    };
  }

  /** Reciprocal rank fusion of the lists, best first and by id on a tie. */
  private static fuse(
    lists: readonly (readonly { id: string }[])[],
  ): SearchHit[] {
    const scores = new Map<string, number>();
    for (const list of lists) {
      list.forEach((row, index) => {
        const contribution = 1 / (PostgresHybridSearch.FUSION_K + index + 1);
        scores.set(row.id, (scores.get(row.id) ?? 0) + contribution);
      });
    }
    return [...scores.entries()]
      .map(([id, score]) => ({ id, score }))
      .sort(
        (a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      );
  }

  private static vectorLiteral(vector: readonly number[]): string {
    return `[${vector.join(',')}]`;
  }
}
