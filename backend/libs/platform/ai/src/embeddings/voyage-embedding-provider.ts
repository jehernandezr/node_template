import { EmbeddingProvider } from '@platform/search';
import { AiError } from '../errors/ai-error.ts';

/**
 * Where the Voyage AI embeddings API is and how to call it. `apiKey` is a secret; `dimensions` must match the vector
 * column of the search table (256, 512, 1024 or 2048 on the `voyage-4` and `voyage-3.5` families).
 */
export interface VoyageConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly dimensions: number;
  readonly timeoutMs: number;
}

const TRANSIENT_STATUSES = new Set([408, 429]);

interface VoyageAnswer {
  readonly data?: ReadonlyArray<{
    readonly embedding: readonly number[];
    readonly index: number;
  }>;
}

/**
 * `EmbeddingProvider` over the Voyage AI embeddings API (`POST /v1/embeddings`). It asks for vectors of the configured
 * size, so they fit the search table without a cut, and refuses an answer of another size.
 */
export class VoyageEmbeddingProvider extends EmbeddingProvider {
  readonly dimensions: number;

  constructor(
    private readonly config: VoyageConfig,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    super();
    this.dimensions = config.dimensions;
  }

  override async embed(text: string): Promise<readonly number[]> {
    const response = await this.fetcher(
      `${this.config.baseUrl}/v1/embeddings`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.config.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          input: [text],
          model: this.config.model,
          output_dimension: this.config.dimensions,
        }),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      },
    ).catch((error: unknown) => {
      throw AiError.providerUnavailable(
        error instanceof Error ? error.message : String(error),
      );
    });
    if (!response.ok) {
      const reason = `voyage ${response.status}`;
      throw response.status >= 500 || TRANSIENT_STATUSES.has(response.status)
        ? AiError.providerUnavailable(reason)
        : AiError.requestRejected(reason);
    }
    const answer = (await response.json()) as VoyageAnswer;
    const vector = answer.data?.find((item) => item.index === 0)?.embedding;
    if (vector?.length !== this.dimensions) {
      throw AiError.requestRejected(
        `voyage returned ${vector?.length ?? 0} dimensions instead of ${this.dimensions}`,
      );
    }
    return vector;
  }
}
