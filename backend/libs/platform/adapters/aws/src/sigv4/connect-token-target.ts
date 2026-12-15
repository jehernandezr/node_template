/** Where an IAM connect token points and what its query carries. */
export interface ConnectTokenTarget {
  /** Scheme of the signed request; the token leaves it out. */
  readonly protocol: 'http:' | 'https:';
  /** Host of the signed request and of the `host` header. */
  readonly hostname: string;
  /** Port, when the signed host carries one. */
  readonly port?: number;
  /** Query besides the SigV4 parameters, `Action=connect` among them. */
  readonly query: Readonly<Record<string, string>>;
}
