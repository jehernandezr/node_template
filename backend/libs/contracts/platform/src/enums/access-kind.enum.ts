/** Access requirement of a route. */
export enum AccessKind {
  /** No session, for example sign-in. */
  Public = 'public',
  /** Requires a valid access token. */
  Authenticated = 'authenticated',
  /** Requires a customer access token of the tenant's business, never a staff one. */
  Customer = 'customer',
}
