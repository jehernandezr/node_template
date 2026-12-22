/** Outcome of checking an incoming webhook. */
export enum SignatureVerdict {
  Accepted = 'accepted',
  InvalidSignature = 'invalid_signature',
  OutsideWindow = 'outside_window',
  Replayed = 'replayed',
}
