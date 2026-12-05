import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Mailbox, type MailMatcher, type MailMessage } from './mailbox.js';
import { PollingWait } from './polling-wait.js';

/**
 * The emulator's mailbox: no emulator runs SES receipt rules, so the run reads the emails the services sent through
 * Moto's SES from its internal API, `/moto-api/data.json`. Moto keeps the HTML part when an email has both, so the
 * body is read back as text.
 */
export class MotoSesMailbox extends Mailbox {
  private static readonly POLL_INTERVAL_MS = 500;
  private static readonly DATA_PATH = 'moto-api/data.json';
  private static readonly DATA = z.object({
    ses: z
      .object({
        Message: z
          .array(
            z.object({
              destinations: z.object({
                ToAddresses: z.array(z.string()).default([]),
              }),
              subject: z.string(),
              body: z.string(),
            }),
          )
          .default([]),
      })
      .default({ Message: [] }),
  });
  private static readonly ENTITIES: Readonly<Record<string, string>> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&nbsp;': ' ',
  };

  /**
   * @param baseUrl Base URL of Moto, such as `http://localhost:5000`.
   * @param domain Domain of the addresses the suite signs up with.
   * @param wait How often to read again.
   * @param fetcher The `fetch` to call Moto with.
   */
  constructor(
    private readonly baseUrl: URL,
    private readonly domain: string,
    private readonly wait = new PollingWait(MotoSesMailbox.POLL_INTERVAL_MS),
    private readonly fetcher: typeof fetch = fetch,
  ) {
    super();
  }

  override newAddress(): string {
    return `smoke+${randomUUID()}@${this.domain}`;
  }

  override waitFor(
    to: string,
    matches: MailMatcher,
    timeoutMs: number,
  ): Promise<MailMessage> {
    return this.wait.until(
      () => this.find(to, matches),
      timeoutMs,
      `A matching email to ${to}`,
    );
  }

  override close(): void {}

  private async find(
    to: string,
    matches: MailMatcher,
  ): Promise<MailMessage | undefined> {
    const data = MotoSesMailbox.DATA.parse(await this.read());
    return data.ses.Message.map((sent) => ({
      to: sent.destinations.ToAddresses,
      subject: sent.subject,
      text: MotoSesMailbox.textOf(sent.body),
    })).find((message) => message.to.includes(to) && matches(message));
  }

  private static textOf(body: string): string {
    return body
      .replace(/<[^>]*>/g, ' ')
      .replace(
        /&(amp|lt|gt|quot|#39|nbsp);/g,
        (entity) => MotoSesMailbox.ENTITIES[entity] ?? entity,
      )
      .replace(/\s+/g, ' ')
      .trim();
  }

  private async read(): Promise<unknown> {
    const base = new URL(this.baseUrl);
    if (!base.pathname.endsWith('/')) base.pathname = `${base.pathname}/`;
    const url = new URL(MotoSesMailbox.DATA_PATH, base);
    const response = await this.fetcher(url);
    if (!response.ok) {
      throw new Error(`Moto answered ${response.status} to ${url.pathname}`);
    }
    return (await response.json()) as unknown;
  }
}
