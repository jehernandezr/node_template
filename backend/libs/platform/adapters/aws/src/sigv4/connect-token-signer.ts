import { SignatureV4 } from '@smithy/signature-v4';
import type { AwsCredentials } from '../aws-credentials.ts';
import { NodeSha256 } from './node-sha256.ts';

/** Where an IAM connect token points and what its query carries. */
export interface ConnectTokenTarget {
  /** Scheme of the signed request; the token leaves it out. */
  readonly protocol: 'http:' | 'https:';
  /** Host of the signed request and of the `host` header. */
  readonly hostname: string;
  /** Port, when the signed host carries one. */
  readonly port?: number;
  /** Query besides the SigV4 parameters, `Action=connect` among them. */
  readonly query: Readonly<Record<string, string>>;
}

/**
 * Signs the IAM token ElastiCache and RDS accept as a password: a `GET /` presigned with SigV4, written without the
 * scheme, with the query in canonical order and the signature last. It is valid for 15 minutes.
 */
export class ConnectTokenSigner {
  /** Lifetime of an IAM connect token: 15 minutes. */
  static readonly TOKEN_TTL_SECONDS = 900;

  private static readonly METHOD = 'GET';
  private static readonly PATH = '/';
  private static readonly HOST_HEADER = 'host';
  private static readonly SIGNATURE_PARAMETER = 'X-Amz-Signature';

  /**
   * @param service Signing name of the destination, `elasticache` or `rds-db`.
   * @param region Region of the destination.
   */
  constructor(
    private readonly service: string,
    private readonly region: string,
  ) {}

  /**
   * Signs the token for a target at an instant.
   * @param target Host, port and query of the connect request.
   * @param credentials AWS credentials of the instant.
   * @param now Instant of the signature.
   * @returns `<host>[:<port>]/?<query>&X-Amz-Signature=<signature>`.
   */
  async sign(
    target: ConnectTokenTarget,
    credentials: AwsCredentials,
    now: Date,
  ): Promise<string> {
    const host =
      target.port === undefined
        ? target.hostname
        : `${target.hostname}:${target.port}`;
    const presigned = await new SignatureV4({
      service: this.service,
      region: this.region,
      sha256: NodeSha256,
      credentials,
    }).presign(
      {
        method: ConnectTokenSigner.METHOD,
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port,
        path: ConnectTokenSigner.PATH,
        query: { ...target.query },
        headers: { [ConnectTokenSigner.HOST_HEADER]: host },
      },
      { signingDate: now, expiresIn: ConnectTokenSigner.TOKEN_TTL_SECONDS },
    );
    return `${host}/?${this.queryOf(presigned.query ?? {})}`;
  }

  private queryOf(
    query: Readonly<Record<string, string | string[] | null>>,
  ): string {
    const signature = query[ConnectTokenSigner.SIGNATURE_PARAMETER];
    const signed = Object.entries(query)
      .filter(
        (entry): entry is [string, string] =>
          entry[0] !== ConnectTokenSigner.SIGNATURE_PARAMETER &&
          typeof entry[1] === 'string',
      )
      .map(([key, value]) => [this.encode(key), this.encode(value)])
      .sort(([a = ''], [b = '']) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, value]) => `${key}=${value}`);
    return [
      ...signed,
      `${ConnectTokenSigner.SIGNATURE_PARAMETER}=${String(signature)}`,
    ].join('&');
  }

  /** SigV4 encoding: everything except `A-Z a-z 0-9 - _ . ~`, in uppercase. */
  private encode(value: string): string {
    return encodeURIComponent(value).replace(
      /[!'()*]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
    );
  }
}
