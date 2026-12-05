/** An email the mailbox received: its recipients, subject and plain-text body. */
export interface MailMessage {
  readonly to: ReadonlyArray<string>;
  readonly subject: string;
  readonly text: string;
}

/** Whether a received email is the one a step waits for. */
export type MailMatcher = (message: MailMessage) => boolean;

/** A test mailbox the suite gives addresses from and reads the emails of the run from. */
export abstract class Mailbox {
  /**
   * Builds an address no earlier run used, inside the domain the mailbox receives.
   * @returns The address.
   */
  abstract newAddress(): string;

  /**
   * Waits for an email to an address.
   * @param to Recipient address.
   * @param matches Whether an email to that address is the awaited one.
   * @param timeoutMs How long to wait.
   * @returns The first matching email.
   * @throws Error when none arrives in time.
   */
  abstract waitFor(
    to: string,
    matches: MailMatcher,
    timeoutMs: number,
  ): Promise<MailMessage>;

  /** Releases the connections of the mailbox. */
  abstract close(): void;
}
