import type { Clock } from '@platform/kernel';
import type { AwsCredentials } from './aws-credentials.ts';
import type { AwsCredentialsProvider } from './aws-credentials-provider.ts';
import { ConnectTokenSigner } from './sigv4/connect-token-signer.ts';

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
 * (`AUTH <user> <token>`). The token is a `connect` request presigned by
 * `ConnectTokenSigner` and is valid for 15 minutes: the Valkey client requests a new one on each
 * connection and reconnection, so it never presents an expired one. It satisfies the
 * `ValkeyAuthTokenProvider` port by shape, without `aws` depending on `valkey`.
 */
export class ElastiCacheIamAuthTokenProvider {
  /** Lifetime of the ElastiCache IAM token: 15 minutes. */
  static readonly TOKEN_TTL_SECONDS = ConnectTokenSigner.TOKEN_TTL_SECONDS;

  private static readonly SERVICE = 'elasticache';
  private static readonly ACTION = 'connect';
  private static readonly SERVERLESS_RESOURCE_TYPE = 'ServerlessCache';

  private readonly signer: ConnectTokenSigner;

  /** @param region Region of the cache, the one in `AWS_REGION`. */
  constructor(
    region: string,
    private readonly credentials: AwsCredentialsProvider,
    private readonly clock: Clock,
  ) {
    this.signer = new ConnectTokenSigner(
      ElastiCacheIamAuthTokenProvider.SERVICE,
      region,
    );
  }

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
   * Signs the token for a given instant: the presignature of
   * `GET http://<cacheName>/?Action=connect&User=<userId>` without the scheme.
   * @param request User, cache and region.
   * @param credentials AWS credentials.
   * @param now Instant of the signature.
   * @returns The token.
   */
  sign(
    request: ElastiCacheIamAuthRequest,
    credentials: AwsCredentials,
    now: Date,
  ): Promise<string> {
    return this.signer.sign(
      {
        protocol: 'http:',
        hostname: request.cacheName,
        query: {
          Action: ElastiCacheIamAuthTokenProvider.ACTION,
          User: request.userId,
          ...(request.serverless
            ? {
                ResourceType:
                  ElastiCacheIamAuthTokenProvider.SERVERLESS_RESOURCE_TYPE,
              }
            : {}),
        },
      },
      credentials,
      now,
    );
  }
}
