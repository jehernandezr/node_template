/** Whether a route asks for the `Idempotency-Key` header. */
export enum IdempotencyKeyPolicy {
  /** A request without the header is rejected with `PLATFORM.HTTP.IDEMPOTENCY_KEY_MISSING`. */
  Required = 'required',
  /** A request without the header runs without replay protection. */
  Optional = 'optional',
}
