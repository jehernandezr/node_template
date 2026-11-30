/** HTTP headers of the service-to-service protocol. Always lowercase, as Node delivers them. */
export enum InternalHeader {
  Traceparent = 'traceparent',
  TenantId = 'x-tenant-id',
  ActorId = 'x-actor-id',
  IdempotencyKey = 'x-idempotency-key',
  /** `CallMeta.deadline`, in epoch milliseconds. */
  Deadline = 'x-call-deadline',
  /** Instant the call was signed, in epoch milliseconds. */
  Timestamp = 'x-internal-timestamp',
  /** HMAC-SHA256 signature in hexadecimal. */
  Signature = 'x-internal-signature',
  /** Format version of the HMAC signed text, the first line of that text. */
  SignatureVersion = 'x-internal-signature-version',
  /** Caller identity VPC Lattice adds after verifying the SigV4 signature: `Principal=<role ARN>; ...`. */
  LatticeIdentity = 'x-amzn-lattice-identity',
  ContentType = 'content-type',
  RetryAfter = 'retry-after',
}
