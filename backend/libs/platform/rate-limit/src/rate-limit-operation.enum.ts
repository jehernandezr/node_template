/** Operations of a {@link RateLimiter}. */
export enum RateLimitOperation {
  Consume = 'consume',
  Peek = 'peek',
  Reset = 'reset',
  Release = 'release',
}
