import type { Clock } from '@platform/kernel';
import {
  DatabaseTokenProvider,
  type DatabaseTokenRequest,
} from '@platform/persistence';
import type { AwsCredentialsProvider } from '../aws-credentials-provider.ts';
import { ConnectTokenSigner } from '../sigv4/connect-token-signer.ts';

/**
 * RDS signer: the password of each connection is an IAM authentication token for RDS Proxy or a replica.
 * The token is `GET https://<host>:<port>/?Action=connect&DBUser=<user>` presigned for the `rds-db` service by
 * `ConnectTokenSigner`. The pool asks on every new connection, so an expired token is never presented; temporary
 * credentials of the task or function role are resolved on every signature.
 */
export class RdsIamDatabaseTokenProvider extends DatabaseTokenProvider {
  /** Lifetime of an RDS IAM token: 15 minutes. */
  static readonly TOKEN_TTL_SECONDS = ConnectTokenSigner.TOKEN_TTL_SECONDS;

  private static readonly SERVICE = 'rds-db';
  private static readonly ACTION = 'connect';

  private readonly signer: ConnectTokenSigner;

  /** @param region Region of the database, the one in `AWS_REGION`. */
  constructor(
    region: string,
    private readonly credentials: AwsCredentialsProvider,
    private readonly clock: Clock,
  ) {
    super();
    this.signer = new ConnectTokenSigner(
      RdsIamDatabaseTokenProvider.SERVICE,
      region,
    );
  }

  /**
   * Signs a token for the host, port and user of one connection.
   * @param request Host, port and database user.
   * @returns The token, `<host>:<port>/?Action=connect&DBUser=<user>&X-Amz-...`.
   */
  override async token(request: DatabaseTokenRequest): Promise<string> {
    return this.signer.sign(
      {
        protocol: 'https:',
        hostname: request.host,
        port: request.port,
        query: {
          Action: RdsIamDatabaseTokenProvider.ACTION,
          DBUser: request.user,
        },
      },
      await this.credentials.resolve(),
      this.clock.now(),
    );
  }
}
