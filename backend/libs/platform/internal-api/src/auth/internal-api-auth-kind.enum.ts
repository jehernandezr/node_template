/** Values of `INTERNAL_API_AUTH`: how a service authenticates the internal calls it receives. */
export enum InternalApiAuthKind {
  /** HMAC-SHA256 with the secret shared between services, outside AWS. */
  Hmac = 'hmac',
  /** The caller role VPC Lattice verified with IAM and passed in `x-amzn-lattice-identity`. */
  Iam = 'iam',
}
