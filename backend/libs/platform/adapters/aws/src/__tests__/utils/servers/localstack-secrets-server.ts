import {
  CreateSecretCommand,
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';
import type { AwsClientSettings } from '../../../aws-client-factory.ts';
import { LocalStackContainer } from './localstack-container.ts';

/**
 * Secrets Manager on a LocalStack container of its own, for the tests that read or write secrets. The SDK takes the
 * LocalStack credentials from the environment variables this server sets while it runs.
 */
export class LocalStackSecretsServer {
  private readonly container = new LocalStackContainer();
  private sdk: SecretsManagerClient | undefined;

  /** Starts LocalStack with Secrets Manager only and points the SDK credential chain at it. */
  async start(): Promise<void> {
    await this.container.start('secretsmanager');
    this.sdk = new SecretsManagerClient({
      region: this.settings().AWS_REGION,
      endpoint: this.settings().AWS_ENDPOINT_URL,
    });
  }

  /** Stops the container and closes the client. */
  async stop(): Promise<void> {
    this.sdk?.destroy();
    await this.container.stop();
  }

  /** Region and endpoint of the container, as `AwsClientFactory` takes them. */
  settings(): Required<AwsClientSettings> {
    return this.container.settings();
  }

  /** A Secrets Manager client of the container; the server closes it. */
  client(): SecretsManagerClient {
    if (this.sdk === undefined) {
      throw new Error('LocalStack is not started');
    }
    return this.sdk;
  }

  /** Creates a secret, empty when `value` is absent, and returns its ARN. */
  async create(name: string, value?: string): Promise<string> {
    const output = await this.client().send(
      new CreateSecretCommand({
        Name: name,
        ...(value === undefined ? {} : { SecretString: value }),
      }),
    );
    return output.ARN ?? '';
  }

  /** The current value of a secret. */
  async current(secretId: string): Promise<string | undefined> {
    const output = await this.client().send(
      new GetSecretValueCommand({ SecretId: secretId }),
    );
    return output.SecretString;
  }
}
