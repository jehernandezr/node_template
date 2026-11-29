import type { LatticeHttpEvent } from '../../lambda/lattice-http-event.js';

const SERVICE_ARN =
  'arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0a40eebed65f8d69c';

/** Builds a VPC Lattice event with structure version 2.0, as Lattice sends it to a function; each `with*` changes a field. */
export class LatticeEventBuilder {
  private event: {
    version: string;
    path: string;
    method: string;
    headers: Record<string, string[]>;
    queryStringParameters?: Record<string, string[]>;
    body?: string;
    isBase64Encoded: boolean;
    requestContext: {
      serviceArn: string;
      identity?: { type: string; principal: string; sessionName: string };
    };
  };

  private constructor(method: string, path: string) {
    this.event = {
      version: '2.0',
      path,
      method,
      headers: {},
      isBase64Encoded: false,
      requestContext: { serviceArn: SERVICE_ARN },
    };
  }

  /**
   * Starts a POST to an internal operation.
   * @param operationId Operation id.
   * @returns The builder.
   */
  static anInternalCall(operationId: string): LatticeEventBuilder {
    return new LatticeEventBuilder(
      'POST',
      `/internal/operations/${operationId}`,
    );
  }

  /**
   * Starts a request to any path.
   * @param method HTTP method.
   * @param path Request path.
   * @returns The builder.
   */
  static aRequest(method: string, path: string): LatticeEventBuilder {
    return new LatticeEventBuilder(method, path);
  }

  withHeaders(headers: Record<string, string[]>): this {
    this.event.headers = headers;
    return this;
  }

  withQuery(query: Record<string, string[]>): this {
    this.event.queryStringParameters = query;
    return this;
  }

  withBody(body: string, isBase64Encoded = false): this {
    this.event.body = body;
    this.event.isBase64Encoded = isBase64Encoded;
    return this;
  }

  /**
   * Sets the caller Lattice authenticated with IAM: an assumed session of that role, with the `iam` principal form
   * the Lattice event documentation shows.
   * @param roleName Name of the caller role.
   * @returns The builder.
   */
  fromRole(roleName: string): this {
    return this.fromPrincipal(
      `arn:aws:iam::123456789012:assumed-role/${roleName}/session-1`,
    );
  }

  /**
   * Sets the caller Lattice authenticated with IAM: an assumed session of that role, with the `sts` principal form.
   * @param roleName Name of the caller role.
   * @returns The builder.
   */
  fromStsSession(roleName: string): this {
    return this.fromPrincipal(
      `arn:aws:sts::123456789012:assumed-role/${roleName}/session-1`,
    );
  }

  build(): LatticeHttpEvent {
    return { ...this.event };
  }

  private fromPrincipal(principal: string): this {
    this.event.requestContext.identity = {
      type: 'AWS_IAM',
      principal,
      sessionName: 'session-1',
    };
    return this;
  }
}
