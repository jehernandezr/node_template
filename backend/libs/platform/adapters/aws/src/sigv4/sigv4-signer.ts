import {
  InternalApiError,
  InternalApiErrorCode,
  InternalHeader,
  InternalRequestSigner,
  type SignableRequest,
} from '@platform/internal-api';
import type { Clock } from '@platform/kernel';
import { SignatureV4 } from '@smithy/signature-v4';
import type { AwsCredentialsProvider } from '../aws-credentials-provider.ts';
import { NodeSha256 } from './node-sha256.ts';
import { SigV4Service } from './sigv4-service.enum.ts';
import type { SigV4SignerSettings } from './sigv4-signer-settings.ts';

/**
 * Signs internal calls with AWS Signature V4 and the credentials of the service
 * role. The destination verifies them with IAM, without a shared secret. Signs
 * the host of `baseUrl`, so the signature is only valid for that destination,
 * and the body as `HttpTransport` sends it (`JSON.stringify`), except for VPC
 * Lattice, which only accepts `UNSIGNED-PAYLOAD`. `traceparent` is sent unsigned:
 * the HTTP instrumentation replaces it with its own span after the call is signed.
 */
export class SigV4Signer extends InternalRequestSigner {
  private static readonly HOST_HEADER = 'host';
  private static readonly UNSIGNED_HEADERS: Set<string> = new Set([
    InternalHeader.Traceparent,
  ]);
  private static readonly CONTENT_SHA256_HEADER = 'x-amz-content-sha256';
  private static readonly UNSIGNED_PAYLOAD = 'UNSIGNED-PAYLOAD';
  private static readonly UNSIGNED_PAYLOAD_SERVICES: ReadonlySet<SigV4Service> =
    new Set([SigV4Service.VpcLattice]);

  private readonly signer: SignatureV4;
  private readonly payloadHeaders: Record<string, string>;

  constructor(
    settings: SigV4SignerSettings,
    credentials: AwsCredentialsProvider,
    private readonly clock: Clock,
  ) {
    super();
    this.signer = new SignatureV4({
      service: settings.service,
      region: settings.region,
      sha256: NodeSha256,
      credentials: () => credentials.resolve(),
    });
    this.payloadHeaders = SigV4Signer.UNSIGNED_PAYLOAD_SERVICES.has(
      settings.service,
    )
      ? { [SigV4Signer.CONTENT_SHA256_HEADER]: SigV4Signer.UNSIGNED_PAYLOAD }
      : {};
  }

  /**
   * Returns `authorization`, `x-amz-date`, `x-amz-content-sha256` (the body
   * hash, or `UNSIGNED-PAYLOAD` for VPC Lattice) and, with temporary
   * credentials, `x-amz-security-token`.
   * @throws InternalApiError `InvalidConfiguration` if the request has no `baseUrl`.
   */
  override async sign(
    request: SignableRequest,
  ): Promise<Record<string, string>> {
    if (request.baseUrl === undefined) {
      throw new InternalApiError(
        InternalApiErrorCode.InvalidConfiguration,
        'SigV4 needs the base URL of the target service',
      );
    }
    const url = new URL(`${request.baseUrl}${request.path}`);
    const sent = SigV4Signer.definedHeaders(request.headers);
    const signed = await this.signer.sign(
      {
        method: request.method,
        protocol: url.protocol,
        hostname: url.hostname,
        ...(url.port === '' ? {} : { port: Number(url.port) }),
        path: url.pathname,
        query: {},
        headers: {
          ...sent,
          ...this.payloadHeaders,
          [SigV4Signer.HOST_HEADER]: url.host,
        },
        body: JSON.stringify(request.body),
      },
      {
        signingDate: this.clock.now(),
        unsignableHeaders: SigV4Signer.UNSIGNED_HEADERS,
      },
    );
    return Object.fromEntries(
      Object.entries(signed.headers).filter(
        ([name]) => name !== SigV4Signer.HOST_HEADER && !(name in sent),
      ),
    );
  }

  private static definedHeaders(
    headers: SignableRequest['headers'],
  ): Record<string, string> {
    return Object.fromEntries(
      Object.entries(headers).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    );
  }
}
