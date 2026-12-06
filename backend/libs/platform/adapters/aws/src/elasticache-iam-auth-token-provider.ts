import type { Clock } from '@platform/kernel';
import { SignatureV4 } from '@smithy/signature-v4';
import type { AwsCredentials } from './aws-credentials.ts';
import type { AwsCredentialsProvider } from './aws-credentials-provider.ts';
import { NodeSha256 } from './sigv4/node-sha256.ts';

/**
 * Identity that signs the token. `ValkeyModule` builds it from its own
 * variables (`VALKEY_USER`, `VALKEY_CACHE_NAME`, `VALKEY_AUTH`) and passes it on
 * each call, so that data is not declared twice.
 */
export interface ElastiCacheIamAuthRequest {
  /** ElastiCache user. With IAM authentication its id and its name match. */
  readonly userId: string;
  /**
   * Name of the serverless cache or the replication group. It is the host of the
   * signed request, not the connection endpoint.
   */
  readonly cacheName: string;
  /** The cache is serverless: the token declares it with `ResourceType`. */
  readonly serverless: boolean;
}

/**
 * Provider of the IAM token an ElastiCache user authenticates with
 * (`AUTH <user> <token>`). The token is a `connect` request presigned with
 * SigV4 by `@smithy/signature-v4` and is valid for 15 minutes: the Valkey client requests a new one on each
 * connection and reconnection, so it never presents an expired one. It satisfies the
 * `ValkeyAuthTokenProvider` port by shape, without `aws` depending on `valkey`.
 */
export class ElastiCacheIamAuthTokenProvider {
  /** Lifetime of the ElastiCache IAM token: 15 minutes. */
  static readonly TOKEN_TTL_SECONDS = 900;

  private static readonly SERVICE = 'elasticache';
  private static readonly METHOD = 'GET';
  private static readonly PROTOCOL = 'http:';
  private static readonly PATH = '/';
  private static readonly HOST_HEADER = 'host';
  private static readonly SIGNATURE_PARAMETER = 'X-Amz-Signature';
  private static readonly SERVERLESS_RESOURCE_TYPE = 'ServerlessCache';

  /** @param region Region of the cache, the one in `AWS_REGION`. */
  constructor(
    private readonly region: string,
    private readonly credentials: AwsCredentialsProvider,
    private readonly clock: Clock,
  ) {}

  /**
   * Current token for that identity, signed with the credentials of this instant.
   * @param request User, cache and region.
   * @returns The token.
   */
  async token(request: ElastiCacheIamAuthRequest): Promise<string> {
    return this.sign(
      request,
      await this.credentials.resolve(),
      this.clock.now(),
    );
  }

  /**
   * Signs the token for a given instant. It is the SigV4 presignature of
   * `GET http://<cacheName>/?Action=connect&User=<userId>` without the scheme, with the query in canonical order and
   * the signature last.
   * @param request User, cache and region.
   * @param credentials AWS credentials.
   * @param now Instant of the signature.
   * @returns The token.
   */
  async sign(
    request: ElastiCacheIamAuthRequest,
    credentials: AwsCredentials,
    now: Date,
  ): Promise<string> {
    const signer = new SignatureV4({
      service: ElastiCacheIamAuthTokenProvider.SERVICE,
      region: this.region,
      sha256: NodeSha256,
      credentials,
    });
    const presigned = await signer.presign(
      {
        method: ElastiCacheIamAuthTokenProvider.METHOD,
        protocol: ElastiCacheIamAuthTokenProvider.PROTOCOL,
        hostname: request.cacheName,
        path: ElastiCacheIamAuthTokenProvider.PATH,
        query: {
          Action: 'connect',
          User: request.userId,
          ...(request.serverless
            ? {
                ResourceType:
                  ElastiCacheIamAuthTokenProvider.SERVERLESS_RESOURCE_TYPE,
              }
            : {}),
        },
        headers: {
          [ElastiCacheIamAuthTokenProvider.HOST_HEADER]: request.cacheName,
        },
      },
      {
        signingDate: now,
        expiresIn: ElastiCacheIamAuthTokenProvider.TOKEN_TTL_SECONDS,
      },
    );
    return `${request.cacheName}/?${this.queryOf(presigned.query ?? {})}`;
  }

  private queryOf(
    query: Readonly<Record<string, string | string[] | null>>,
  ): string {
    const signature =
      query[ElastiCacheIamAuthTokenProvider.SIGNATURE_PARAMETER];
    const signed = Object.entries(query)
      .filter(
        (entry): entry is [string, string] =>
          entry[0] !== ElastiCacheIamAuthTokenProvider.SIGNATURE_PARAMETER &&
          typeof entry[1] === 'string',
      )
      .map(([key, value]) => [this.encode(key), this.encode(value)])
      .sort(([a = ''], [b = '']) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, value]) => `${key}=${value}`);
    return [
      ...signed,
      `${ElastiCacheIamAuthTokenProvider.SIGNATURE_PARAMETER}=${String(signature)}`,
    ].join('&');
  }

  private encode(value: string): string {
    return encodeURIComponent(value).replace(
      /[!'()*]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
    );
  }
}
