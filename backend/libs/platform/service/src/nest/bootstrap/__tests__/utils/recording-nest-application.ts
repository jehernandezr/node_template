import type { INestApplication, InjectionToken } from '@nestjs/common';
import { ExpressAdapter } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import { BootstrapStep } from './bootstrap-step.enum.ts';
import { ReportingServer } from './reporting-server.ts';

/** Address that `RecordingNestApplication` was asked to listen on. */
export interface ListenRequest {
  readonly port: number | string;
  readonly host: string | undefined;
}

/** Express adapter that records the startup steps and serves on a `ReportingServer` instead of a socket. */
class RecordingHttpAdapter extends ExpressAdapter {
  constructor(
    private readonly steps: BootstrapStep[],
    private readonly listened: ListenRequest[],
    private readonly server: ReportingServer,
    private readonly listenFailure: Error | undefined,
  ) {
    super();
  }

  /** Serves on the reporting server. */
  override initHttpServer(): void {
    this.setHttpServer(this.server);
  }

  override listen(
    port: string | number,
    callback?: () => void,
  ): ReportingServer;
  override listen(
    port: string | number,
    hostname: string,
    callback?: () => void,
  ): ReportingServer;
  /**
   * Records the address and reports the server as listening, or fails as a port already in use does.
   * @param port Port asked for.
   * @param hostOrCallback Host asked for, or the callback.
   * @param callback Called once the server listens.
   * @returns The reporting server.
   */
  override listen(
    port: string | number,
    hostOrCallback?: string | (() => void),
    callback?: () => void,
  ): ReportingServer {
    const host =
      typeof hostOrCallback === 'string' ? hostOrCallback : undefined;
    const done =
      typeof hostOrCallback === 'function' ? hostOrCallback : callback;
    this.steps.push(BootstrapStep.Listen);
    this.listened.push({ port, host });
    if (this.listenFailure === undefined) {
      done?.();
    } else {
      this.server.emit('error', this.listenFailure);
    }
    return this.server;
  }

  /** @returns Nothing to close: the step is recorded. */
  override close(): Promise<void> {
    this.steps.push(BootstrapStep.Close);
    return Promise.resolve();
  }
}

/**
 * Builds real Nest HTTP applications over a `RecordingHttpAdapter`: records in `steps` the startup order and in
 * `listened` where each was asked to listen, without opening a socket.
 */
export class RecordingNestApplication {
  readonly listened: ListenRequest[] = [];
  private listenFailure: Error | undefined;

  constructor(
    private readonly steps: BootstrapStep[],
    private readonly address: AddressInfo | string | null,
    private readonly providers: ReadonlyMap<
      InjectionToken,
      unknown
    > = new Map(),
  ) {}

  /**
   * Makes every later `listen` fail, as a port already in use does.
   * @param error The error `listen` rejects with.
   * @returns This builder.
   */
  failListen(error: Error): this {
    this.listenFailure = error;
    return this;
  }

  /**
   * A new application that holds the providers the test gave.
   * @returns The application, not yet initialized.
   */
  async create(): Promise<INestApplication> {
    const module = await Test.createTestingModule({
      providers: [...this.providers].map(([provide, useValue]) => ({
        provide,
        useValue,
      })),
    }).compile();
    return module.createNestApplication(
      new RecordingHttpAdapter(
        this.steps,
        this.listened,
        new ReportingServer(this.address),
        this.listenFailure,
      ),
      { logger: false },
    );
  }
}
