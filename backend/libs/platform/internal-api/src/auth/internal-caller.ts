/** Who made an internal call, as its authenticator could establish it. */
export interface InternalCaller {
  /** Name of the calling service. Absent when the credential does not identify one, as with the shared HMAC secret. */
  readonly service?: string;
}
