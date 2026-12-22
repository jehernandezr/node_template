/** What a valid signature tells about its message. */
export interface SignatureCheck {
  /** The id of the message, or the signature itself when the sender sends none, against replays. */
  readonly messageId: string;
  /** When the sender signed it, or `null` when the scheme carries no timestamp. */
  readonly signedAt: Date | null;
}
