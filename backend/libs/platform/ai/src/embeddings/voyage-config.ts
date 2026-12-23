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
