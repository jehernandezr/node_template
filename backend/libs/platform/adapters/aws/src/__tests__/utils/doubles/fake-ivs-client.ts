import { IvsClient } from '@aws-sdk/client-ivs';
import {
  SdkResponderTable,
  type SdkCommand,
  type SdkCommandClass,
} from './sdk-responder-table.ts';

/** Fake `IvsClient`: responds with what was registered per command class (`{}` if there is none) and records each send. */
export class FakeIvsClient extends IvsClient {
  private readonly table = new SdkResponderTable();

  constructor() {
    super({
      region: 'us-east-1',
      credentials: { accessKeyId: 'AKIDFAKE', secretAccessKey: 'fake-secret' },
    });
  }

  /**
   * Registers the response of a command class.
   * @param command The command class.
   * @param responder Builds the response, or throws the error, from the command input.
   * @returns This client.
   */
  on<I extends object>(
    command: SdkCommandClass<I>,
    responder: (input: I) => unknown,
  ): this {
    this.table.on(command, responder);
    return this;
  }

  /**
   * The commands of a class received so far, in order.
   * @param command The command class.
   * @returns Their inputs.
   */
  inputsOf<I extends object>(command: SdkCommandClass<I>): I[] {
    return this.table.sentOf(command).map((sent) => sent.input as I);
  }

  override send = (async (command: SdkCommand) => {
    const answer = this.table.respond(command);
    return answer.found ? answer.value : {};
  }) as IvsClient['send'];
}
