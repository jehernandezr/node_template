/** HTTP status a refused stream answers with. */
export enum StreamRejectionStatus {
  Invalid = 400,
  Unauthenticated = 401,
  Forbidden = 403,
  Unavailable = 503,
}
