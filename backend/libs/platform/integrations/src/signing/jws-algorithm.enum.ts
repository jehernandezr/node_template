/** Signature algorithms of partner messages (RFC 7518). */
export enum JwsAlgorithm {
  /** RSASSA-PKCS1-v1_5 with SHA-256. */
  Rs256 = 'RS256',
  /** RSASSA-PSS with SHA-256, the one open banking profiles ask for. */
  Ps256 = 'PS256',
  /** ECDSA on P-256 with SHA-256. */
  Es256 = 'ES256',
  /** HMAC with SHA-256 over a secret shared with the partner. */
  Hs256 = 'HS256',
}
