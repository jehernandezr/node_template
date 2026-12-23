/** The certificates of a mutual TLS connection to a partner, in PEM, as the secret store keeps them. */
export interface MtlsIdentity {
  /** Our client certificate, with its chain. */
  readonly certificate: string;
  /** Private key of our certificate. */
  readonly privateKey: string;
  /** Certificate authority the partner's server certificate must chain to. */
  readonly trustedCa: string;
}
