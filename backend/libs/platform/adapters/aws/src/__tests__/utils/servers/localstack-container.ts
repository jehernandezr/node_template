import { ContainerRuntime } from '@platform/kernel/test-utils';
import {
  GenericContainer,
  type StartedTestContainer,
  Wait,
} from 'testcontainers';
import type { AwsClientSettings } from '../../../aws-client-factory.ts';
import { AWS_TEST_SETTINGS } from './aws-test-settings.ts';

/**
 * A LocalStack container with only the services a suite asks for. The SDK takes
 * the LocalStack credentials from the environment variables set on start.
 */
export class LocalStackContainer {
  private static readonly IMAGE =
    process.env['LOCALSTACK_IMAGE'] ?? 'localstack/localstack:4';
  private static readonly PORT = 4566;
  private static readonly CREDENTIAL_VARIABLES = {
    AWS_ACCESS_KEY_ID: 'test',
    AWS_SECRET_ACCESS_KEY: 'test',
  } as const;

  private container: StartedTestContainer | undefined;
  private readonly runtime = new ContainerRuntime(process.env);

  /**
   * Starts LocalStack and points the SDK credential chain at it.
   * @param services Value of LocalStack's `SERVICES`, for example `s3`.
   * @param environment Other LocalStack settings.
   */
  async start(
    services: string,
    environment: Readonly<Record<string, string>> = {},
  ): Promise<void> {
    Object.assign(process.env, LocalStackContainer.CREDENTIAL_VARIABLES);
    this.container = await new GenericContainer(LocalStackContainer.IMAGE)
      .withAutoCleanup(this.runtime.autoCleanup())
      .withEnvironment({ ...environment, SERVICES: services })
      .withExposedPorts(LocalStackContainer.PORT)
      .withWaitStrategy(
        Wait.forHttp(
          '/_localstack/health',
          LocalStackContainer.PORT,
        ).forStatusCode(200),
      )
      .withStartupTimeout(120_000)
      .start();
  }

  /** Stops the container. */
  async stop(): Promise<void> {
    await this.container?.stop();
  }

  /** Region and endpoint of the container, as `AwsClientFactory` takes them. */
  settings(): Required<AwsClientSettings> {
    if (this.container === undefined) {
      throw new Error('LocalStack is not started');
    }
    return {
      AWS_REGION: AWS_TEST_SETTINGS.AWS_REGION,
      AWS_ENDPOINT_URL: `http://${this.container.getHost()}:${this.container.getMappedPort(LocalStackContainer.PORT)}`,
    };
  }
}
