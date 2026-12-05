/** An email the SES inbox received: its recipients, subject and plain-text body. */
export interface InboundEmail {
  readonly destination: ReadonlyArray<string>;
  readonly subject: string;
  /** The `text/plain` body, empty when the message has none. */
  readonly text: string;
}
