/**
 * Event VPC Lattice sends to a function target with event structure version 2.0. Only the fields the adapter reads;
 * it is declared here to avoid depending on `@types/aws-lambda`.
 */
export interface LatticeHttpEvent {
  readonly version: string;
  /** Path as it arrived, with the query string when the request carried one. */
  readonly path: string;
  readonly method: string;
  /** Headers with lowercase names, each with every value it arrived with. */
  readonly headers?: Readonly<Record<string, readonly string[] | undefined>>;
  /** Query parameters, each with every value it arrived with. */
  readonly queryStringParameters?: Readonly<
    Record<string, readonly string[] | undefined>
  >;
  readonly body?: string;
  readonly isBase64Encoded?: boolean;
  readonly requestContext: {
    readonly serviceNetworkArn?: string;
    readonly serviceArn: string;
    readonly targetGroupArn?: string;
    /** The caller Lattice authenticated: with `AWS_IAM` auth, its principal is the caller role session. */
    readonly identity?: {
      readonly type?: string;
      readonly principal?: string;
      readonly principalOrgID?: string;
      readonly sessionName?: string;
    };
  };
}
