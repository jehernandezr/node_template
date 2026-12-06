import type { INestApplication } from '@nestjs/common';
import { BootstrapStep } from './bootstrap-step.enum.ts';

/** Address that `FakeNestApplication` was asked to listen on. */
export interface ListenRequest {
  readonly port: number | string;
  readonly host: string | undefined;
}

/**
 * Partial double of the Nest HTTP application: records in `steps` the startup order and in `listened`
 * where it was asked to listen. Without a real adapter, `NestFactory.create` cannot create a full
 * application in the tests.
 */
export class FakeNestApplication {
  readonly listened: ListenRequest[] = [];
  private listenFailure: Error | undefined;

  constructor(
    private readonly steps: BootstrapStep[],
    private readonly server: unknown,
    private readonly providers: ReadonlyMap<unknown, unknown> = new Map(),
  ) {}

  /**
   * A provider the test gave the double.
   * @param token Its token.
   * @returns The provider.
   * @throws Error if the test gave none for the token.
   */
  get(token: unknown): unknown {
    if (!this.providers.has(token)) {
      throw new Error('the fake application has no such provider');
    }
    return this.providers.get(token);
  }

  /**
   * Makes every later `listen` fail, as a port already in use does.
   * @param error The error `listen` rejects with.
   * @returns This double.
   */
  failListen(error: Error): this {
    this.listenFailure = error;
    return this;
  }

  listen(port: number | string, host?: string): Promise<void> {
    this.steps.push(BootstrapStep.Listen);
    this.listened.push({ port, host });
    return this.listenFailure === undefined
      ? Promise.resolve()
      : Promise.reject(this.listenFailure);
  }

  close(): Promise<void> {
    this.steps.push(BootstrapStep.Close);
    return Promise.resolve();
  }

  getHttpServer(): unknown {
    return this.server;
  }

  /** The shape the startup code expects; the double only implements what the startup uses. */
  asNestApplication(): INestApplication {
    return this as unknown as INestApplication;
  }
}
