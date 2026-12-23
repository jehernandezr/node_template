/**
 * Keys of a Wompi merchant and where its API is: `https://sandbox.wompi.co/v1` with `*_test_*` keys or
 * `https://production.wompi.co/v1` with `*_prod_*` ones. Every key but the public one is a secret.
 */
export interface WompiConfig {
  readonly baseUrl: string;
  readonly publicKey: string;
  readonly privateKey: string;
  readonly integritySecret: string;
  readonly eventsSecret: string;
  readonly timeoutMs: number;
}
