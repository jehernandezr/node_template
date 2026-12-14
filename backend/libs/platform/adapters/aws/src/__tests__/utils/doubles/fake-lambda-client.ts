import { LambdaClient } from '@aws-sdk/client-lambda';
import {
  SdkResponderTable,
  type SdkCommand,
  type SdkCommandClass,
} from './sdk-responder-table.ts';

/**
 * Fake `LambdaClient`: responds with what was registered per command class (`{}` if
 * there is none), records the options of each send and counts the closes.
 */
export class FakeLambdaClient extends LambdaClient {
  /** Times `destroy()` was called. */
  closes = 0;
  private readonly table = new SdkResponderTable();

  /** Fixed credentials: so nothing queries the SDK's default chain. */
  static readonly CREDENTIALS = {
    accessKeyId: 'AKIDFAKE',
    secretAccessKey: 'fake-secret',
  };

  constructor() {
    super({ region: 'us-east-1', credentials: FakeLambdaClient.CREDENTIALS });
  }

  get sent(): readonly SdkCommand[] {
    return this.table.sent;
  }

  on<I extends object>(
    command: SdkCommandClass<I>,
    responder: (input: I) => unknown,
  ): this {
    this.table.on(command, responder);
    return this;
  }

  /** One-time response; afterwards it goes back to the `on` one or the default. */
  once<I extends object>(
    command: SdkCommandClass<I>,
    responder: (input: I) => unknown,
  ): this {
    this.table.once(command, responder);
    return this;
  }

  sentOf<I extends object>(command: SdkCommandClass<I>): SdkCommand[] {
    return this.table.sentOf(command);
  }

  /** The options of each `send`, in order, such as the abort signal. */
  readonly sendOptions: unknown[] = [];

  override send = (async (command: SdkCommand, options?: unknown) => {
    this.sendOptions.push(options);
    const answer = this.table.respond(command);
    return answer.found ? answer.value : {};
  }) as LambdaClient['send'];

  override destroy(): void {
    this.closes += 1;
  }
}
