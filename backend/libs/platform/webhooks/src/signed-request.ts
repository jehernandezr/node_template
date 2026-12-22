/** The parts of an incoming request a signature covers: its headers, with lowercase names, and its raw body. */
export interface SignedRequest {
  readonly headers: Readonly<NodeJS.Dict<string | readonly string[]>>;
  readonly body: Uint8Array;
}
