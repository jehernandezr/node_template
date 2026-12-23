import { SearchSchema } from '@platform/search';
import { VoyageEmbeddingProvider } from '../embeddings/voyage-embedding-provider.ts';
import { AiErrorCode } from '../errors/ai-error-code.enum.ts';
import { JsonApiStub } from './utils/index.ts';

const ROUTE = 'POST /v1/embeddings';
const DIMENSIONS = SearchSchema.EMBEDDING_DIMENSIONS;
const config = {
  baseUrl: 'https://voyage.test',
  apiKey: 'unused',
  model: 'voyage-4',
  dimensions: DIMENSIONS,
  timeoutMs: 1000,
};
const vector = Array.from({ length: DIMENSIONS }, (_, index) => index / 1000);

describe('VoyageEmbeddingProvider', () => {
  it('asks for vectors of the search table size and returns the one embedding', async () => {
    const stub = new JsonApiStub().on(ROUTE, {
      status: 200,
      body: {
        object: 'list',
        data: [{ object: 'embedding', embedding: vector, index: 0 }],
        model: 'voyage-4',
        usage: { total_tokens: 4 },
      },
    });
    const provider = new VoyageEmbeddingProvider(config, stub.fetch);

    await expect(provider.embed('overdue supplier invoices')).resolves.toEqual(
      vector,
    );

    expect(provider.dimensions).toBe(DIMENSIONS);
    expect(stub.lastBody()).toEqual({
      input: ['overdue supplier invoices'],
      model: 'voyage-4',
      output_dimension: DIMENSIONS,
    });
    expect(stub.requests[0]?.headers.authorization).toBe('Bearer unused');
  });

  it('refuses a vector of another size', async () => {
    const stub = new JsonApiStub().on(ROUTE, {
      status: 200,
      body: { data: [{ embedding: [0.1, 0.2], index: 0 }] },
    });

    await expect(
      new VoyageEmbeddingProvider(config, stub.fetch).embed('text'),
    ).rejects.toMatchObject({ code: AiErrorCode.RequestRejected });
  });

  it('marks a server failure retryable and a bad key permanent', async () => {
    const down = new JsonApiStub().on(ROUTE, { status: 503, body: {} });
    const unauthorized = new JsonApiStub().on(ROUTE, { status: 401, body: {} });

    await expect(
      new VoyageEmbeddingProvider(config, down.fetch).embed('text'),
    ).rejects.toMatchObject({
      code: AiErrorCode.ProviderUnavailable,
      retryable: true,
    });
    await expect(
      new VoyageEmbeddingProvider(config, unauthorized.fetch).embed('text'),
    ).rejects.toMatchObject({ code: AiErrorCode.RequestRejected });
  });
});
