import { Agent, request } from 'node:https';
import { IntegrationError } from '../errors/integration-error.ts';

/** The certificates of a mutual TLS connection to a partner, in PEM, as the secret store keeps them. */
export interface MtlsIdentity {
  /** Our client certificate, with its chain. */
  readonly certificate: string;
  /** Private key of our certificate. */
  readonly privateKey: string;
  /** Certificate authority the partner's server certificate must chain to. */
  readonly trustedCa: string;
}

/** A request to a partner over mutual TLS. */
export interface PartnerRequest {
  readonly method: string;
  readonly url: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: Uint8Array;
}

/** What the partner answered. */
export interface PartnerResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: Uint8Array;
}

/**
 * HTTPS client of one partner with mutual TLS: it presents our certificate, trusts only the partner's authority and
 * keeps its connections alive. Any status is returned, so the caller decides what an error answer means.
 */
export class MtlsClient {
  private readonly agent: Agent;

  /**
   * @param identity Our certificate and key, and the partner's authority.
   * @param timeoutMs Longest wait for the whole answer.
   */
  constructor(
    identity: MtlsIdentity,
    private readonly timeoutMs: number,
  ) {
    this.agent = new Agent({
      cert: identity.certificate,
      key: identity.privateKey,
      ca: identity.trustedCa,
      keepAlive: true,
      rejectUnauthorized: true,
    });
  }

  /**
   * Sends a request and reads the whole answer.
   * @param partnerRequest Method, URL, headers and body.
   * @returns Status, headers and body of the answer.
   * @throws IntegrationError `PartnerTimeout` if the answer does not arrive in time.
   */
  send(partnerRequest: PartnerRequest): Promise<PartnerResponse> {
    const url = new URL(partnerRequest.url);
    return new Promise<PartnerResponse>((resolve, reject) => {
      const outgoing = request(
        url,
        {
          method: partnerRequest.method,
          headers: partnerRequest.headers,
          agent: this.agent,
          timeout: this.timeoutMs,
        },
        (incoming) => {
          const chunks: Buffer[] = [];
          incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
          incoming.on('error', reject);
          incoming.on('end', () => {
            const headers: Record<string, string> = {};
            for (const [name, value] of Object.entries(incoming.headers)) {
              if (value !== undefined) {
                headers[name] = Array.isArray(value) ? value.join(', ') : value;
              }
            }
            resolve({
              status: incoming.statusCode ?? 0,
              headers,
              body: new Uint8Array(Buffer.concat(chunks)),
            });
          });
        },
      );
      outgoing.on('timeout', () => {
        outgoing.destroy(
          IntegrationError.partnerTimeout(url.host, this.timeoutMs),
        );
      });
      outgoing.on('error', reject);
      outgoing.end(
        partnerRequest.body === undefined
          ? undefined
          : Buffer.from(partnerRequest.body),
      );
    });
  }

  /** Closes the kept connections. */
  close(): void {
    this.agent.destroy();
  }
}
