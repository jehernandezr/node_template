import type { RepositoryKit } from '@platform/persistence';
import type { SearchLanguage } from '../search-language.enum.ts';
import type { SearchQuery } from '../search-query.ts';
import { PostgresSearchIndex, type Ranking } from './postgres-search-index.ts';

/**
 * Full-text search with `websearch_to_tsquery`: accepts quoted phrases, `or` and `-word`.
 * Only returns documents that contain the terms, ordered by `ts_rank_cd`.
 */
export class PostgresTextSearch extends PostgresSearchIndex {
  constructor(kit: RepositoryKit, language: SearchLanguage) {
    super(kit, language);
  }

  protected override async embeddingOf(): Promise<null> {
    return null;
  }

  protected override async ranking(query: SearchQuery): Promise<Ranking> {
    return async (documents) => {
      const rows = await documents()
        .select('d.document_id', 'id')
        .addSelect(
          `ts_rank_cd(d.search_vector, ${PostgresSearchIndex.TEXT_QUERY})`,
          'score',
        )
        .andWhere(`d.search_vector @@ ${PostgresSearchIndex.TEXT_QUERY}`, {
          language: this.language,
          text: query.text,
        })
        .orderBy('score', 'DESC')
        .addOrderBy('d.document_id')
        .limit(query.limit)
        .offset(query.offset)
        .getRawMany<{ id: string; score: string | number }>();
      return rows.map((row) => ({ id: row.id, score: Number(row.score) }));
    };
  }
}
