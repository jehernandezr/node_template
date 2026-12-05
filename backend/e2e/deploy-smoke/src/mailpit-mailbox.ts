import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Mailbox, type MailMatcher, type MailMessage } from './mailbox.js';
import { PollingWait } from './polling-wait.js';

/** The local mailbox: Mailpit, read through its HTTP API, which keeps every email the stack sends. */
export class MailpitMailbox extends Mailbox {
  private static readonly POLL_INTERVAL_MS = 500;
  private static readonly SEARCH = z.object({
    messages: z.array(z.object({ ID: z.string() })),
  });
  private static readonly MESSAGE = z.object({
    To: z.array(z.object({ Address: z.string() })),
    Subject: z.string(),
    Text: z.string(),
  });

  /**
   * @param baseUrl Base URL of Mailpit, such as `http://localhost:8025`.
   * @param domain Domain of the addresses the suite signs up with.
   * @param wait How often to search again.
   * @param fetcher The `fetch` to call Mailpit with.
   */
  constructor(
    private readonly baseUrl: URL,
    private readonly domain: string,
    private readonly wait = new PollingWait(MailpitMailbox.POLL_INTERVAL_MS),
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
    const search = MailpitMailbox.SEARCH.parse(
      await this.read('api/v1/search', { query: `to:"${to}"` }),
    );
    for (const { ID } of search.messages) {
      const found = MailpitMailbox.MESSAGE.parse(
        await this.read(`api/v1/message/${encodeURIComponent(ID)}`),
      );
      const message = {
        to: found.To.map((address) => address.Address),
        subject: found.Subject,
        text: found.Text,
      };
      if (matches(message)) return message;
    }
    return undefined;
  }

  private async read(
    path: string,
    query: Readonly<Record<string, string>> = {},
  ): Promise<unknown> {
    const base = new URL(this.baseUrl);
    if (!base.pathname.endsWith('/')) base.pathname = `${base.pathname}/`;
    const url = new URL(path, base);
    for (const [name, value] of Object.entries(query)) {
      url.searchParams.set(name, value);
    }
    const response = await this.fetcher(url);
    if (!response.ok) {
      throw new Error(`Mailpit answered ${response.status} to ${url.pathname}`);
    }
    return (await response.json()) as unknown;
  }
}
