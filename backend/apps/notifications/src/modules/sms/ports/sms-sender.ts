/** Provider that delivers text messages. */
export abstract class SmsSender {
  /**
   * Sends one text message.
   * @param to Number in E.164.
   * @param text Body of the message.
   * @returns The id the provider assigns to it.
   */
  abstract send(to: string, text: string): Promise<string>;
}
