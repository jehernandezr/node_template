import { z } from 'zod';

/** Where the run reads its emails: the SQS queue an SES receipt rule feeds, in AWS and on the emulator. */
export interface MailboxSettings {
  readonly queueUrl: string;
  readonly region: string;
  readonly endpoint?: string;
}

/**
 * What the suite runs against: the public base URL of the environment (`SMOKE_BASE_URL`), the domain of the
 * addresses it signs up with (`SMOKE_EMAIL_DOMAIN`) and the SES inbox queue that receives them (`SMOKE_INBOX_QUEUE_URL`,
 * `AWS_REGION` and, on the emulator, `AWS_ENDPOINT_URL`).
 */
export class SmokeSettings {
  private static readonly HTTP_URL = z.url({ protocol: /^https?$/ });
  private static readonly DOMAIN = z
    .string()
    .regex(/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i);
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
