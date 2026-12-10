import { z } from 'zod';
import { MailboxKind } from './mailbox-kind.enum.ts';

/**
 * Where the run reads its emails: Mailpit locally, or the SQS queue an SES receipt rule feeds in AWS and on the
 * emulator.
 */
export type MailboxSettings =
  | { readonly kind: MailboxKind.Mailpit; readonly url: URL }
  | {
      readonly kind: MailboxKind.SesSqs;
      readonly queueUrl: string;
      readonly region: string;
      readonly endpoint?: string;
    };

/**
 * What the suite runs against: the public base URL of the environment (`SMOKE_BASE_URL`), the domain of the
 * addresses it signs up with (`SMOKE_EMAIL_DOMAIN`) and the mailbox that receives them (`SMOKE_MAILBOX`, with
 * `SMOKE_MAILPIT_URL`, or `SMOKE_INBOX_QUEUE_URL`, `AWS_REGION` and, on the emulator, `AWS_ENDPOINT_URL`).
 */
export class SmokeSettings {
  private static readonly HTTP_URL = z.url({ protocol: /^https?$/ });
  private static readonly DOMAIN = z
    .string()
    .regex(/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i);
  private static readonly MAILBOX = z.enum(MailboxKind);
  private static readonly REGION = z.string().regex(/^[a-z]{2}(-[a-z]+)+-\d+$/);

  private constructor(
    readonly baseUrl: URL,
    readonly emailDomain: string,
    readonly mailbox: MailboxSettings,
  ) {}

  /**
   * Reads the settings from the environment.
   * @param env Environment variables.
   * @returns The settings.
   * @throws Error naming the missing or invalid variable, never its value.
   */
  static from(env: NodeJS.ProcessEnv): SmokeSettings {
    const baseUrl = SmokeSettings.read(
      env,
      'SMOKE_BASE_URL',
      SmokeSettings.HTTP_URL,
      'the http(s) URL of the API',
    );
    const domain = SmokeSettings.read(
      env,
      'SMOKE_EMAIL_DOMAIN',
      SmokeSettings.DOMAIN,
      'a domain name',
    );
    return new SmokeSettings(
      new URL(baseUrl),
      domain.toLowerCase(),
      SmokeSettings.mailboxFrom(env),
    );
  }

  private static mailboxFrom(env: NodeJS.ProcessEnv): MailboxSettings {
    const kind = SmokeSettings.read(
      env,
      'SMOKE_MAILBOX',
      SmokeSettings.MAILBOX,
      `one of ${Object.values(MailboxKind).join(', ')}`,
    );
    if (kind === MailboxKind.Mailpit) {
      const url = SmokeSettings.read(
        env,
        'SMOKE_MAILPIT_URL',
        SmokeSettings.HTTP_URL,
        'the http(s) URL of Mailpit',
      );
      return { kind, url: new URL(url) };
    }
    const endpoint =
      env.AWS_ENDPOINT_URL === undefined
        ? {}
        : {
            endpoint: SmokeSettings.read(
              env,
              'AWS_ENDPOINT_URL',
              SmokeSettings.HTTP_URL,
              'the http(s) URL of the AWS endpoint',
            ),
          };
    return {
      kind,
      queueUrl: SmokeSettings.read(
        env,
        'SMOKE_INBOX_QUEUE_URL',
        SmokeSettings.HTTP_URL,
        'the URL of the SQS inbox queue',
      ),
      region: SmokeSettings.read(
        env,
        'AWS_REGION',
        SmokeSettings.REGION,
        'an AWS region',
      ),
      ...endpoint,
    };
  }

  private static read<T>(
    env: NodeJS.ProcessEnv,
    name: string,
    schema: z.ZodType<T>,
    expected: string,
  ): T {
    const parsed = schema.safeParse(env[name]);
    if (!parsed.success) {
      throw new Error(`${name} must be ${expected}`);
    }
    return parsed.data;
  }
}
