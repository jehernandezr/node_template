import type { KeyObject } from 'node:crypto';
import type { JwsAlgorithm } from './jws-algorithm.enum.ts';

/** A key of a partner exchange: its id, the only algorithm it is used with and the key itself. */
export interface JwsKey {
  /** `kid` the messages it signs carry. */
  readonly keyId: string;
  readonly algorithm: JwsAlgorithm;
  /** Private key or HMAC secret to sign; public key or the same secret to verify. */
  readonly key: KeyObject;
}
